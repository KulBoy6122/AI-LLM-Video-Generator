import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Download, RefreshCw, Clapperboard, Zap, Quote, MessageSquare } from 'lucide-react'

export default function VideoResult({ data, onReset }) {
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.load()
      videoRef.current.play().catch(() => {})
    }
  }, [data.videoUrl])

  const { content, videoUrl, jobId } = data

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Success banner */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: 'rgba(16,185,129,0.08)',
        border: '1px solid rgba(16,185,129,0.25)',
        borderRadius: 'var(--radius-sm)',
        padding: '12px 16px',
        marginBottom: 20,
      }}>
        <span style={{ fontSize: '1.2rem' }}>🎉</span>
        <div>
          <div style={{ fontWeight: 700, color: '#34d399', fontSize: '0.9rem' }}>Video generated successfully!</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: 2 }}>Job ID: {jobId}</div>
        </div>
      </div>

      {/* Video player */}
      <div style={{
        borderRadius: 'var(--radius)',
        overflow: 'hidden',
        border: '1px solid var(--border)',
        background: '#000',
        marginBottom: 16,
        boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      }}>
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          playsInline
          style={{ width: '100%', display: 'block', maxHeight: 420 }}
        />
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 28 }}>
        <a
          href={videoUrl}
          download={`video-${jobId}.mp4`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            padding: '10px 20px',
            background: 'var(--success)',
            color: 'white',
            borderRadius: 'var(--radius-sm)',
            fontWeight: 700, fontSize: '0.88rem',
            textDecoration: 'none',
            transition: 'opacity 0.2s',
          }}
          onMouseOver={e => e.currentTarget.style.opacity = '0.85'}
          onMouseOut={e => e.currentTarget.style.opacity = '1'}
        >
          <Download size={15} /> Download MP4
        </a>
        <button
          onClick={onReset}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            padding: '10px 20px',
            background: 'transparent',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            borderRadius: 'var(--radius-sm)',
            fontWeight: 600, fontSize: '0.88rem',
            cursor: 'pointer',
            transition: 'border-color 0.2s',
          }}
          onMouseOver={e => e.currentTarget.style.borderColor = 'var(--accent)'}
          onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
        >
          <RefreshCw size={14} /> Generate Another
        </button>
      </div>

      {/* AI Content */}
      <SectionTitle icon={<Clapperboard size={14} />} label="AI-Generated Content" />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <ContentChip icon={<Zap size={12} />} label="Headline" value={content.headline} accent />
        <ContentChip icon={<MessageSquare size={12} />} label="Call to Action" value={content.ctaText} />
        <div style={{ gridColumn: '1 / -1' }}>
          <ContentChip icon={<Quote size={12} />} label="Tagline" value={content.tagline} />
        </div>
      </div>

      <SectionTitle icon={<Film />} label="Scene Captions" style={{ marginTop: 20 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {content.scenes.map((scene, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08 }}
            style={{
              display: 'flex', alignItems: 'flex-start', gap: 12,
              background: 'var(--surface2)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
            }}
          >
            <span style={{
              background: 'rgba(124,106,247,0.18)',
              color: 'var(--accent2)',
              fontSize: '0.7rem', fontWeight: 700,
              borderRadius: 4, padding: '2px 8px',
              flexShrink: 0, marginTop: 1,
            }}>
              Scene {i + 1}
            </span>
            <span style={{ fontSize: '0.88rem', color: 'var(--text)' }}>{scene.caption}</span>
            <span style={{
              marginLeft: 'auto', flexShrink: 0,
              fontSize: '0.72rem', color: 'var(--muted)',
              background: 'var(--surface3)',
              padding: '2px 8px', borderRadius: 4,
            }}>
              {scene.duration}s
            </span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}

function Film({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/>
      <line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/>
      <line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/>
      <line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/>
      <line x1="17" y1="7" x2="22" y2="7"/>
    </svg>
  )
}

function SectionTitle({ icon, label }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 7,
      fontSize: '0.72rem', fontWeight: 700,
      letterSpacing: '0.1em', textTransform: 'uppercase',
      color: 'var(--accent2)', marginBottom: 10,
    }}>
      {icon} {label}
    </div>
  )
}

function ContentChip({ icon, label, value, accent }) {
  return (
    <div style={{
      background: 'var(--surface2)',
      border: `1px solid ${accent ? 'rgba(124,106,247,0.3)' : 'var(--border)'}`,
      borderRadius: 'var(--radius-sm)',
      padding: '12px 14px',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 5,
        fontSize: '0.68rem', fontWeight: 700,
        letterSpacing: '0.08em', textTransform: 'uppercase',
        color: accent ? 'var(--accent2)' : 'var(--muted)',
        marginBottom: 5,
      }}>
        {icon} {label}
      </div>
      <div style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: accent ? 600 : 400 }}>
        {value}
      </div>
    </div>
  )
}
