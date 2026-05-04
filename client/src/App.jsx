import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Video, AlertCircle } from 'lucide-react'
import StatusBadge from './components/StatusBadge'
import ImageDropzone from './components/ImageDropzone'
import { FormField, Input, Textarea, Select } from './components/FormField'
import ProgressTracker from './components/ProgressTracker'
import VideoResult from './components/VideoResult'

const INITIAL_STEPS = { upload: 'idle', ai: 'idle', render: 'idle', done: 'idle' }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const [image, setImage]       = useState(null)
  const [form, setForm]         = useState({
    productName: '',
    description: '',
    tone: 'professional',
    ctaText: 'Shop Now',
  })
  const [loading, setLoading]   = useState(false)
  const [steps, setSteps]       = useState(INITIAL_STEPS)
  const [result, setResult]     = useState(null)
  const [error, setError]       = useState('')
  const [phase, setPhase]       = useState('form') // 'form' | 'progress' | 'result'

  const setStep = useCallback((id, state) => {
    setSteps((prev) => ({ ...prev, [id]: state }))
  }, [])

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!image) { setError('Please select a product image.'); return }
    if (!form.productName.trim()) { setError('Product name is required.'); return }
    if (form.description.trim().length < 10) { setError('Description must be at least 10 characters.'); return }

    setLoading(true)
    setSteps(INITIAL_STEPS)
    setPhase('progress')
    setResult(null)

    const fd = new FormData()
    fd.append('image', image)
    fd.append('productName', form.productName)
    fd.append('description', form.description)
    fd.append('tone', form.tone)
    fd.append('ctaText', form.ctaText)

    try {
      // Upload step
      setStep('upload', 'active')
      await sleep(300)

      const res = await fetch('/api/video/generate', { method: 'POST', body: fd })

      setStep('upload', 'done')

      // AI step (server is processing — simulate timing)
      setStep('ai', 'active')
      await sleep(1000)
      setStep('ai', 'done')

      // Render step
      setStep('render', 'active')

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Generation failed.')

      setStep('render', 'done')
      setStep('done', 'done')

      await sleep(500)
      setResult(data)
      setPhase('result')

    } catch (err) {
      // Mark the currently active step as error
      setSteps((prev) => {
        const updated = { ...prev }
        for (const k of Object.keys(updated)) {
          if (updated[k] === 'active') updated[k] = 'error'
        }
        return updated
      })
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setPhase('form')
    setResult(null)
    setError('')
    setSteps(INITIAL_STEPS)
    setImage(null)
    setForm({ productName: '', description: '', tone: 'professional', ctaText: 'Shop Now' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      {/* Background glow */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        background: `
          radial-gradient(ellipse 70% 50% at 15% 5%, rgba(124,106,247,0.13) 0%, transparent 60%),
          radial-gradient(ellipse 50% 40% at 85% 85%, rgba(167,139,250,0.07) 0%, transparent 60%)
        `,
      }} />

      <div style={{ position: 'relative', zIndex: 1, maxWidth: 820, margin: '0 auto', padding: '44px 20px 80px' }}>

        {/* ── Header ── */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: 'center', marginBottom: 44 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{
              width: 48, height: 48,
              borderRadius: 14,
              background: 'linear-gradient(135deg, var(--accent), var(--accent2))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(124,106,247,0.4)',
            }}>
              <Video size={24} color="white" />
            </div>
            <h1 style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.6rem)',
              fontWeight: 800,
              letterSpacing: '-1px',
              background: 'linear-gradient(135deg, #e4e4f0, var(--accent2))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              AI Video Pipeline
            </h1>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '1rem', maxWidth: 460, margin: '0 auto 20px' }}>
            Turn your product image and description into a polished marketing video — powered by GPT-4o + FFmpeg.
          </p>
          <StatusBadge />
        </motion.header>

        {/* ── Form ── */}
        <AnimatePresence>
          {(phase === 'form' || phase === 'progress') && (
            <motion.div
              key="form-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              style={cardStyle}
            >
              <SectionLabel icon={<Sparkles size={13} />} text="Product Details" />

              <form onSubmit={handleSubmit}>
                {/* Image */}
                <div style={{ marginBottom: 20 }}>
                  <ImageDropzone file={image} onChange={setImage} />
                </div>

                {/* Grid fields */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                  <FormField label="Product Name" required>
                    <Input
                      name="productName"
                      value={form.productName}
                      onChange={handleChange}
                      placeholder="e.g. AirPods Pro"
                      disabled={loading}
                    />
                  </FormField>

                  <FormField label="Call to Action">
                    <Input
                      name="ctaText"
                      value={form.ctaText}
                      onChange={handleChange}
                      placeholder="e.g. Shop Now"
                      disabled={loading}
                    />
                  </FormField>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <FormField label="Product Description" required>
                    <Textarea
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      placeholder="Describe your product — features, benefits, what makes it special…"
                      disabled={loading}
                    />
                  </FormField>
                </div>

                <div style={{ marginBottom: 24, maxWidth: 240 }}>
                  <FormField label="Tone">
                    <Select name="tone" value={form.tone} onChange={handleChange} disabled={loading}>
                      <option value="professional">Professional</option>
                      <option value="energetic">Energetic</option>
                      <option value="playful">Playful</option>
                      <option value="luxurious">Luxurious</option>
                      <option value="friendly">Friendly</option>
                    </Select>
                  </FormField>
                </div>

                {/* Error */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      style={{
                        display: 'flex', alignItems: 'flex-start', gap: 10,
                        background: 'rgba(239,68,68,0.08)',
                        border: '1px solid rgba(239,68,68,0.25)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '12px 14px',
                        marginBottom: 16,
                        color: '#fca5a5',
                        fontSize: '0.88rem',
                      }}
                    >
                      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit */}
                <motion.button
                  type="submit"
                  disabled={loading}
                  whileHover={!loading ? { y: -2, boxShadow: '0 8px 32px rgba(124,106,247,0.5)' } : {}}
                  whileTap={!loading ? { scale: 0.98 } : {}}
                  style={{
                    width: '100%',
                    padding: '14px',
                    background: loading
                      ? 'rgba(124,106,247,0.4)'
                      : 'linear-gradient(135deg, var(--accent), #9b87f5)',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    color: 'white',
                    fontSize: '1rem',
                    fontWeight: 700,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                    boxShadow: '0 4px 20px rgba(124,106,247,0.35)',
                    transition: 'background 0.2s',
                    letterSpacing: '0.02em',
                  }}
                >
                  {loading ? (
                    <>
                      <ButtonSpinner />
                      Generating…
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      Generate Video
                    </>
                  )}
                </motion.button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Progress ── */}
        <AnimatePresence>
          {phase === 'progress' && (
            <motion.div
              key="progress-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{ ...cardStyle, marginTop: 20 }}
            >
              <SectionLabel icon={<ButtonSpinner />} text="Generating Your Video" />
              <ProgressTracker stepStates={steps} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Result ── */}
        <AnimatePresence>
          {phase === 'result' && result && (
            <motion.div
              key="result-card"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              style={cardStyle}
            >
              <VideoResult data={result} onReset={handleReset} />
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  )
}

// ── Shared styles ──────────────────────────────────────────────────────────────

const cardStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius)',
  padding: '28px 28px',
  marginBottom: 20,
}

function SectionLabel({ icon, text }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 7,
      fontSize: '0.72rem', fontWeight: 700,
      letterSpacing: '0.12em', textTransform: 'uppercase',
      color: 'var(--accent2)', marginBottom: 22,
    }}>
      {icon} {text}
    </div>
  )
}

function ButtonSpinner() {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 0.7, ease: 'linear' }}
      style={{
        width: 16, height: 16,
        border: '2px solid rgba(255,255,255,0.25)',
        borderTopColor: 'white',
        borderRadius: '50%',
        display: 'inline-block',
      }}
    />
  )
}
