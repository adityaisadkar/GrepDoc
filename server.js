const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const manualRoutes = require('./routes/manualRoutes');
const searchRoutes = require('./routes/searchRoutes');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Ensure upload directory exists
const uploadDir = process.env.FILE_STORAGE_PATH || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/manuals', manualRoutes);
app.use('/api/search', searchRoutes);

// Serve static images (converted PDF pages)
app.use('/api/files', express.static(path.resolve(uploadDir)));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
