const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { OUTPUT_DIR } = require('../config');
const contentService = require('../services/contentService');
const videoService = require('../services/videoService');

// Input validation schema
const schema = Joi.object({
  productName: Joi.string().min(1).max(120).required(),
  description: Joi.string().min(10).max(2000).required(),
  tone: Joi.string()
    .valid('energetic', 'professional', 'playful', 'luxurious', 'friendly')
    .default('professional'),
  ctaText: Joi.string().max(60).default('Shop Now'),
});

/**
 * POST /api/video/generate
 * Orchestrates: validate → AI content → video render → respond
 */
async function generate(req, res, next) {
  const jobId = uuidv4();
  console.log(`\n[${jobId}] ▶ New video generation job`);

  // 1. Validate inputs
  const { error, value } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'Product image is required.' });
  }

  const { productName, description, tone, ctaText } = value;
  const imagePath = req.file.path;

  try {
    // 2. Generate structured content via OpenAI
    console.log(`[${jobId}] 🤖 Generating AI content...`);
    const content = await contentService.generateContent({
      productName,
      description,
      tone,
      ctaText,
    });
    console.log(`[${jobId}] ✅ AI content ready:`, JSON.stringify(content, null, 2));

    // 3. Render video with FFmpeg
    console.log(`[${jobId}] 🎬 Rendering video...`);
    const outputFilename = `${jobId}.mp4`;
    const outputPath = path.join(OUTPUT_DIR, outputFilename);

    await videoService.renderVideo({
      jobId,
      imagePath,
      content,
      outputPath,
    });

    console.log(`[${jobId}] ✅ Video rendered: ${outputPath}`);

    // 4. Respond
    const videoUrl = `/outputs/${outputFilename}`;
    res.json({
      success: true,
      jobId,
      videoUrl,
      content,
      message: 'Video generated successfully.',
    });
  } catch (err) {
    console.error(`[${jobId}] ❌ Error:`, err.message);
    next(err);
  } finally {
    // Clean up uploaded image
    fs.unlink(imagePath, () => {});
  }
}

module.exports = { generate };
