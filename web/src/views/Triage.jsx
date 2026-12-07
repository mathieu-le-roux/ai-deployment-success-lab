import { useState } from 'react'
import { useApp } from '../ctx.js'

const MODEL_ORDER = ['mistral-small-latest', 'mistral-large-latest', 'ministral-14b-latest', 'deepseek-v4-1-flash-1017', 'zai-glm-5-3-flash']
const NAMES = { 'mistral-small-latest': 'Small 4', 'mistral-large-latest': 'Large 4', 'ministral-14b-latest': 'Ministral 14B', 'deepseek-v4-1-flash-1017': 'DeepSeek V4.1 Flash', 'zai-glm-5-3-flash': 'GLM 5.3 Flash' }

export default function Triage() {
  const { data, t, lang, setView, DEFECT, SEV, OWNER, BASIS } = useApp()
  const [id, setId] = useState(data.cases[0].id)
  const [model, setModel] = useState('mistral-small-latest')
  const c = data.cases.find(x => x.id === id)
  const [live, setLive] = useState({}); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const lv = model === 'mistral-small-latest' ? live[id] : null
  const r = lv ? { ...c.preds[model], pred: lv.pred, retrieved: lv.retrieved, latency_s: lv.latency_s, cost_usd: lv.cost_usd, usage: {} } : c.preds[model]
  const p = r.pred; const g = c.gold
  async function runLive() {
    setBusy(true); setMsg('')
    try {
      const res = await fetch('/api/ncr', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) setMsg(j.note || t('Mode live indisponible ici : cache affiché.', 'Live mode unavailable here: cached run shown.'))
      else setLive(o => ({ ...o, [id]: j }))
    } catch { setMsg(t('Mode live indisponible ici : cache affiché.', 'Live mode unavailable here: cached run shown.')) }
    setBusy(false)
  }
  const L = i => (lang === 'fr' ? i[0] : i[1])
  const same = (a, b) => a === b
  const sevOk = same(p.severity, g.severity), typeOk = same(p.defect_type, g.defect_type)
  const retrieved = r.retrieved.filter(x => x !== 'ROUTING')
  return (
    <main className="fade">
      <div className="page-head">
        <div><h1>{t('Une NCR pré-remplie, sourcée, jamais décidée.', 'An NCR drafted and sourced, never decided.')}</h1>
          <p className="lede">{t('Photo + fiche de contrôle + extraits de procédure. Chaque champ du brouillon indique d\u2019où il vient. La disposition reste une décision humaine.', 'Photo + inspection sheet + procedure extracts. Every field says where it comes from. Disposition stays a human decision.')}</p></div>
      </div>
      <div className="grid tri">
        <aside className="card cases" aria-label="Cas">
          <h3 style={{ padding: '6px 8px 0' }}>{t('Cas', 'Cases')} <span className="mono">{data.cases.length}</span></h3>
          <ol>{data.cases.map(x => <li key={x.id}><button aria-current={x.id === id} onClick={() => setId(x.id)}><span className={'sev ' + x.gold.severity} /><span className="mono">{x.id.replace('case', '#')}</span><span style={{ opacity: .7, fontSize: 11.5 }}>{x.variant === 'core' ? '' : x.variant.replace('_', ' ')}</span></button></li>)}</ol>
        </aside>
        <section className="card">
          <h3>{t('Preuves', 'Evidence')} <span className="tag">SYNTHETIC</span></h3>
          <div className="photo"><img src={c.image} alt={t('Photo du défaut (synthétique)', 'Defect photo (synthetic)')} /><span className="cap">PHOTO · {c.domain}</span></div>
          <div className="sheet"><img src={c.sheet} alt={t('Fiche de contrôle scannée (synthétique)', 'Scanned inspection sheet (synthetic)')} /></div>
        </section>
        <section className="card">
          <h3>{t('Brouillon de NCR', 'NCR draft')} <span className="mono">{c.id}</span></h3>
          <div className="livebar"><button className="livebtn" disabled={busy || model !== 'mistral-small-latest'} onClick={runLive}>{busy ? t('Appel en cours…', 'Running…') : t('Relancer en direct (Small 4)', 'Re-run live (Small 4)')}</button><span className="mono">{lv ? t('RÉSULTAT LIVE', 'LIVE RESULT') + (lv.memo ? ' · cache serveur' : '') : t('résultat en cache', 'cached run')}</span>{msg ? <span role="status" className="livemsg">{msg}</span> : null}</div>
          <div className="models" role="group" aria-label="Model">{MODEL_ORDER.map(m => <button key={m} aria-pressed={m === model} onClick={() => setModel(m)}>{NAMES[m]}</button>)}</div>
          <dl>
            <div className="f"><dt>{t('Défaut', 'Defect')}</dt><dd>{L(DEFECT[p.defect_type] || [p.defect_type, p.defect_type])}<small>{t('Étiquette brouillon : ', 'Draft label: ')}{L(DEFECT[g.defect_type])} <span className={'agree ' + (typeOk ? 'yes' : 'no')}>{typeOk ? '✓' : '≠'}</span></small></dd><span className="tag src">{t('PHOTO + FICHE', 'PHOTO + SHEET')}</span></div>
            <div className="f"><dt>{t('Mesure lue', 'Measure read')}</dt><dd>{p.measure_read || '—'}</dd><span className="tag src">{t('FICHE', 'SHEET')}</span></div>
            <div className="f"><dt>{t('Gravité', 'Severity')}</dt><dd>{L(SEV[p.severity])}<small>{t('base : ', 'basis: ')}{L(BASIS[p.severity_basis] || [p.severity_basis, p.severity_basis])} · {t('étiquette brouillon : ', 'draft label: ')}{L(SEV[g.severity])} <span className={'agree ' + (sevOk ? 'yes' : 'no')}>{sevOk ? '✓' : '≠'}</span></small></dd><div><span className="tag src">{p.procedure}</span><div className="conf" title={'confiance ' + p.confidence}><i style={{ width: (p.confidence * 100) + '%' }} /></div></div></div>
            <div className="f"><dt>{t('Règle citée', 'Rule cited')}</dt><dd>{p.cited_rule}</dd><span className="tag src">PROC</span></div>
            <div className="f"><dt>{t('Responsable', 'Owner')}</dt><dd>{L(OWNER[p.owner] || [p.owner, p.owner])}{p.copy_to?.length ? <small>{t('copie : ', 'cc: ')}{p.copy_to.map(o => L(OWNER[o] || [o, o])).join(', ')}</small> : null}<small>{t('étiquette brouillon : ', 'draft label: ')}{L(OWNER[g.owner])}{g.copy_to.length ? ' + ' + g.copy_to.join(', ') : ''}</small></dd><span className="tag src">ROUTING</span></div>
            <div className="f"><dt>{t('Incertitude', 'Uncertainty')}</dt><dd><small style={{ color: 'var(--ink2)' }}>{p.uncertainty_note}</small></dd><span /></div>
          </dl>
          <div className="trace"><span>{t('latence', 'latency')} <b>{r.latency_s.toFixed(1)} s</b></span><span>tokens <b>{r.usage.prompt_tokens ? `${r.usage.prompt_tokens}→${r.usage.completion_tokens}` : '2 appels'}</b></span>{r.usage.completion_tokens_details?.reasoning_tokens ? <span>{t('raisonnement', 'reasoning')} <b>{r.usage.completion_tokens_details.reasoning_tokens}</b></span> : null}<span>{t('coût', 'cost')} <b>${r.cost_usd.toFixed(4)}</b></span><span>{t('extraits', 'excerpts')} <b>{retrieved.join(' · ')}</b></span></div>
          <div className="tie"><b>{t('Dans la couche succès', 'In the success layer')}</b>
            <ul>
              {model === 'mistral-small-latest' && p.copy_to?.includes('BE-STRUCT') && !g.copy_to.includes('BE-STRUCT') ? <li>{t('Copie inutile au bureau d\u2019études : alimente le signal « bruit » des verbatims.', 'Needless structures-office copy: feeds the "noise" signal in the customer verbatims.')} <button onClick={() => setView('qbr')}>{t('Voix du client', 'Voice of customer')}</button></li> : null}
              {g.severity === 'critical' ? <li>{t('Cas critique : compte dans le rappel critique (8 cas) qui bloque toute mise à jour.', 'Critical case: counts in critical recall (8 cases), the gate that blocks any model update.')} <button onClick={() => setView('drift')}>{t('Mise à jour', 'Update gate')}</button></li> : null}
              {g.severity !== 'critical' && !(model === 'mistral-small-latest' && p.copy_to?.includes('BE-STRUCT') && !g.copy_to.includes('BE-STRUCT')) ? <li>{t('Ce cas fait partie des 40 rejoués à chaque changement de modèle.', 'This case is one of the 40 replayed at every model change.')} <button onClick={() => setView('bench')}>{t('Banc d\u2019essai', 'Eval bench')}</button></li> : null}
              <li>{p.needs_human_decision !== false ? t('Chaque brouillon accepté, modifié ou rejeté devient un compteur de la télémétrie limitée (jamais le contenu).', 'Each accepted, edited or rejected draft becomes one counter in the limited telemetry (never the content).') : null} <button onClick={() => setView('cockpit')}>{t('Cockpit', 'Cockpit')}</button></li>
            </ul></div>
          <div className="human"><b>{t('Décision humaine requise', 'Human decision required')}</b><p>{t('La disposition (accepter, retoucher, rebuter) appartient au MRB. Ce brouillon ne propose ni réparation ni acceptation.', 'Disposition (accept, rework, scrap) belongs to the MRB. This draft proposes no repair and no acceptance.')}</p></div>
        </section>
      </div>
    </main>
  )
}
