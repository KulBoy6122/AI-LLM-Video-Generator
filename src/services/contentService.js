const { OPENAI_API_KEY, GROQ_API_KEY, GEMINI_API_KEY } = require('../config')

function buildPrompt({ productName, description, tone, ctaText }) {
  return {
    system: `You are a marketing copywriter for short-form video ads. Respond with valid JSON only — no markdown, no explanation.`,
    user: `Product: ${productName}\nDescription: ${description}\nTone: ${tone}\nCTA: ${ctaText}

Return this JSON:
{
  "headline": "<max 8 words>",
  "scenes": [
    { "caption": "<benefit 1, max 12 words>", "duration": 4 },
    { "caption": "<benefit 2, max 12 words>", "duration": 4 },
    { "caption": "<benefit 3, max 12 words>", "duration": 4 }
  ],
  "ctaText": "<max 6 words>",
  "tagline": "<max 10 words>"
}`,
  }
}

function parseAndValidate(raw) {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  let parsed
  try { parsed = JSON.parse(cleaned) }
  catch { throw new Error(`AI returned invalid JSON: ${raw.slice(0, 200)}`) }
  for (const f of ['headline', 'scenes', 'ctaText', 'tagline'])
    if (!parsed[f]) throw new Error(`Missing field: ${f}`)
  if (!Array.isArray(parsed.scenes) || !parsed.scenes.length)
    throw new Error('scenes must be a non-empty array')
  return parsed
}

async function callGroq(p) {
  if (!GROQ_API_KEY || GROQ_API_KEY.startsWith('gsk_your')) throw new Error('GROQ_API_KEY not configured')
  const groq = new (require('groq-sdk'))({ apiKey: GROQ_API_KEY })
  const { system, user } = buildPrompt(p)
  const res = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    temperature: 0.8, response_format: { type: 'json_object' },
  })
  return parseAndValidate(res.choices[0].message.content)
}

async function callGemini(p) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.startsWith('your-gemini')) throw new Error('GEMINI_API_KEY not configured')
  const { GoogleGenerativeAI } = require('@google/generative-ai')
  const model = new GoogleGenerativeAI(GEMINI_API_KEY).getGenerativeModel({ model: 'gemini-1.5-flash' })
  const { system, user } = buildPrompt(p)
  const result = await model.generateContent(`${system}\n\n${user}`)
  return parseAndValidate(result.response.text())
}

async function callOpenAI(p) {
  if (!OPENAI_API_KEY || OPENAI_API_KEY.startsWith('sk-your')) throw new Error('OPENAI_API_KEY not configured')
  const openai = new (require('openai'))({ apiKey: OPENAI_API_KEY })
  const { system, user } = buildPrompt(p)
  const res = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    temperature: 0.8, response_format: { type: 'json_object' },
  })
  return parseAndValidate(res.choices[0].message.content)
}

const PROVIDERS = {
  groq:   { name: 'Groq',   fn: callGroq },
  gemini: { name: 'Gemini', fn: callGemini },
  openai: { name: 'OpenAI', fn: callOpenAI },
}

async function generateContent(data) {
  const primary = (process.env.AI_PROVIDER || 'groq').toLowerCase()
  const order = [primary, ...Object.keys(PROVIDERS).filter(k => k !== primary)].map(k => PROVIDERS[k]).filter(Boolean)
  const errors = []
  for (const p of order) {
    try {
      console.log(`  [AI] Trying ${p.name}…`)
      const result = await p.fn(data)
      console.log(`  [AI] ✅ ${p.name}`)
      return result
    } catch (err) {
      console.warn(`  [AI] ⚠️  ${p.name}: ${err.message}`)
      errors.push(`${p.name}: ${err.message}`)
    }
  }
  throw new Error(`All AI providers failed.\n${errors.join('\n')}`)
}

module.exports = { generateContent }
