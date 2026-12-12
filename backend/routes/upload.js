const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

router.post('/', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded.' });
  }
  
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol;
  const protocol = String(rawProto).split(',')[0].trim();
  const host = req.get('host');
  const imageUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
  res.status(201).json({ imageUrl });
});

router.post('/multiple', upload.array('images', 10), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: 'No files uploaded.' });
  }
  
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol;
  const protocol = String(rawProto).split(',')[0].trim();
  const host = req.get('host');
  const imageUrls = req.files.map(file => `${protocol}://${host}/uploads/${file.filename}`);
  res.status(201).json({ imageUrls });
});

module.exports = router;
