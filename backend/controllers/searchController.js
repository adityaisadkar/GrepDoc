const Page = require('../models/Page');
const { OpenAI } = require('openai');

// Lazy clients — created on first use, after dotenv has loaded
let openai, openaiFallback, groq;
function getOpenAI() {
  if (!openai) openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return openai;
}
function getOpenAIFallback() {
  if (!openaiFallback) openaiFallback = new OpenAI({ apiKey: process.env.OPENAI_API_KEY_2 });
  return openaiFallback;
}
function getGroq() {
  if (!groq) groq = new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: 'https://api.groq.com/openai/v1' });
  return groq;
}

exports.search = async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    // MongoDB Atlas Vector Search with Text Search Fallback
    let vectorResults = [];
    try {
      // Embed the search query
      let embeddingResponse;
      try {
        embeddingResponse = await getOpenAI().embeddings.create({
          model: 'text-embedding-3-small',
          input: query,
          encoding_format: 'float'
        });
      } catch (embErr) {
        if (embErr.status === 429 && process.env.OPENAI_API_KEY_2) {
          console.warn('Primary OpenAI key rate-limited in search, trying fallback...');
          embeddingResponse = await getOpenAIFallback().embeddings.create({
            model: 'text-embedding-3-small',
            input: query,
            encoding_format: 'float'
          });
        } else {
          throw embErr;
        }
      }
      const queryVector = embeddingResponse.data[0].embedding;

      vectorResults = await Page.aggregate([
        {
          $vectorSearch: {
            index: 'vector_index',
            path: 'embedding',
            queryVector: queryVector,
            numCandidates: 100,
            limit: 5
          }
        },
        {
          $lookup: {
            from: 'manuals',
            localField: 'manual_id',
            foreignField: '_id',
            as: 'manual'
          }
        },
        { $unwind: '$manual' },
        {
          $project: {
            _id: 1,
            manual_title: '$manual.title',
            manual_id: 1,
            page_number: 1,
            raw_text: 1,
            page_image_path: 1,
            score: { $meta: 'vectorSearchScore' }
          }
        }
      ]);
    } catch (vectorErr) {
      console.warn('Vector search or embedding generation failed, falling back to text search:', vectorErr.message);
      // Fallback: standard keyword text search using $text
      try {
        vectorResults = await Page.aggregate([
          {
            $match: {
              $text: { $search: query }
            }
          },
          {
            $lookup: {
              from: 'manuals',
              localField: 'manual_id',
              foreignField: '_id',
              as: 'manual'
            }
          },
          { $unwind: '$manual' },
          {
            $project: {
              _id: 1,
              manual_title: '$manual.title',
              manual_id: 1,
              page_number: 1,
              raw_text: 1,
              page_image_path: 1,
              score: { $literal: 1.0 } // constant score for text search
            }
          },
          { $limit: 5 }
        ]);
      } catch (textErr) {
        console.warn('Text index search failed, falling back to regex search:', textErr.message);
        vectorResults = [];
      }

      // If text search returned nothing (or failed), try simple regex search as a last resort
      if (vectorResults.length === 0) {
        console.warn('Attempting simple regex search...');
        vectorResults = await Page.aggregate([
          {
            $match: {
              raw_text: { $regex: query, $options: 'i' }
            }
          },
          {
            $lookup: {
              from: 'manuals',
              localField: 'manual_id',
              foreignField: '_id',
              as: 'manual'
            }
          },
          { $unwind: '$manual' },
          {
            $project: {
              _id: 1,
              manual_title: '$manual.title',
              manual_id: 1,
              page_number: 1,
              raw_text: 1,
              page_image_path: 1,
              score: { $literal: 0.5 }
            }
          },
          { $limit: 5 }
        ]);
      }
    }

    // Format results and generate summaries using Groq (Phase 5)
    const formattedResults = await Promise.all(vectorResults.map(async (res) => {
      let summary = "Summary unavailable.";
      try {
        const prompt = `Here is text from page ${res.page_number} of manual '${res.manual_title}': 
"${res.raw_text}"
Based only on this text, answer/summarize what it says relevant to the query: '${query}'. Keep it short (2-4 sentences).`;
        
        const chatCompletion = await getGroq().chat.completions.create({
          messages: [{ role: 'user', content: prompt }],
          model: 'llama-3.3-70b-versatile',
          max_tokens: 150,
          temperature: 0.2
        });
        summary = chatCompletion.choices[0].message.content.trim();
      } catch (err) {
        console.error(`Groq summarization failed for page ${res.page_number}:`, err);
      }

      return {
        manual_title: res.manual_title,
        manual_id: res.manual_id,
        page_number: res.page_number,
        summary: summary,
        snippet: res.raw_text.substring(0, 300) + '...',
        raw_text: res.raw_text,
        page_image_url: `/api/files/${res.page_image_path.split('\\').pop().split('/').pop()}`,
        relevance_score: res.score
      };
    }));

    res.json({ results: formattedResults });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Internal server error during search. Ensure Vector Search index is created.' });
  }
};
