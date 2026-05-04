import { motion } from 'framer-motion'
import { Upload, Sparkles, Film, CheckCircle } from 'lucide-react'

const STEPS = [
  {
    id: 'upload',
    icon: Upload,
    label: 'Uploading Assets',
    sub: 'Sending image and product details to the server',
  },
  {
    id: 'ai',
    icon: Sparkles,
    label: 'AI Content Generation',
    sub: 'GPT-4o writing headlines, captions & CTA',
  },
  {
    id: 'render',
    icon: Film,
    label: 'Video Rendering',
    sub: 'FFmpeg compositing text overlays and encoding MP4',
  },
  {
    id: 'done',
    icon: CheckCircle,
    label: 'Complete',
    sub: 'Your video is ready to preview and download',
  },
]

// stepStates: { upload: 'idle'|'active'|'done'|'error', ... }
export default function ProgressTracker({ stepStates }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {STEPS.map((step, i) => {
        const state = stepStates[step.id] || 'idle'
        const Icon = step.icon

        const colors = {
          idle:   { border: 'var(--border)',   bg: 'var(--surface2)', badge: 'var(--muted)',   badgeBg: 'var(--surface3)' },
          active: { border: 'var(--accent)',   bg: 'rgba(124,106,247,0.06)', badge: 'var(--accent2)', badgeBg: 'rgba(124,106,247,0.15)' },
          done:   { border: 'var(--success)',  bg: 'rgba(16,185,129,0.04)', badge: 'var(--success)', badgeBg: 'rgba(16,185,129,0.12)' },
          error:  { border: 'var(--error)',    bg: 'rgba(239,68,68,0.04)',  badge: 'var(--error)',   badgeBg: 'rgba(239,68,68,0.12)' },
        }
        const c = colors[state]

        return (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.07 }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '14px 16px',
              background: c.bg,
              border: `1px solid ${c.border}`,
              borderRadius: 'var(--radius-sm)',
              transition: 'border-color 0.3s, background 0.3s',
            }}
          >
            {/* Icon */}
            <div style={{
              width: 36, height: 36,
              borderRadius: '50%',
              background: c.badgeBg,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              {state === 'active' ? (
                <Spinner />
              ) : (
                <Icon size={16} color={c.badge} />
              )}
            </div>

            {/* Text */}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)' }}>
                {step.label}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                {step.sub}
              </div>
            </div>

            {/* Badge */}
            <span style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: 20,
              background: c.badgeBg,
              color: c.badge,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              flexShrink: 0,
            }}>
              {state === 'active' ? 'Running' : state === 'done' ? 'Done' : state === 'error' ? 'Failed' : 'Waiting'}
            </span>
          </motion.div>
        )
      })}
    </div>
  )
}

function Spinner() {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.7, ease: 'linear' }}
      style={{
        width: 16, height: 16,
        border: '2px solid rgba(124,106,247,0.25)',
        borderTopColor: 'var(--accent2)',
        borderRadius: '50%',
      }}
    />
  )
}
