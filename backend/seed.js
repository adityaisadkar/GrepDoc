const dns = require('dns');
// Force Google's public DNS to resolve SRV records (bypasses ISP DNS that blocks SRV queries)
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Manual = require('./models/Manual');
const Page = require('./models/Page');

dotenv.config();

// Override back to SRV format now that DNS is set to Google
const MONGO_URI = 'mongodb+srv://aditya_I:GrepDoc%40Adi@cluster0.cfajtrx.mongodb.net/grepdoc?retryWrites=true&w=majority';

async function seed() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    // Create a dummy manual
    const manual = new Manual({
      title: 'Dummy Setup Manual',
      original_filename: 'dummy.pdf',
      file_path: './uploads/dummy.pdf',
      total_pages: 1,
      upload_status: 'done'
    });
    await manual.save();
    console.log('Created dummy Manual.');

    // Create a dummy page with a random 1536-dimensional embedding
    const dummyEmbedding = Array.from({ length: 1536 }, () => Math.random());
    
    const page = new Page({
      manual_id: manual._id,
      page_number: 1,
      extraction_method: 'text_layer',
      raw_text: 'This is a dummy page to initialize the collection.',
      page_image_path: './uploads/dummy.png',
      embedding: dummyEmbedding,
      processing_status: 'done'
    });
    await page.save();
    console.log('Created dummy Page.');

    console.log('Database and collections have been successfully initialized!');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding data:', err);
    process.exit(1);
  }
}

seed();
