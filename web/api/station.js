// Line-station endpoint: simulated camera feed (case images from the reference set, by id) or an uploaded frame,
// analysed by the real model. Own limits (a station sends bursts). Nothing stored. Same guardrails as /api/inspect.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, parseDataUrl } from './inspect.js'
const here = path.dirname(fileURLToPath(import.meta.url))
const PER_IP_PER_HOUR = 150, DAILY_CAP = 400
const hits = new Map(); let day = '', dayCount = 0
const CTX = 'Context: station S6 (final visual check) of fictional line L3, structural panel of a launcher box (welded frame, riveted stiffeners, sealed edge joint, protective coating). One camera view of the panel.'
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  if (process.env.LIVE_ENABLED === '0' || !process.env.MISTRAL_API_KEY) return res.status(503).json({ error: 'live_disabled', note: 'Live mode is switched off.' })
  let img
  try {
    const b = req.body || {}
    if (b.case_id) {
      if (!/^case(0[1-9]|[1-3]\d|40)$/.test(String(b.case_id))) throw new Error('id')
      const f = [path.join(process.cwd(), 'public/data/img', b.case_id + '.jpg'), path.join(here, '../public/data/img', b.case_id + '.jpg')].find(x => fs.existsSync(x)); if (!f) throw new Error('nofile')
      img = fs.readFileSync(f)
    } else img = parseDataUrl(b.image, 1_600_000)
  } catch (e) { return res.status(400).json({ error: 'invalid_input', note: 'Unknown frame or invalid JPEG.' }) }
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim(), now = Date.now()
  const h = (hits.get(ip) || []).filter(t => now - t < 3600e3)
  if (h.length >= PER_IP_PER_HOUR) return res.status(429).json({ error: 'rate_limited', note: `${PER_IP_PER_HOUR} station frames per hour per visitor.` })
  const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; dayCount = 0 }
  if (dayCount >= DAILY_CAP) return res.status(429).json({ error: 'daily_cap', note: 'Daily live budget reached.' })
  hits.set(ip, [...h, now]); dayCount++
  try { return res.status(200).json({ ...(await analyze(img, [], CTX)), station: true }) } catch (err) { return res.status(502).json({ error: 'upstream_failed', note: 'Live call failed. Nothing was stored.' }) }
}
