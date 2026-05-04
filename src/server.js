require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const { UPLOAD_DIR, OUTPUT_DIR, PORT } = require('./config');
const videoRoutes = require('./routes/video');

const app = express();

// Ensure required directories exist
[UPLOAD_DIR, OUTPUT_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve generated videos as static files
app.use('/outputs', express.static(OUTPUT_DIR));

// Routes
app.use('/api/video', videoRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

const port = PORT || 3000;
app.listen(port, () => {
  console.log(`\n🚀 AI Video Pipeline running on http://localhost:${port}`);
  console.log(`   POST /api/video/generate  — generate a marketing video`);
  console.log(`   GET  /health              — health check\n`);
});

module.exports = app;
