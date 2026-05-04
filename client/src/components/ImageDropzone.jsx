import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, ImageIcon } from 'lucide-react'

export default function ImageDropzone({ file, onChange }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const preview = file ? URL.createObjectURL(file) : null

  const handleFile = (f) => {
    if (f && f.type.startsWith('image/')) onChange(f)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  return (
    <div>
      <label style={labelStyle}>Product Image *</label>

      <AnimatePresence mode="wait">
        {!file ? (
          <motion.div
            key="dropzone"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => inputRef.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            style={{
              ...dropStyle,
              borderColor: dragging ? 'var(--accent)' : 'var(--border)',
              background: dragging ? 'rgba(124,106,247,0.06)' : 'var(--surface2)',
              cursor: 'pointer',
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files[0])}
            />
            <motion.div
              animate={{ y: dragging ? -4 : 0 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}
            >
              <div style={{
                width: 52, height: 52,
                borderRadius: '50%',
                background: 'rgba(124,106,247,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Upload size={22} color="var(--accent2)" />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 600, color: 'var(--text)', fontSize: '0.92rem' }}>
                  Click to upload or drag & drop
                </p>
                <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: 4 }}>
                  JPG, PNG, WebP — max 20 MB
                </p>
              </div>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            style={{ position: 'relative', borderRadius: 'var(--radius)', overflow: 'hidden' }}
          >
            <img
              src={preview}
              alt="Preview"
              style={{
                width: '100%',
                maxHeight: 240,
                objectFit: 'cover',
                display: 'block',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--border)',
              }}
            />
            {/* Overlay with filename */}
            <div style={{
              position: 'absolute', bottom: 0, left: 0, right: 0,
              background: 'linear-gradient(transparent, rgba(0,0,0,0.75))',
              padding: '20px 14px 10px',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <ImageIcon size={14} color="rgba(255,255,255,0.7)" />
              <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.7)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
            </div>
            {/* Remove button */}
            <button
              type="button"
              onClick={() => onChange(null)}
              style={{
                position: 'absolute', top: 10, right: 10,
                background: 'rgba(0,0,0,0.65)',
                border: 'none', borderRadius: '50%',
                width: 30, height: 30,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'white',
                backdropFilter: 'blur(4px)',
              }}
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const labelStyle = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'var(--muted)',
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  marginBottom: 8,
}

const dropStyle = {
  border: '2px dashed',
  borderRadius: 'var(--radius)',
  padding: '40px 20px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'border-color 0.2s, background 0.2s',
}
