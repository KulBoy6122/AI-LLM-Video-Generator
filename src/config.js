const path = require('path');

module.exports = {
  PORT: process.env.PORT || 3000,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  OPENAI_MODEL: 'gpt-4o',
  OUTPUT_DIR: path.resolve(process.env.OUTPUT_DIR || './outputs'),
  UPLOAD_DIR: path.resolve(process.env.UPLOAD_DIR || './uploads'),

  // Video settings
  VIDEO: {
    WIDTH: 1280,
    HEIGHT: 720,
    FPS: 30,
    DURATION_PER_SCENE: 4,   // seconds each scene is shown
    FADE_DURATION: 0.5,       // seconds for fade transitions
    FONT_SIZE_TITLE: 52,
    FONT_SIZE_CAPTION: 36,
    FONT_SIZE_CTA: 44,
  },
};
