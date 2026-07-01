const mongoose = require('mongoose');

const manualSchema = new mongoose.Schema({
  title: { type: String, required: true },
  original_filename: { type: String, required: true },
  file_path: { type: String, required: true },
  total_pages: { type: Number, default: 0 },
  upload_status: { 
    type: String, 
    enum: ['pending', 'processing', 'done', 'failed'],
    default: 'pending'
  },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Manual', manualSchema);
