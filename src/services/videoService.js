/**
 * videoService.js
 *
 * Cinematic marketing video pipeline — each slide is visually distinct:
 *
 *  Slide 0 — INTRO      : slow zoom-in  (Ken Burns) + dark vignette + headline center
 *  Slide 1 — SCENE 1    : pan left→right + warm color grade + caption bottom-left
 *  Slide 2 — SCENE 2    : zoom-out      + cool blue tint   + caption bottom-right
 *  Slide 3 — SCENE 3    : pan right→left + neutral          + caption bottom-left
 *  Slide N — OUTRO      : slow zoom-in  + heavy dark overlay + CTA center + tagline
 *
 * Text is burned onto frames by sharp (SVG composite) — no FFmpeg drawtext/fontconfig.
 * Motion (Ken Burns / pan) is done with FFmpeg zoompan filter on the pre-labeled frame.
 * Crossfade transitions are rendered with FFmpeg xfade filter between consecutive clips.
 */

const ffmpeg    = require('fluent-ffmpeg')
const ffmpegBin = require('@ffmpeg-installer/ffmpeg')
const path      = require('path')
const fs        = require('fs')
const sharp     = require('sharp')
const { VIDEO, OUTPUT_DIR } = require('../config')

ffmpeg.setFfmpegPath(ffmpegBin.path)

const TEMP_DIR = path.join(OUTPUT_DIR, '.tmp')
const W = VIDEO.WIDTH   // 1280
const H = VIDEO.HEIGHT  // 720
const FPS = VIDEO.FPS   // 30

// ─────────────────────────────────────────────────────────────────────────────
// Slide definitions — each has a motion style + color grade + text layout
// ─────────────────────────────────────────────────────────────────────────────

function buildSlideDefinitions(content) {
  return [
    // ── INTRO ──────────────────────────────────────────────────────────────
    {
      name:     'intro',
      duration: 3.5,
      motion:   'zoom-in',          // slow zoom from 1.0 → 1.12
      grade:    'vignette',         // dark edges, cinematic
      overlay:  0.45,
      textPosition: 'center',
      lines: [
        { text: content.headline, size: 62, weight: 'bold', color: '#ffffff', shadow: true },
      ],
    },

    // ── SCENE 1 ────────────────────────────────────────────────────────────
    {
      name:     'scene_0',
      duration: 4,
      motion:   'pan-left',         // slow pan left → right
      grade:    'warm',             // warm golden tint
      overlay:  0.30,
      textPosition: 'bottom-left',
      lines: [
        { text: content.scenes[0]?.caption || '', size: 38, weight: '700', color: '#fff8e7', shadow: true },
      ],
    },

    // ── SCENE 2 ────────────────────────────────────────────────────────────
    {
      name:     'scene_1',
      duration: 4,
      motion:   'zoom-out',         // slow zoom from 1.12 → 1.0
      grade:    'cool',             // cool blue tint
      overlay:  0.30,
      textPosition: 'bottom-right',
      lines: [
        { text: content.scenes[1]?.caption || '', size: 38, weight: '700', color: '#e8f4ff', shadow: true },
      ],
    },

    // ── SCENE 3 ────────────────────────────────────────────────────────────
    {
      name:     'scene_2',
      duration: 4,
      motion:   'pan-right',        // slow pan right → left
      grade:    'neutral',
      overlay:  0.30,
      textPosition: 'bottom-left',
      lines: [
        { text: content.scenes[2]?.caption || '', size: 38, weight: '700', color: '#ffffff', shadow: true },
      ],
    },

    // ── OUTRO ──────────────────────────────────────────────────────────────
    {
      name:     'outro',
      duration: 4,
      motion:   'zoom-in-slow',     // very slow dramatic zoom
      grade:    'dark',             // heavy dark overlay for text legibility
      overlay:  0.70,
      textPosition: 'center',
      lines: [
        { text: content.ctaText, size: 64, weight: 'bold',   color: '#FFD700', shadow: true },
        { text: content.tagline, size: 30, weight: '500',    color: '#e2e2f0', shadow: true },
      ],
    },
  ]
}

