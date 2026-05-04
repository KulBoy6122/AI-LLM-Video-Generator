/**
 * contentService.js
 *
 * Tries AI providers in order: groq → gemini → openai
 * Set AI_PROVIDER=groq|gemini|openai in .env to choose the primary.
 * Falls back automatically if the primary fails with a quota/auth error.
 */

const { OPENAI_API_KEY, GROQ_API_KEY, GEMINI_API_KEY } = require('../config');

// ── Prompt builders ────────────────────────────────────────────────────────────

function buildPrompt({ productName, description, tone, ctaText }) {
  return {
    system: `You are a professional marketing copywriter specializing in short-form video ads.
Produce structured JSON content for a 15-second product marketing video.
Respond with valid JSON only — no markdown, no explanation, no code fences.`,

    user: `Create marketing video content for this product.

Product Name: ${productName}
Description: ${description}
Tone: ${tone}
Call-to-Action: ${ctaText}

Return exactly this JSON structure:
{
  "headline": "<punchy headline, max 8 words>",
  "scenes": [
    { "caption": "<scene 1 benefit, max 12 words>", "duration": 4 },
    { "caption": "<scene 2 benefit, max 12 words>", "duration": 4 },
    { "caption": "<scene 3 benefit, max 12 words>", "duration": 4 }
  ],
  "ctaText": "<call to action, max 6 words>",
  "tagline": "<closing tagline, max 10 words>"
}

Rules: keep text concise, match tone: ${tone}, highlight different benefits per scene.`,
  }
}

function parseAndValidate(raw) {
  // Strip markdown code fences if any model wraps in them
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  let parsed
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    throw new Error(`AI returned invalid JSON: ${raw.slice(0, 200)}`)
  }
  for (const field of ['headline', 'scenes', 'ctaText', 'tagline']) {
    if (!parsed[field]) throw new Error(`Missing field in AI response: ${field}`)
  }
  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error('AI response must include at least one scene.')
  }
  return parsed
}

// ── Provider implementations ───────────────────────────────────────────────────

async function callGroq(promptData) {
  if (!GROQ_API_KEY || GROQ_API_KEY.startsWith('gsk_your')) {
    throw new Error('GROQ_API_KEY not configured.')
  }
  const Groq = require('groq-sdk')
  const groq = new Groq({ apiKey: GROQ_API_KEY })
  const { system, user } = buildPrompt(promptData)

  const res = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: system },
      { role: 'user',   content: user },
    ],
    temperature: 0.8,
    response_format: { type: 'json_object' },
  })
  return parseAndValidate(res.choices[0].message.content)
}

async function callGemini(promptData) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.startsWith('your-gemini')) {
    throw new Error('GEMINI_API_KEY not configured.')
  }
  const { GoogleGenerativeAI } = require('@google/generative-ai')
  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY)
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
  const { system, user } = buildPrompt(promptData)

  const result = await model.generateContent(`${system}\n\n${user}`)
  return parseAndValidate(result.response.text())
}

async function callOpenAI(promptData) {
  if (!OPENAI_API_KEY || OPENAI_API_KEY.startsWith('sk-your')) {
    throw new Error('OPENAI_API_KEY not configured.')
  }
  const OpenAI = require('openai')
  const openai = new OpenAI({ apiKey: OPENAI_API_KEY })
  const { system, user } = buildPrompt(promptData)

  const res = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: system },
      { role: 'user',   content: user },
    ],
    temperature: 0.8,
    response_format: { type: 'json_object' },
  })
  return parseAndValidate(res.choices[0].message.content)
}

// ── Fallback chain ─────────────────────────────────────────────────────────────

const PROVIDERS = {
  groq:   { name: 'Groq (llama-3.3-70b)',    fn: callGroq },
  gemini: { name: 'Gemini (1.5-flash)',       fn: callGemini },
  openai: { name: 'OpenAI (gpt-4o)',          fn: callOpenAI },
}

function getOrderedProviders() {
  const primary = (process.env.AI_PROVIDER || 'groq').toLowerCase()
  const order = [primary, ...Object.keys(PROVIDERS).filter(k => k !== primary)]
  return order.map(k => PROVIDERS[k]).filter(Boolean)
}

async function generateContent(promptData) {
  const providers = getOrderedProviders()
  const errors = []

  for (const provider of providers) {
    try {
      console.log(`  [AI] Trying ${provider.name}…`)
      const result = await provider.fn(promptData)
      console.log(`  [AI] ✅ Success with ${provider.name}`)
      return result
    } catch (err) {
      const msg = err.message || String(err)
      console.warn(`  [AI] ⚠️  ${provider.name} failed: ${msg}`)
      errors.push(`${provider.name}: ${msg}`)
    }
  }

  throw new Error(
    `All AI providers failed.\n${errors.join('\n')}\n\nFix: add a valid API key to .env`
  )
}

module.exports = { generateContent }
