const express = require('express');
const multer = require('multer');
const { uploadManual, deleteManual } = require('../controllers/uploadController');
const Manual = require('../models/Manual');
const path = require('path');
const fs = require('fs');

const router = express.Router();

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, process.env.FILE_STORAGE_PATH || './uploads');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

router.post('/upload', upload.array('files', 20), uploadManual);
router.delete('/:id', deleteManual);

router.get('/', async (req, res) => {
  try {
    const manuals = await Manual.find().sort({ created_at: -1 });
    res.json(manuals);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch manuals' });
  }
});

// Serve the original PDF inline so it can be opened in a new browser tab
router.get('/:id/file', async (req, res) => {
  try {
    const manual = await Manual.findById(req.params.id);
    if (!manual) return res.status(404).json({ error: 'Manual not found' });
    const filePath = path.resolve(manual.file_path);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found on disk' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${manual.original_filename}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.status(500).json({ error: 'Failed to serve PDF' });
  }
});

module.exports = router;
