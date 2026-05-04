require('dotenv').config()
const express = require('express')
const fs      = require('fs')
const { UPLOAD_DIR, OUTPUT_DIR, PORT } = require('./config')
const videoRoutes = require('./routes/video')

const app = express()

;[UPLOAD_DIR, OUTPUT_DIR].forEach(dir => { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }) })

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use('/outputs', express.static(OUTPUT_DIR))
app.use('/api/video', videoRoutes)
app.get('/health', (_req, res) => res.json({ status: 'ok' }))
app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message || 'Server error' }))

app.listen(PORT, () => console.log(`🚀 API on http://localhost:${PORT}`))
module.exports = app
