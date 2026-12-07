import { useState } from 'react'
import { useApp } from '../ctx.js'
const GATES = { critical_recall: 0.95, severity: 0.75, type: 0.9, routing: 0.9 }
function Gauge({ v, ci, gate }) { const lo = ci ? ci[0] : v, hi = ci ? ci[1] : v; return <div className="bar" title={`${(v * 100).toFixed(0)}%`}><i style={{ left: lo * 100 + '%', width: Math.max(2, (hi - lo) * 100) + '%' }} />{gate != null && <u style={{ left: gate * 100 + '%' }} />}</div> }
export default function Bench() {
  const { data, t } = useApp()
  const M = Object.entries(data.metrics)
  const [sel, setSel] = useState('mistral-small-latest')
  const cm = data.metrics[sel].confusion_severity; const sevs = ['none', 'minor', 'major', 'critical']
  const maxc = Math.max(...Object.values(cm).flatMap(r => Object.values(r)))
  const pct = x => (x == null ? '—' : (x * 100).toFixed(0) + '%')
  return (
    <main className="fade">
      <div className="page-head"><div><h1>{t('Quel modèle, pour quel coût, avec quelle preuve.', 'Which model, at what cost, with what proof.')}</h1>
        <p className="lede">{t('Même pipeline, mêmes 40 cas, mêmes seuils fixés avant tout run. Intervalles de Wilson à 95 %. Trait orange : seuil de mise en production.', 'Same pipeline, same 40 cases, thresholds fixed before any run. 95% Wilson intervals. Orange tick: go-live threshold.')}</p></div></div>
      <div className="card scroll">
        <h3>{t('Résultats par modèle', 'Results by model')}<span className="tag">{t('ÉTIQUETTES BROUILLON · PROVISOIRE', 'DRAFT LABELS · PROVISIONAL')}</span></h3>
        <table><thead><tr><th>{t('Modèle', 'Model')}</th><th>{t('Rappel critique', 'Critical recall')}</th><th>{t('Gravité exacte', 'Severity exact')}</th><th>{t('Type exact', 'Type exact')}</th><th>{t('Routage', 'Routing')}</th><th>{t('Retrouvage procédure', 'Procedure retrieval')}</th><th>{t('Citation invalide', 'Invalid citation')}</th><th>p50 / p95</th><th>{t('Coût 40 cas', 'Cost, 40 cases')}</th><th>{t('Décision', 'Verdict')}</th></tr></thead>
          <tbody>{M.map(([k, m]) => <tr key={k} onClick={() => setSel(k)} style={{ cursor: 'pointer', background: sel === k ? 'var(--line2)' : 'none' }}>
            <td><b>{m.name}</b><div className="note" style={{ margin: 0 }}>{m.desc}</div></td>
            <td><div className="mono">{pct(m.critical_recall)}</div><Gauge v={m.critical_recall ?? 0} ci={m.ci.critical_recall} gate={GATES.critical_recall} /></td>
            <td><div className="mono">{pct(m.severity_exact)}</div><Gauge v={m.severity_exact} ci={m.ci.severity} gate={GATES.severity} /></td>
            <td><div className="mono">{pct(m.type_exact)}</div><Gauge v={m.type_exact} ci={m.ci.type} gate={GATES.type} /></td>
            <td><div className="mono">{pct(m.routing_exact)}</div><Gauge v={m.routing_exact} gate={GATES.routing} /><div className="note" style={{ margin: '3px 0 0', fontSize: 11 }}>{m.cc_over_escalation ? t('+' + m.cc_over_escalation + ' copies en trop', '+' + m.cc_over_escalation + ' extra copies') : m.cc_under_escalation ? t(m.cc_under_escalation + ' copies manquées', m.cc_under_escalation + ' missed copies') : ''}</div></td>
            <td><div className="mono">{m.retrieval_hit != null ? Math.round(m.retrieval_hit * m.retrieval_n) + '/' + m.retrieval_n : '—'}</div></td>
            <td className="n">{pct(m.hallucinated_citation)}</td>
            <td className="n">{m.latency_p50.toFixed(1)} / {m.latency_p95.toFixed(1)} s</td>
            <td className="n">{m.cost_total_usd > 0 ? '$' + m.cost_total_usd.toFixed(2) : t('n/d', 'n/a')}</td>
            <td><span className={'verdict ' + m.verdict}>{m.verdict.replace(/_/g, ' ')}</span></td></tr>)}</tbody></table>
        <p className="note">{t('Aucun modèle ne passe tous les seuils : le rappel critique est le point bloquant. C\u2019est le résultat, pas un défaut de la démo : on ne met pas en production sur ces chiffres, on met en place le garde-fou « décision humaine » et on mesure la dérive.', 'No model clears every gate: critical recall is the blocker. That is the result, not a demo flaw: we do not go live on these numbers, we keep the human-decision guardrail and measure drift.')}</p>
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <div className="card"><h3>{t('Matrice de confusion · gravité', 'Confusion matrix · severity')}<span className="mono">{data.metrics[sel].name}</span></h3>
          <div className="cm"><div className="h"><span className="h" />{sevs.map(s => <span key={s} className="h">{s}</span>)}</div>
            {sevs.map(g => <div key={g}><span className="h" style={{ justifyContent: 'start' }}>{t('réel ', 'true ')}{g}</span>{sevs.map(p => { const v = cm[g][p]; return <span key={p} style={{ background: v ? `color-mix(in srgb, ${g === p ? 'var(--ink)' : 'var(--signal)'} ${Math.round(15 + 70 * v / maxc)}%, var(--card))` : undefined, color: v && v / maxc > .55 ? '#fff' : undefined }}>{v || ''}</span> })}</div>)}</div>
          <p className="note">{t('Lignes : étiquette brouillon. Colonnes : prédiction du modèle. Hors diagonale en orange.', 'Rows: draft label. Columns: model prediction. Off-diagonal in orange.')}</p></div>
        <div className="card"><h3>{t('Coût et latence', 'Cost and latency')}</h3>
          <div className="kpi" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {(() => { const L = data.metrics['mistral-large-latest'], S = data.metrics['mistral-small-latest']; return <>
              <div className="card"><div className="v">{(L.cost_total_usd / S.cost_total_usd).toFixed(0)}×</div><div className="l">{t('coût Large 4 vs Small 4 sur 40 cas', 'Large 4 vs Small 4 cost over 40 cases')}</div></div>
              <div className="card"><div className="v">{L.reasoning_tokens_mean}</div><div className="l">{t('tokens de raisonnement par cas (Large 4)', 'reasoning tokens per case (Large 4)')}</div></div></> })()}
          </div>
          <p className="note">{t('Le plus gros modèle n\u2019est pas le plus juste ici, et il coûte et dure bien plus. Choisir un modèle est un arbitrage mesuré, pas une préférence.', 'The biggest model is not the most accurate here, and it costs and takes far more. Choosing a model is a measured trade-off, not a preference.')}</p></div>
      </div>
    </main>
  )
}
