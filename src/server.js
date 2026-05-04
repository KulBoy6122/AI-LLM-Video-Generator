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

// Serve the UI
app.use(express.static(path.join(__dirname, '..', 'public')));

// Serve generated videos
app.use('/outputs', express.static(OUTPUT_DIR));

// API routes
app.use('/api/video', videoRoutes);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

const port = PORT || 3000;
app.listen(port, () => {
  console.log(`\n🚀 AI Video Pipeline running on http://localhost:${port}`);
  console.log(`   UI  → http://localhost:${port}`);
  console.log(`   API → POST http://localhost:${port}/api/video/generate\n`);
});

module.exports = app;
