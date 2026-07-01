const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const pdfPoppler = require('pdf-poppler');
const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const { OpenAI } = require('openai');
const Manual = require('../models/Manual');
const Page = require('../models/Page');

// Lazy clients — created on first use, after dotenv has loaded
let openai;
let openaiFallback;
function getOpenAI() {
  if (!openai) openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return openai;
}
function getOpenAIFallback() {
  if (!openaiFallback) openaiFallback = new OpenAI({ apiKey: process.env.OPENAI_API_KEY_2 });
  return openaiFallback;
}

async function createEmbeddings(texts) {
  try {
    const response = await getOpenAI().embeddings.create({
      model: 'text-embedding-3-small',
      input: texts,
      encoding_format: 'float'
    });
    return response.data.map(d => d.embedding);
  } catch (err) {
    if (err.status === 429 && process.env.OPENAI_API_KEY_2) {
      console.warn('Primary OpenAI key rate-limited, trying fallback key...');
      const response = await getOpenAIFallback().embeddings.create({
        model: 'text-embedding-3-small',
        input: texts,
        encoding_format: 'float'
      });
      return response.data.map(d => d.embedding);
    }
    throw err;
  }
}

exports.uploadManual = async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No PDF files uploaded' });
    }

    const created = [];

    for (const f of files) {
      const title = f.originalname;
      const manual = new Manual({
        title,
        original_filename: f.originalname,
        file_path: f.path,
        upload_status: 'pending'
      });
      await manual.save();
      created.push({ manualId: manual._id, title });

      // Kick off background processing for each file
      processPdf(manual._id, f.path, f.filename).catch(err => {
        console.error(`Error processing manual ${manual._id}:`, err);
      });
    }

    res.status(202).json({ 
      message: `${files.length} file(s) uploaded. Processing started.`,
      manuals: created
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error during upload' });
  }
};

async function processPdf(manualId, filePath, filename) {
  try {
    await Manual.findByIdAndUpdate(manualId, { upload_status: 'processing' });
    
    const dataBuffer = fs.readFileSync(filePath);
    let pagesText = [];
    
    // Parse PDF text layer
    function render_page(pageData) {
      let render_options = { normalizeWhitespace: false, disableCombineTextItems: false };
      return pageData.getTextContent(render_options).then(function(textContent) {
          let lastY, text = '';
          for (let item of textContent.items) {
              if (lastY == item.transform[5] || !lastY) text += item.str;
              else text += '\n' + item.str;
              lastY = item.transform[5];
          }
          pagesText.push({ page_number: pageData.pageIndex + 1, text: text.trim() });
          return text;
      });
    }
    const data = await pdfParse(dataBuffer, { pagerender: render_page });
    
    // Rasterize pages (convert to images) using pdf-poppler
    console.log(`Converting PDF to images for manual ${manualId}...`);
    let opts = {
      format: 'png',
      out_dir: process.env.FILE_STORAGE_PATH || './uploads',
      out_prefix: path.basename(filePath, path.extname(filePath)),
      page: null
    };
    await pdfPoppler.convert(filePath, opts);
    
    const pageDataList = [];

    for (let i = 0; i < data.numpages; i++) {
      const pageNum = i + 1;
      const pageInfo = pagesText.find(p => p.page_number === pageNum) || { text: '' };
      let rawText = pageInfo.text;
      let extractionMethod = 'text_layer';
      let ocrConfidence = null;

      // Calculate path to generated image from pdf-poppler (usually ends with -1, -2, etc. or -01 depending on digits)
      const zeroPaddedPageNum = String(pageNum).padStart(data.numpages.toString().length, '0');
      const expectedImageName = `${opts.out_prefix}-${zeroPaddedPageNum}.png`;
      let imagePath = path.join(opts.out_dir, expectedImageName);
      
      // Fallback in case pdf-poppler doesn't zero pad
      if (!fs.existsSync(imagePath)) {
          imagePath = path.join(opts.out_dir, `${opts.out_prefix}-${pageNum}.png`);
      }
      
      let imgBuffer;
      if (fs.existsSync(imagePath)) {
        imgBuffer = fs.readFileSync(imagePath);
      } else {
        console.error(`Image for page ${pageNum} not found at ${imagePath}`);
      }

      // If text is too short, we assume it's a scanned image and run OCR
      if (rawText.length < 20 && imgBuffer) {
        console.log(`Page ${pageNum} has little text (${rawText.length} chars). Running OCR...`);
        
        // Image Preprocessing using sharp
        const processedImgBuffer = await sharp(imgBuffer)
          .grayscale()
          .normalize() // enhances contrast
          .toBuffer();
        
        // Run Tesseract
        const { data: { text, confidence } } = await Tesseract.recognize(processedImgBuffer, 'eng');
        rawText = text.trim();
        extractionMethod = 'ocr_tesseract';
        ocrConfidence = confidence;
      }

      pageDataList.push({
        page_number: pageNum,
        extraction_method: extractionMethod,
        raw_text: rawText,
        ocr_confidence: ocrConfidence,
        page_image_path: imagePath
      });
    }

    // Batch-generate embeddings for all pages in a single API call
    const textsToEmbed = pageDataList.map(p => p.raw_text).filter(t => t.length > 5);
    let embeddings = [];
    if (textsToEmbed.length > 0) {
      try {
        embeddings = await createEmbeddings(textsToEmbed);
      } catch (embErr) {
        console.error(`Failed to generate embeddings for manual ${manualId}:`, embErr);
      }
    }

    // Map embeddings back to pages and save
    let embIdx = 0;
    for (const pd of pageDataList) {
      const embedding = pd.raw_text.length > 5 && embIdx < embeddings.length
        ? embeddings[embIdx++] : [];

      const page = new Page({
        manual_id: manualId,
        page_number: pd.page_number,
        extraction_method: pd.extraction_method,
        raw_text: pd.raw_text,
        ocr_confidence: pd.ocr_confidence,
        page_image_path: pd.page_image_path,
        embedding: embedding,
        processing_status: 'done'
      });
      await page.save();
    }

    await Manual.findByIdAndUpdate(manualId, { 
      upload_status: 'done',
      total_pages: data.numpages
    });
    console.log(`Successfully processed manual ${manualId}.`);

  } catch (error) {
    console.error(`Failed to process pdf ${manualId}:`, error);
    await Manual.findByIdAndUpdate(manualId, { upload_status: 'failed' });
  }
}

exports.deleteManual = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find the manual first
    const manual = await Manual.findById(id);
    if (!manual) {
      return res.status(404).json({ error: 'Manual not found' });
    }

    // Find all pages of this manual
    const pages = await Page.find({ manual_id: id });

    // Clean up original PDF file
    if (manual.file_path && fs.existsSync(manual.file_path)) {
      try {
        fs.unlinkSync(manual.file_path);
      } catch (err) {
        console.error(`Failed to delete original PDF file ${manual.file_path}:`, err.message);
      }
    }

    // Clean up all page images
    for (const page of pages) {
      if (page.page_image_path && fs.existsSync(page.page_image_path)) {
        try {
          fs.unlinkSync(page.page_image_path);
        } catch (err) {
          console.error(`Failed to delete page image ${page.page_image_path}:`, err.message);
        }
      }
    }

    // Delete pages from DB (this clears standard search and vector embeddings in pages)
    await Page.deleteMany({ manual_id: id });

    // Delete manual from DB
    await Manual.findByIdAndDelete(id);

    res.json({ message: 'Manual and all associated pages/images deleted successfully.' });

  } catch (error) {
    console.error('Delete manual error:', error);
    res.status(500).json({ error: 'Failed to delete manual.' });
  }
};
