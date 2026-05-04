import { motion } from 'framer-motion'
import { useHealthCheck } from '../hooks/useHealthCheck'

const config = {
  checking: { color: '#64648a', label: 'Checking server…' },
  online:   { color: '#10b981', label: 'Server online' },
  offline:  { color: '#ef4444', label: 'Server offline — run npm start in backend' },
}

export default function StatusBadge() {
  const status = useHealthCheck()
  const { color, label } = config[status]

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 20,
        padding: '6px 14px',
        fontSize: '0.78rem',
        color: 'var(--muted)',
      }}
    >
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {status === 'online' && (
          <motion.span
            animate={{ scale: [1, 1.8, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ repeat: Infinity, duration: 2 }}
            style={{
              position: 'absolute',
              width: 8, height: 8,
              borderRadius: '50%',
              background: color,
            }}
          />
        )}
        <span style={{
          width: 8, height: 8,
          borderRadius: '50%',
          background: color,
          display: 'block',
          boxShadow: status === 'online' ? `0 0 6px ${color}` : 'none',
        }} />
      </span>
      {label}
    </motion.div>
  )
}
