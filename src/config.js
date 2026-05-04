const path = require('path')

module.exports = {
  PORT:          process.env.PORT || 3000,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  GROQ_API_KEY:   process.env.GROQ_API_KEY,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  OUTPUT_DIR: path.resolve(process.env.OUTPUT_DIR || './outputs'),
  UPLOAD_DIR: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  VIDEO: {
    WIDTH: 1280, HEIGHT: 720, FPS: 30,
    DURATION_PER_SCENE: 4, FADE_DURATION: 0.5,
  },
}
