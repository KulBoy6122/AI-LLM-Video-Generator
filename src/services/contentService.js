const OpenAI = require('openai');
const { OPENAI_API_KEY, OPENAI_MODEL } = require('../config');

const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

/**
 * Calls OpenAI to generate structured marketing content for the video.
 *
 * Returns an object with:
 *   - headline    : short punchy headline (≤8 words)
 *   - scenes      : array of 3 scene objects { caption, duration }
 *   - ctaText     : call-to-action text
 *   - tagline     : closing brand tagline (≤10 words)
 */
async function generateContent({ productName, description, tone, ctaText }) {
  const systemPrompt = `You are a professional marketing copywriter specializing in short-form video ads.
Your job is to produce structured JSON content for a 15-second product marketing video.
Always respond with valid JSON only — no markdown, no explanation.`;

  const userPrompt = `Create marketing video content for the following product.

Product Name: ${productName}
Description: ${description}
Tone: ${tone}
Call-to-Action: ${ctaText}

Return a JSON object with exactly this structure:
{
  "headline": "<punchy headline, max 8 words>",
  "scenes": [
    { "caption": "<scene 1 caption, max 12 words>", "duration": 4 },
    { "caption": "<scene 2 caption, max 12 words>", "duration": 4 },
    { "caption": "<scene 3 caption, max 12 words>", "duration": 4 }
  ],
  "ctaText": "<call to action, max 6 words>",
  "tagline": "<closing tagline, max 10 words>"
}

Rules:
- Keep all text concise and impactful
- Match the tone: ${tone}
- The headline should grab attention immediately
- Each scene caption should highlight a different product benefit
- The tagline should be memorable and brand-forward`;

  const response = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.8,
    response_format: { type: 'json_object' },
  });

  const raw = response.choices[0].message.content;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`OpenAI returned invalid JSON: ${raw}`);
  }

  // Validate required fields
  const required = ['headline', 'scenes', 'ctaText', 'tagline'];
  for (const field of required) {
    if (!parsed[field]) throw new Error(`Missing field in AI response: ${field}`);
  }

  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error('AI response must include at least one scene.');
  }

  return parsed;
}

module.exports = { generateContent };
