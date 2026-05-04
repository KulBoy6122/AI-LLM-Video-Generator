const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const { VIDEO, OUTPUT_DIR } = require('../config');

// Point fluent-ffmpeg at the bundled binary
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

const TEMP_DIR = path.join(OUTPUT_DIR, '.tmp');

/**
 * Main entry point.
 * Builds a video from a product image + AI-generated content.
 *
 * Pipeline:
 *   1. Prepare base image (resize + pad to 1280×720)
 *   2. For each scene: burn text overlay onto a copy of the image → PNG frame
 *   3. Concatenate scene clips with fade transitions
 *   4. Add intro (headline) and outro (CTA + tagline) slides
 *   5. Merge everything into final MP4
 */
async function renderVideo({ jobId, imagePath, content, outputPath }) {
  const tmpDir = path.join(TEMP_DIR, jobId);
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    // Step 1: Prepare base image
    const baseImagePath = path.join(tmpDir, 'base.png');
    await prepareImage(imagePath, baseImagePath);

    // Step 2: Build scene clips
    const scenePaths = [];

    // Intro slide — headline on a dark overlay
    const introPath = path.join(tmpDir, 'intro.mp4');
    await buildTextSlide({
      baseImage: baseImagePath,
      text: content.headline,
      fontSize: VIDEO.FONT_SIZE_TITLE,
      duration: 3,
      outputPath: introPath,
      overlayOpacity: 0.55,
      textColor: 'white',
      position: 'center',
    });
    scenePaths.push(introPath);

    // Product scenes
    for (let i = 0; i < content.scenes.length; i++) {
      const scene = content.scenes[i];
      const scenePath = path.join(tmpDir, `scene_${i}.mp4`);
      await buildTextSlide({
        baseImage: baseImagePath,
        text: scene.caption,
        fontSize: VIDEO.FONT_SIZE_CAPTION,
        duration: scene.duration || VIDEO.DURATION_PER_SCENE,
        outputPath: scenePath,
        overlayOpacity: 0.35,
        textColor: 'white',
        position: 'bottom',
      });
      scenePaths.push(scenePath);
    }

    // Outro slide — CTA + tagline
    const outroPath = path.join(tmpDir, 'outro.mp4');
    await buildOutroSlide({
      baseImage: baseImagePath,
      ctaText: content.ctaText,
      tagline: content.tagline,
      duration: 4,
      outputPath: outroPath,
    });
    scenePaths.push(outroPath);

    // Step 3: Concatenate all clips
    await concatenateClips(scenePaths, outputPath);
  } finally {
    // Clean up temp files
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// Image preparation
// ---------------------------------------------------------------------------

async function prepareImage(inputPath, outputPath) {
  await sharp(inputPath)
    .resize(VIDEO.WIDTH, VIDEO.HEIGHT, {
      fit: 'contain',
      background: { r: 10, g: 10, b: 10, alpha: 1 },
    })
    .png()
    .toFile(outputPath);
}

// ---------------------------------------------------------------------------
// Build a single scene clip: image + text overlay via FFmpeg drawtext
// ---------------------------------------------------------------------------

async function buildTextSlide({
  baseImage,
  text,
  fontSize,
  duration,
  outputPath,
  overlayOpacity,
  textColor,
  position,
}) {
  // Escape special characters for FFmpeg drawtext
  const safeText = escapeDrawtext(text);

  // Vertical position
  const yExpr =
    position === 'center'
      ? '(h-text_h)/2'
      : `h-text_h-${Math.round(VIDEO.HEIGHT * 0.08)}`; // bottom with padding

  // Dark semi-transparent band behind text
  const bandHeight = fontSize * 3;
  const bandY =
    position === 'center'
      ? `(h-${bandHeight})/2`
      : `h-${bandHeight}-${Math.round(VIDEO.HEIGHT * 0.05)}`;

  const overlayAlpha = Math.round(overlayOpacity * 255)
    .toString(16)
    .padStart(2, '0');

  const vfChain = [
    // Dark band
    `drawbox=x=0:y=${bandY}:w=iw:h=${bandHeight}:color=black@${overlayOpacity}:t=fill`,
    // Text with shadow
    `drawtext=text='${safeText}':fontsize=${fontSize}:fontcolor=${textColor}:` +
      `x=(w-text_w)/2:y=${yExpr}:` +
      `shadowcolor=black:shadowx=2:shadowy=2:` +
      `line_spacing=8`,
    // Fade in/out
    `fade=t=in:st=0:d=${VIDEO.FADE_DURATION}`,
    `fade=t=out:st=${duration - VIDEO.FADE_DURATION}:d=${VIDEO.FADE_DURATION}`,
  ].join(',');

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(baseImage)
      .inputOptions([`-loop 1`, `-t ${duration}`])
      .videoFilters(vfChain)
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        `-r ${VIDEO.FPS}`,
        '-an', // no audio
      ])
      .output(outputPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

// ---------------------------------------------------------------------------
// Outro slide with two lines of text (CTA + tagline)
// ---------------------------------------------------------------------------

async function buildOutroSlide({ baseImage, ctaText, tagline, duration, outputPath }) {
  const safeCta = escapeDrawtext(ctaText);
  const safeTagline = escapeDrawtext(tagline);

  const ctaY = `(h/2)-${VIDEO.FONT_SIZE_CTA}`;
  const taglineY = `(h/2)+${Math.round(VIDEO.FONT_SIZE_CTA * 0.4)}`;

  const vfChain = [
    // Full dark overlay for outro
    `drawbox=x=0:y=0:w=iw:h=ih:color=black@0.6:t=fill`,
    // CTA text (large, accent color)
    `drawtext=text='${safeCta}':fontsize=${VIDEO.FONT_SIZE_CTA}:fontcolor=0xFFD700:` +
      `x=(w-text_w)/2:y=${ctaY}:` +
      `shadowcolor=black:shadowx=2:shadowy=2`,
    // Tagline (smaller, white)
    `drawtext=text='${safeTagline}':fontsize=${VIDEO.FONT_SIZE_CAPTION - 4}:fontcolor=white:` +
      `x=(w-text_w)/2:y=${taglineY}:` +
      `shadowcolor=black:shadowx=1:shadowy=1`,
    // Fade in/out
    `fade=t=in:st=0:d=${VIDEO.FADE_DURATION}`,
    `fade=t=out:st=${duration - VIDEO.FADE_DURATION}:d=${VIDEO.FADE_DURATION}`,
  ].join(',');

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(baseImage)
      .inputOptions([`-loop 1`, `-t ${duration}`])
      .videoFilters(vfChain)
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        `-r ${VIDEO.FPS}`,
        '-an',
      ])
      .output(outputPath)
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

// ---------------------------------------------------------------------------
// Concatenate clips using FFmpeg concat demuxer
// ---------------------------------------------------------------------------

async function concatenateClips(clipPaths, outputPath) {
  // Write a concat list file
  const listPath = outputPath.replace('.mp4', '_list.txt');
  const listContent = clipPaths.map((p) => `file '${p}'`).join('\n');
  fs.writeFileSync(listPath, listContent);

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(listPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 22',
        '-pix_fmt yuv420p',
        '-movflags +faststart', // web-optimized
      ])
      .output(outputPath)
      .on('end', () => {
        fs.unlink(listPath, () => {});
        resolve();
      })
      .on('error', (err) => {
        fs.unlink(listPath, () => {});
        reject(err);
      })
      .run();
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Escape text for FFmpeg drawtext filter.
 * Handles: single quotes, colons, backslashes, special chars.
 */
function escapeDrawtext(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\u2019") // replace straight apostrophe with curly
    .replace(/:/g, '\\:')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/,/g, '\\,');
}

module.exports = { renderVideo };
