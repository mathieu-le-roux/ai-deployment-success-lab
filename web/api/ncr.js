// Live NCR triage endpoint. Same 2-stage pipeline as pipeline/run.py (read sheet -> retrieve -> draft).
// The Mistral key lives only in the server env (MISTRAL_API_KEY). Inputs are restricted to the 40 synthetic cases.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const INDEX = JSON.parse(fs.readFileSync(path.join(here, '_index.json'), 'utf8'))
const { schema: NCR_SCHEMA, system: SYSTEM } = JSON.parse(fs.readFileSync(path.join(here, '_schema.json'), 'utf8'))
const ROUTING = fs.readFileSync(path.join(here, '_routing.md'), 'utf8')
const BASE = 'https://api.mistral.ai/v1'
const READ_MODEL = 'mistral-small-latest', DRAFT_MODEL = 'mistral-small-latest'
const PRICE = { in: 0.15, out: 0.6 } // USD / M tokens
const PER_IP_PER_HOUR = 6, DAILY_CAP = 150 // best effort, per warm instance; the Mistral key's own EUR 3/month limit is the hard cap
const hits = new Map(); let day = '', dayCount = 0; const memo = new Map()
const READ_SCHEMA = { type: 'object', additionalProperties: false, required: ['indication', 'measure', 'suspected_defect'],
  properties: { indication: { type: 'string' }, measure: { type: 'string' }, suspected_defect: { type: 'string' } } }
const cos = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i] } return s / (Math.sqrt(x * y) || 1) }
async function mistral(p, body) {
  const r = await fetch(`${BASE}/${p}`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(50000) })
  if (!r.ok) throw new Error(`upstream ${r.status}`)
  return r.json()
}
const chat = (model, messages, schema, name) => mistral('chat/completions', { model, messages, temperature: 0, response_format: { type: 'json_schema', json_schema: { name, schema, strict: true } } })
const cost = u => ((u?.prompt_tokens || 0) * PRICE.in + (u?.completion_tokens || 0) * PRICE.out) / 1e6
async function dataUrl(origin, rel, mime) {
  const r = await fetch(`${origin}/data/${rel}`); if (!r.ok) throw new Error('asset')
  return `data:${mime};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (process.env.LIVE_ENABLED === '0' || !process.env.MISTRAL_API_KEY) return res.status(503).json({ error: 'live_disabled', note: 'Live mode is switched off; cached runs are shown instead.' })
  const id = String((req.body || {}).id || '')
  if (!/^case(0[1-9]|[1-3][0-9]|40)$/.test(id)) return res.status(400).json({ error: 'unknown case' })
  if (memo.has(id)) return res.status(200).json({ ...memo.get(id), memo: true })
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim(), now = Date.now()
  const h = (hits.get(ip) || []).filter(t => now - t < 3600e3)
  if (h.length >= PER_IP_PER_HOUR) return res.status(429).json({ error: 'rate_limited', note: `${PER_IP_PER_HOUR} live runs per hour per visitor.` })
  const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; dayCount = 0 }
  if (dayCount >= DAILY_CAP) return res.status(429).json({ error: 'daily_cap', note: 'Daily live budget reached.' })
  hits.set(ip, [...h, now]); dayCount++
  try {
    const t0 = Date.now(); const host = req.headers['x-forwarded-host'] || req.headers.host; const origin = process.env.ASSET_ORIGIN || `https://${host}`
    const [sheet, img] = await Promise.all([dataUrl(origin, `sheets/${id}.png`, 'image/png'), dataUrl(origin, `img/${id}.jpg`, 'image/jpeg')])
    const a = await chat(READ_MODEL, [{ role: 'system', content: "Read the inspection sheet and the photo. Return the indication as written, the measurement as written (or 'none'), and the suspected defect family. No severity judgement." },
      { role: 'user', content: [{ type: 'text', text: 'Read this sheet and photo.' }, { type: 'image_url', image_url: sheet }, { type: 'image_url', image_url: img }] }], READ_SCHEMA, 'read')
    const rd = JSON.parse(a.choices[0].message.content)
    const query = `${rd.suspected_defect}: ${rd.indication}. Measure: ${rd.measure}. Severity thresholds and routing rule.`
    const e = await mistral('embeddings', { model: 'mistral-embed', input: [query] })
    const ctx = INDEX.map(c => ({ c, s: cos(e.data[0].embedding, c.vec) })).sort((x, y) => y.s - x.s).slice(0, 3).map(x => x.c)
    const ctxTxt = ctx.map(c => `[${c.doc}] ${c.text}`).join('\n\n') + '\n\n[ROUTING] ' + ROUTING
    const b = await chat(DRAFT_MODEL, [{ role: 'system', content: SYSTEM }, { role: 'user', content: [{ type: 'text', text: 'Procedure extracts:\n' + ctxTxt + '\n\nInspection sheet (scan) and photo follow. Fill the NCR JSON.' }, { type: 'image_url', image_url: sheet }, { type: 'image_url', image_url: img }] }], NCR_SCHEMA, 'ncr')
    const out = { id, model: DRAFT_MODEL, pred: JSON.parse(b.choices[0].message.content), read: rd, retrieved: [...new Set(ctx.map(c => c.doc))],
      latency_s: +((Date.now() - t0) / 1000).toFixed(2), cost_usd: +(cost(a.usage) + cost(b.usage)).toFixed(5), live: true }
    memo.set(id, out); return res.status(200).json(out)
  } catch (err) { return res.status(502).json({ error: 'upstream_failed', note: 'Live call failed; cached run still available.' }) }
}
