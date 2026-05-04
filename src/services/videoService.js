const ffmpeg    = require('fluent-ffmpeg')
const ffmpegBin = require('@ffmpeg-installer/ffmpeg')
const path      = require('path')
const fs        = require('fs')
const sharp     = require('sharp')
const { VIDEO, OUTPUT_DIR } = require('../config')

ffmpeg.setFfmpegPath(ffmpegBin.path)

const TEMP_DIR = path.join(OUTPUT_DIR, '.tmp')
const W = VIDEO.WIDTH
const H = VIDEO.HEIGHT
const FPS = VIDEO.FPS
const SLIDE_DURATIONS = [3.5, 4, 4, 4, 4]

function buildSlideDefinitions(content) {
  return [
    {
      name: 'intro', duration: 3.5, motion: 'zoom-in', grade: 'vignette',
      overlay: 0.45, textPosition: 'center',
      lines: [{ text: content.headline, size: 62, weight: 'bold', color: '#ffffff' }],
    },
    {
      name: 'scene_0', duration: 4, motion: 'pan-left', grade: 'warm',
      overlay: 0.30, textPosition: 'bottom-left',
      lines: [{ text: content.scenes[0]?.caption || '', size: 38, weight: '700', color: '#fff8e7' }],
    },
    {
      name: 'scene_1', duration: 4, motion: 'zoom-out', grade: 'cool',
      overlay: 0.30, textPosition: 'bottom-right',
      lines: [{ text: content.scenes[1]?.caption || '', size: 38, weight: '700', color: '#e8f4ff' }],
    },
    {
      name: 'scene_2', duration: 4, motion: 'pan-right', grade: 'neutral',
      overlay: 0.30, textPosition: 'bottom-left',
      lines: [{ text: content.scenes[2]?.caption || '', size: 38, weight: '700', color: '#ffffff' }],
    },
    {
      name: 'outro', duration: 4, motion: 'zoom-in-slow', grade: 'dark',
      overlay: 0.70, textPosition: 'center',
      lines: [
        { text: content.ctaText, size: 64, weight: 'bold', color: '#FFD700' },
        { text: content.tagline, size: 30, weight: '500',  color: '#e2e2f0' },
      ],
    },
  ]
}

