const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { UPLOAD_DIR } = require('../config');
const videoController = require('../controllers/videoController');

// Multer storage — keep original extension, prefix with uuid
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    cb(new Error(`Unsupported file type: ${ext}. Allowed: ${allowed.join(', ')}`));
  },
});

/**
 * POST /api/video/generate
 * Body (multipart/form-data):
 *   - image        : product image file (required)
 *   - productName  : string (required)
 *   - description  : string (required)
 *   - tone         : string (optional, e.g. "energetic", "professional", "playful")
 *   - ctaText      : string (optional, e.g. "Shop Now")
 */
router.post('/generate', upload.single('image'), videoController.generate);

module.exports = router;
