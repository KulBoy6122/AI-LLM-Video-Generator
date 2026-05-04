const express = require('express')
const multer  = require('multer')
const path    = require('path')
const { v4: uuidv4 } = require('uuid')
const { UPLOAD_DIR }    = require('../config')
const videoController   = require('../controllers/videoController')

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename:    (_req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`),
})

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp']
    const ext = path.extname(file.originalname).toLowerCase()
    allowed.includes(ext) ? cb(null, true) : cb(new Error(`Unsupported type: ${ext}`))
  },
})

const router = express.Router()
router.post('/generate', upload.single('image'), videoController.generate)
module.exports = router