// ─────────────────────────────────────────────────────────────────────────────
// Public entry point
// ─────────────────────────────────────────────────────────────────────────────

async function renderVideo({ jobId, imagePath, content, outputPath }) {
  const tmpDir = path.join(TEMP_DIR, jobId)
  fs.mkdirSync(tmpDir, { recursive: true })

  try {
    // 1. Prepare a large source image (oversized so Ken Burns has room to move)
    const srcImage = path.join(tmpDir, 'src.png')
    await prepareSourceImage(imagePath, srcImage)

    const slides = buildSlideDefinitions(content)
    const clips  = []

    // 2. Render each slide
    for (const slide of slides) {
      console.log(`  [video] Rendering slide: ${slide.name}`)
      const labeledFrame = path.join(tmpDir, `${slide.name}_labeled.png`)
      const clipPath     = path.join(tmpDir, `${slide.name}.mp4`)

      // a) Burn text + color grade onto a still frame via sharp
      await compositeFrame({ srcImage, outPath: labeledFrame, slide })

      // b) Animate the frame with FFmpeg zoompan (Ken Burns / pan)
      await encodeAnimatedClip({ framePath: labeledFrame, clipPath, slide })

      clips.push(clipPath)
    }

    // 3. Crossfade all clips together
    console.log(`  [video] Crossfading ${clips.length} clips…`)
    await crossfadeConcat(clips, outputPath)

  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Image preparation — oversized so zoompan has pixels to work with
// ─────────────────────────────────────────────────────────────────────────────

async function prepareSourceImage(src, dest) {
  // 20% larger than output so Ken Burns zoom never shows black borders
  await sharp(src)
    .resize(Math.round(W * 1.25), Math.round(H * 1.25), {
      fit: 'cover',
      position: 'centre',
    })
    .png()
    .toFile(dest)
}

// ─────────────────────────────────────────────────────────────────────────────
// Composite text + color grade onto a still PNG via sharp SVG
// ─────────────────────────────────────────────────────────────────────────────

async function compositeFrame({ srcImage, outPath, slide }) {
  const { lines, textPosition, overlay, grade } = slide

  // ── Color grade layer (full-frame SVG tint) ──────────────────────────────
  const gradeColor = {
    warm:    'rgba(255,180,60,0.18)',
    cool:    'rgba(60,120,255,0.18)',
    dark:    'rgba(0,0,0,0.0)',       // handled by overlay
    vignette:'rgba(0,0,0,0.0)',
    neutral: 'rgba(0,0,0,0.0)',
  }[grade] || 'rgba(0,0,0,0)'

  // ── Vignette (radial gradient darkening edges) ───────────────────────────
  const vignetteLayer = grade === 'vignette' ? `
    <radialGradient id="vig" cx="50%" cy="50%" r="70%">
      <stop offset="0%"   stop-color="transparent"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.65)"/>
    </radialGradient>
    <rect width="${W}" height="${H}" fill="url(#vig)"/>
  ` : ''

  // ── Text block ────────────────────────────────────────────────────────────
  const lineH   = (size) => Math.round(size * 1.4)
  const gap     = 14
  const totalH  = lines.reduce((a, l) => a + lineH(l.size), 0) + (lines.length - 1) * gap
  const padX    = 48
  const padY    = 28
  const bandH   = totalH + padY * 2

  // Position the band
  let bandX = 0
  let bandW = W
  let textAnchor = 'middle'
  let textX = '50%'

  if (textPosition === 'bottom-left') {
    bandW = Math.round(W * 0.65)
    textAnchor = 'start'
    textX = `${padX}`
  } else if (textPosition === 'bottom-right') {
    bandX = W - Math.round(W * 0.65)
    bandW = Math.round(W * 0.65)
    textAnchor = 'end'
    textX = `${bandW - padX}`
  }

  const bandY = textPosition === 'center'
    ? Math.round((H - bandH) / 2)
    : H - bandH - 28

  // Build text elements
  const textEls = lines.map((l, i) => {
    const prevH = lines.slice(0, i).reduce((a, x) => a + lineH(x.size) + gap, 0)
    const y = padY + prevH + l.size * 0.85  // baseline offset
    return `<text
      x="${textX}"
      y="${y}"
      text-anchor="${textAnchor}"
      font-family="Arial Black, Arial, Helvetica, sans-serif"
      font-size="${l.size}"
      font-weight="${l.weight}"
      fill="${l.color}"
      filter="url(#dropshadow)"
    >${escSvg(l.text)}</text>`
  }).join('\n')

  // Full SVG (sized to the band, composited at bandY)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bandW}" height="${bandH}">
  <defs>
    <filter id="dropshadow" x="-8%" y="-8%" width="116%" height="116%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="rgba(0,0,0,0.9)"/>
    </filter>
  </defs>
  <rect width="${bandW}" height="${bandH}" fill="rgba(0,0,0,${overlay})"/>
  ${textEls}
</svg>`

  // Full-frame grade + vignette SVG
  const gradeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>${grade === 'vignette' ? `
    <radialGradient id="vig" cx="50%" cy="50%" r="70%">
      <stop offset="0%"   stop-color="transparent"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.65)"/>
    </radialGradient>` : ''}
  </defs>
  <rect width="${W}" height="${H}" fill="${gradeColor}"/>
  ${vignetteLayer}
</svg>`

  const layers = [
    { input: Buffer.from(gradeSvg), top: 0, left: 0 },
    { input: Buffer.from(svg),      top: bandY, left: bandX },
  ]

  // Resize source to exact output size for compositing
  await sharp(srcImage)
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .composite(layers)
    .png()
    .toFile(outPath)
}

// ─────────────────────────────────────────────────────────────────────────────
// FFmpeg: animate a still frame with zoompan (Ken Burns / pan)
// ─────────────────────────────────────────────────────────────────────────────

function encodeAnimatedClip({ framePath, clipPath, slide }) {
  const { duration, motion } = slide
  const totalFrames = Math.round(duration * FPS)

  // zoompan filter expressions — all produce W×H output
  // z = zoom level (1.0 = no zoom), x/y = top-left crop origin
  const motionFilters = {
    // Slow zoom in: 1.0 → 1.12
    'zoom-in': [
      `zoompan=z='min(zoom+0.0004,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
      `:d=${totalFrames}:s=${W}x${H}:fps=${FPS}`,
    ].join(''),

    // Slow zoom out: 1.12 → 1.0
    'zoom-out': [
      `zoompan=z='if(eq(on\\,1)\\,1.12\\,max(zoom-0.0004\\,1.0))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
      `:d=${totalFrames}:s=${W}x${H}:fps=${FPS}`,
    ].join(''),

    // Very slow dramatic zoom in: 1.0 → 1.08
    'zoom-in-slow': [
      `zoompan=z='min(zoom+0.00025,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
      `:d=${totalFrames}:s=${W}x${H}:fps=${FPS}`,
    ].join(''),

    // Pan left to right (fixed zoom 1.08, x moves 0 → max)
    'pan-left': [
      `zoompan=z='1.08':x='(iw-iw/zoom)*on/${totalFrames}':y='ih/2-(ih/zoom/2)'`,
      `:d=${totalFrames}:s=${W}x${H}:fps=${FPS}`,
    ].join(''),

    // Pan right to left
    'pan-right': [
      `zoompan=z='1.08':x='(iw-iw/zoom)*(1-on/${totalFrames})':y='ih/2-(ih/zoom/2)'`,
      `:d=${totalFrames}:s=${W}x${H}:fps=${FPS}`,
    ].join(''),
  }

  const zoomFilter = motionFilters[motion] || motionFilters['zoom-in']

  // Add fade in/out on top of the motion
  const fadeFilter = [
    `fade=t=in:st=0:d=0.4`,
    `fade=t=out:st=${duration - 0.4}:d=0.4`,
  ].join(',')

  const vf = `${zoomFilter},${fadeFilter}`

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(framePath)
      .inputOptions(['-loop 1', `-t ${duration + 0.1}`])  // slight extra to avoid last-frame stutter
      .videoFilters(vf)
      .outputOptions([
        '-c:v libx264',
        '-preset fast',
        '-crf 20',
        '-pix_fmt yuv420p',
        `-r ${FPS}`,
        `-t ${duration}`,
        '-an',
      ])
      .output(clipPath)
      .on('end', resolve)
      .on('error', reject)
      .run()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// FFmpeg xfade crossfade between all clips
// ─────────────────────────────────────────────────────────────────────────────

function crossfadeConcat(clipPaths, outputPath) {
  const XFADE_DUR = 0.5  // seconds of crossfade overlap

  if (clipPaths.length === 1) {
    // Nothing to crossfade — just copy
    return new Promise((resolve, reject) => {
      ffmpeg()
        .input(clipPaths[0])
        .outputOptions(['-c copy', '-movflags +faststart'])
        .output(outputPath)
        .on('end', resolve)
        .on('error', reject)
        .run()
    })
  }

  // Build a complex xfade filter chain
  // Each clip's offset = sum of previous clip durations minus accumulated xfade overlaps
  return new Promise((resolve, reject) => {
    const cmd = ffmpeg()

    // Add all inputs
    clipPaths.forEach(p => cmd.input(p))

    // Build filter_complex for chained xfade
    // [0][1] xfade=offset=D0-xfade [v01]; [v01][2] xfade=offset=D0+D1-2*xfade [v012]; ...
    const durations = clipPaths.map((_, i) => {
      // We need to know each clip's duration — read from slide definitions
      // Approximate from filename pattern or use fixed values
      return SLIDE_DURATIONS[i] || 4
    })

    let filterParts = []
    let prevLabel   = '[0:v]'
    let offset      = 0

    for (let i = 1; i < clipPaths.length; i++) {
      offset += durations[i - 1] - XFADE_DUR
      const outLabel = i === clipPaths.length - 1 ? '[vout]' : `[v${i}]`
      filterParts.push(
        `${prevLabel}[${i}:v]xfade=transition=fade:duration=${XFADE_DUR}:offset=${offset.toFixed(3)}${outLabel}`
      )
      prevLabel = `[v${i}]`
    }

    cmd
      .complexFilter(filterParts)
      .outputOptions([
        '-map [vout]',
        '-c:v libx264',
        '-preset fast',
        '-crf 20',
        '-pix_fmt yuv420p',
        `-r ${FPS}`,
        '-movflags +faststart',
        '-an',
      ])
      .output(outputPath)
      .on('end', resolve)
      .on('error', (err) => {
        console.warn('  [video] xfade failed, falling back to concat:', err.message)
        // Fallback: simple concat without crossfade
        fallbackConcat(clipPaths, outputPath).then(resolve).catch(reject)
      })
      .run()
  })
}

// Slide durations in order (must match buildSlideDefinitions order)
const SLIDE_DURATIONS = [3.5, 4, 4, 4, 4]

function fallbackConcat(clipPaths, outputPath) {
  const listPath = outputPath.replace('.mp4', '_list.txt')
  fs.writeFileSync(listPath, clipPaths.map(p => `file '${p}'`).join('\n'))
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(listPath)
      .inputOptions(['-f concat', '-safe 0'])
      .outputOptions([
        '-c:v libx264', '-preset fast', '-crf 22',
        '-pix_fmt yuv420p', '-movflags +faststart', '-an',
      ])
      .output(outputPath)
      .on('end', () => { fs.unlink(listPath, () => {}); resolve() })
      .on('error', (err) => { fs.unlink(listPath, () => {}); reject(err) })
      .run()
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function escSvg(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

module.exports = { renderVideo }
