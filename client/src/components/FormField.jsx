export function FormField({ label, required, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{
        fontSize: '0.78rem',
        fontWeight: 600,
        color: 'var(--muted)',
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
      }}>
        {label} {required && <span style={{ color: 'var(--accent2)' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

const inputBase = {
  background: 'var(--surface2)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  color: 'var(--text)',
  fontSize: '0.95rem',
  padding: '11px 14px',
  outline: 'none',
  width: '100%',
  fontFamily: 'inherit',
  transition: 'border-color 0.2s, box-shadow 0.2s',
}

export function Input({ ...props }) {
  return (
    <input
      {...props}
      style={inputBase}
      onFocus={e => {
        e.target.style.borderColor = 'var(--accent)'
        e.target.style.boxShadow = '0 0 0 3px rgba(124,106,247,0.15)'
      }}
      onBlur={e => {
        e.target.style.borderColor = 'var(--border)'
        e.target.style.boxShadow = 'none'
      }}
    />
  )
}

export function Textarea({ ...props }) {
  return (
    <textarea
      {...props}
      style={{ ...inputBase, resize: 'vertical', minHeight: 90 }}
      onFocus={e => {
        e.target.style.borderColor = 'var(--accent)'
        e.target.style.boxShadow = '0 0 0 3px rgba(124,106,247,0.15)'
      }}
      onBlur={e => {
        e.target.style.borderColor = 'var(--border)'
        e.target.style.boxShadow = 'none'
      }}
    />
  )
}

export function Select({ children, ...props }) {
  return (
    <select
      {...props}
      style={{ ...inputBase, cursor: 'pointer' }}
      onFocus={e => {
        e.target.style.borderColor = 'var(--accent)'
        e.target.style.boxShadow = '0 0 0 3px rgba(124,106,247,0.15)'
      }}
      onBlur={e => {
        e.target.style.borderColor = 'var(--border)'
        e.target.style.boxShadow = 'none'
      }}
    >
      {children}
    </select>
  )
}