async function renderVideo({ jobId, imagePath, content, outputPath }) {
  const tmpDir = path.join(TEMP_DIR, jobId)
  fs.mkdirSync(tmpDir, { recursive: true })
  try {
    const srcImage = path.join(tmpDir, 'src.png')
    await sharp(imagePath)
      .resize(Math.round(W * 1.25), Math.round(H * 1.25), { fit: 'cover', position: 'centre' })
      .png().toFile(srcImage)

    const clips = []
    for (const slide of buildSlideDefinitions(content)) {
      console.log(`  [video] Rendering slide: ${slide.name}`)
      const framePath = path.join(tmpDir, `${slide.name}_frame.png`)
      const clipPath  = path.join(tmpDir, `${slide.name}.mp4`)
      await compositeFrame({ srcImage, outPath: framePath, slide })
      await encodeAnimatedClip({ framePath, clipPath, slide })
      clips.push(clipPath)
    }

    console.log(`  [video] Crossfading ${clips.length} clips…`)
    await crossfadeConcat(clips, outputPath)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function compositeFrame({ srcImage, outPath, slide }) {
  const { lines, textPosition, overlay, grade } = slide
  const gradeColor = { warm: 'rgba(255,180,60,0.18)', cool: 'rgba(60,120,255,0.18)' }[grade] || 'rgba(0,0,0,0)'
  const lineH = (s) => Math.round(s * 1.4)
  const gap = 14, padX = 48, padY = 28
  const totalH = lines.reduce((a, l) => a + lineH(l.size), 0) + (lines.length - 1) * gap
  const bandH  = totalH + padY * 2

  let bandX = 0, bandW = W, textAnchor = 'middle', textX = '50%'
  if (textPosition === 'bottom-left')  { bandW = Math.round(W * 0.65); textAnchor = 'start'; textX = `${padX}` }
  if (textPosition === 'bottom-right') { bandX = W - Math.round(W * 0.65); bandW = Math.round(W * 0.65); textAnchor = 'end'; textX = `${bandW - padX}` }
  const bandY = textPosition === 'center' ? Math.round((H - bandH) / 2) : H - bandH - 28

  const textEls = lines.map((l, i) => {
    const prevH = lines.slice(0, i).reduce((a, x) => a + lineH(x.size) + gap, 0)
    return `<text x="${textX}" y="${padY + prevH + l.size * 0.85}" text-anchor="${textAnchor}"
      font-family="Arial Black, Arial, Helvetica, sans-serif" font-size="${l.size}"
      font-weight="${l.weight}" fill="${l.color}" filter="url(#ds)">${escSvg(l.text)}</text>`
  }).join('\n')

  const vigGrad = grade === 'vignette' ? `<radialGradient id="vig" cx="50%" cy="50%" r="70%">
    <stop offset="0%" stop-color="transparent"/><stop offset="100%" stop-color="rgba(0,0,0,0.65)"/>
    </radialGradient>` : ''
  const vigRect = grade === 'vignette' ? `<rect width="${W}" height="${H}" fill="url(#vig)"/>` : ''

  const gradeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>${vigGrad}</defs>
    <rect width="${W}" height="${H}" fill="${gradeColor}"/>${vigRect}</svg>`

  const textSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bandW}" height="${bandH}">
    <defs><filter id="ds" x="-8%" y="-8%" width="116%" height="116%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="rgba(0,0,0,0.9)"/>
    </filter></defs>
    <rect width="${bandW}" height="${bandH}" fill="rgba(0,0,0,${overlay})"/>
    ${textEls}</svg>`

  await sharp(srcImage)
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .composite([
      { input: Buffer.from(gradeSvg), top: 0,     left: 0 },
      { input: Buffer.from(textSvg),  top: bandY, left: bandX },
    ])
    .png().toFile(outPath)
}

function encodeAnimatedClip({ framePath, clipPath, slide }) {
  const { duration, motion } = slide
  const f = Math.round(duration * FPS)
  const zp = {
    'zoom-in':      `zoompan=z='min(zoom+0.0004,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${f}:s=${W}x${H}:fps=${FPS}`,
    'zoom-out':     `zoompan=z='if(eq(on\\,1)\\,1.12\\,max(zoom-0.0004\\,1.0))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${f}:s=${W}x${H}:fps=${FPS}`,
    'zoom-in-slow': `zoompan=z='min(zoom+0.00025,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${f}:s=${W}x${H}:fps=${FPS}`,
    'pan-left':     `zoompan=z='1.08':x='(iw-iw/zoom)*on/${f}':y='ih/2-(ih/zoom/2)':d=${f}:s=${W}x${H}:fps=${FPS}`,
    'pan-right':    `zoompan=z='1.08':x='(iw-iw/zoom)*(1-on/${f})':y='ih/2-(ih/zoom/2)':d=${f}:s=${W}x${H}:fps=${FPS}`,
  }
  const vf = `${zp[motion] || zp['zoom-in']},fade=t=in:st=0:d=0.4,fade=t=out:st=${duration - 0.4}:d=0.4`

  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(framePath).inputOptions(['-loop 1', `-t ${duration + 0.1}`])
      .videoFilters(vf)
      .outputOptions(['-c:v libx264', '-preset fast', '-crf 20', '-pix_fmt yuv420p', `-r ${FPS}`, `-t ${duration}`, '-an'])
      .output(clipPath).on('end', resolve).on('error', reject).run()
  })
}

function crossfadeConcat(clipPaths, outputPath) {
  const XFADE = 0.5
  if (clipPaths.length === 1) {
    return new Promise((resolve, reject) =>
      ffmpeg().input(clipPaths[0]).outputOptions(['-c copy', '-movflags +faststart'])
        .output(outputPath).on('end', resolve).on('error', reject).run()
    )
  }
  return new Promise((resolve, reject) => {
    const cmd = ffmpeg()
    clipPaths.forEach(p => cmd.input(p))
    let prevLabel = '[0:v]', offset = 0, parts = []
    for (let i = 1; i < clipPaths.length; i++) {
      offset += (SLIDE_DURATIONS[i - 1] || 4) - XFADE
      const out = i === clipPaths.length - 1 ? '[vout]' : `[v${i}]`
      parts.push(`${prevLabel}[${i}:v]xfade=transition=fade:duration=${XFADE}:offset=${offset.toFixed(3)}${out}`)
      prevLabel = `[v${i}]`
    }
    cmd.complexFilter(parts)
      .outputOptions(['-map [vout]', '-c:v libx264', '-preset fast', '-crf 20', '-pix_fmt yuv420p', `-r ${FPS}`, '-movflags +faststart', '-an'])
      .output(outputPath)
      .on('end', resolve)
      .on('error', () => fallbackConcat(clipPaths, outputPath).then(resolve).catch(reject))
      .run()
  })
}

function fallbackConcat(clipPaths, outputPath) {
  const listPath = outputPath.replace('.mp4', '_list.txt')
  fs.writeFileSync(listPath, clipPaths.map(p => `file '${p}'`).join('\n'))
  return new Promise((resolve, reject) =>
    ffmpeg().input(listPath).inputOptions(['-f concat', '-safe 0'])
      .outputOptions(['-c:v libx264', '-preset fast', '-crf 22', '-pix_fmt yuv420p', '-movflags +faststart', '-an'])
      .output(outputPath)
      .on('end', () => { fs.unlink(listPath, () => {}); resolve() })
      .on('error', (err) => { fs.unlink(listPath, () => {}); reject(err) })
      .run()
  )
}

function escSvg(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
}

module.exports = { renderVideo }
