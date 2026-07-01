const mongoose = require('mongoose');

const pageSchema = new mongoose.Schema({
  manual_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Manual', required: true },
  page_number: { type: Number, required: true },
  extraction_method: { 
    type: String, 
    enum: ['text_layer', 'ocr_tesseract', 'ocr_cloud', 'pending'],
    default: 'pending'
  },
  raw_text: { type: String, default: '' },
  ocr_confidence: { type: Number, default: null },
  page_image_path: { type: String, default: '' },
  embedding: { type: [Number], default: [] },
  processing_status: { 
    type: String, 
    enum: ['pending', 'done', 'failed'],
    default: 'pending'
  },
  created_at: { type: Date, default: Date.now }
});

// Text index for standard keyword search
pageSchema.index({ raw_text: 'text' });

module.exports = mongoose.model('Page', pageSchema);
