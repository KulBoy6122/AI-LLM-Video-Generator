/**
 * videoService.js
 *
 * Renders a marketing video without relying on FFmpeg's drawtext/fontconfig.
 *
 * Strategy:
 *   1. sharp resizes the product image to 1280×720
 *   2. For each slide, sharp composites an SVG text overlay onto the image → PNG frame
 *   3. FFmpeg encodes each PNG frame into a short MP4 clip (loop + fade)
 *   4. FFmpeg concat-demuxes all clips into the final MP4
 *
 * This avoids the "Failed to inject frame into filter network" error caused by
 * the bundled ffmpeg lacking fontconfig support.
 */

const ffmpeg   = require('fluent-ffmpeg')
const ffmpegBin = require('@ffmpeg-installer/ffmpeg')
const path     = require('path')
const fs       = require('fs')
const sharp    = require('sharp')
const { VIDEO, OUTPUT_DIR } = require('../config')

ffmpeg.setFfmpegPath(ffmpegBin.path)

const TEMP_DIR = path.join(OUTPUT_DIR, '.tmp')
const { WIDTH, HEIGHT, FPS, FADE_DURATION } = VIDEO

// ── Public entry point ────────────────────────────────────────────────────────

async function renderVideo({ jobId, imagePath, content, outputPath }) {
  const tmpDir = path.join(TEMP_DIR, jobId)
  fs.mkdirSync(tmpDir, { recursive: true })

  try {
    // 1. Resize base image once
    const baseImage = path.join(tmpDir, 'base.png')
    await prepareImage(imagePath, baseImage)

    const clips = []

    // 2. Intro — headline
    clips.push(await buildSlide({
      tmpDir, baseImage,
      name:     'intro',
      lines:    [{ text: content.headline, size: 58, weight: 'bold', color: '#ffffff' }],
      position: 'center',
      overlay:  0.55,
      duration: 3,
    }))

    // 3. Scene slides
    for (let i = 0; i < content.scenes.length; i++) {
      clips.push(await buildSlide({
        tmpDir, baseImage,
        name:     `scene_${i}`,
        lines:    [{ text: content.scenes[i].caption, size: 40, weight: '600', color: '#ffffff' }],
        position: 'bottom',
        overlay:  0.40,
        duration: content.scenes[i].duration || VIDEO.DURATION_PER_SCENE,
      }))
    }

    // 4. Outro — CTA + tagline
    clips.push(await buildSlide({
      tmpDir, baseImage,
      name:     'outro',
      lines: [
        { text: content.ctaText, size: 56, weight: 'bold',   color: '#FFD700' },
        { text: content.tagline, size: 32, weight: 'normal', color: '#e2e2f0' },
      ],
      position: 'center',
      overlay:  0.65,
      duration: 4,
    }))

    // 5. Encode + concat
    await concatenateClips(clips, outputPath)

  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

// ── Image preparation ─────────────────────────────────────────────────────────

async function prepareImage(src, dest) {
  await sharp(src)
    .resize(WIDTH, HEIGHT, {
      fit: 'cover',
      position: 'centre',
    })
    .png()
    .toFile(dest)
}

// ── Build one slide: sharp composites SVG text → PNG, then FFmpeg encodes ────

async function buildSlide({ tmpDir, baseImage, name, lines, position, overlay, duration }) {
  const framePath = path.join(tmpDir, `${name}_frame.png`)
  const clipPath  = path.join(tmpDir, `${name}.mp4`)

  // Compose the frame with sharp + SVG overlay
  await compositeTextFrame({ baseImage, framePath, lines, position, overlay })

  // Encode the still frame into a video clip with fade in/out
  await encodeClip({ framePath, clipPath, duration })

  return clipPath
}

// ── SVG text compositing via sharp ───────────────────────────────────────────

async function compositeTextFrame({ baseImage, framePath, lines, position, overlay }) {
  // Measure approximate text block height
  const lineHeight = (size) => Math.round(size * 1.35)
  const totalTextH = lines.reduce((acc, l) => acc + lineHeight(l.size), 0)
    + (lines.length - 1) * 12  // gap between lines

  const padding  = 32
  const bandH    = totalTextH + padding * 2
  const bandY    = position === 'center'
    ? Math.round((HEIGHT - bandH) / 2)
    : HEIGHT - bandH - 24   // bottom with margin

  // Build SVG
  const svgLines = lines.map((l, i) => {
    const prevH = lines.slice(0, i).reduce((a, x) => a + lineHeight(x.size) + 12, 0)
    const y = padding + prevH + l.size  // SVG text y = baseline
    return `<text
      x="50%"
      y="${y}"
      text-anchor="middle"
      font-family="Arial, Helvetica, sans-serif"
      font-size="${l.size}"
      font-weight="${l.weight}"
      fill="${l.color}"
      filter="url(#shadow)"
    >${escSvg(l.text)}</text>`
  }).join('\n')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${bandH}">
  <defs>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="rgba(0,0,0,0.85)" />
    </filter>
  </defs>
  <rect width="${WIDTH}" height="${bandH}"
    fill="rgba(0,0,0,${overlay})" rx="0" />
  ${svgLines}
</svg>`

  const svgBuf = Buffer.from(svg)

  await sharp(baseImage)
    .composite([{
      input: svgBuf,
      top:   bandY,
      left:  0,
    }])
    .png()
    .toFile(framePath)
}

// ── FFmpeg: encode a still PNG into a short MP4 clip ─────────────────────────

function encodeClip({ framePath, clipPath, duration }) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(framePath)
      .inputOptions(['-loop 1', `-t ${duration}`])
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        `-r ${FPS}`,
        '-an',
        // Fade in/out using the expression-based vf (no drawtext, no fonts needed)
        `-vf fade=t=in:st=0:d=${FADE_DURATION},fade=t=out:st=${duration - FADE_DURATION}:d=${FADE_DURATION}`,
      ])
      .output(clipPath)
      .on('end', resolve)
      .on('error', reject)
      .run()
  })
}

// ── FFmpeg concat ─────────────────────────────────────────────────────────────

function concatenateClips(clipPaths, outputPath) {
  const listPath = outputPath.replace('.mp4', '_list.txt')
  fs.writeFileSync(listPath, clipPaths.map(p => `file '${p}'`).join('\n'))

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(listPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 22',
        '-pix_fmt yuv420p',
        '-movflags +faststart',
      ])
      .output(outputPath)
      .on('end', () => { fs.unlink(listPath, () => {}); resolve() })
      .on('error', (err) => { fs.unlink(listPath, () => {}); reject(err) })
      .run()
  })
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function escSvg(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

module.exports = { renderVideo }
