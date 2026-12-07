import { useApp } from '../ctx.js'
import { Stat } from '../ui.jsx'
const GATE = { critical_recall_not_below: ['Rappel critique ≥ version en place', 'Critical recall ≥ incumbent'], severity_loss_max_2pts: ['Gravité : perte ≤ 2 pts', 'Severity: loss ≤ 2 pts'], no_under_escalation: ['Aucune copie bureau d\u2019études manquée', 'No missed structures copy'], citations_valid_95: ['Citations valides ≥ 95 %', 'Valid citations ≥ 95%'], p95_latency_max_30s: ['Latence p95 ≤ 30 s', 'Latency p95 ≤ 30 s'], accreditation_window_booked: ['Fenêtre d\u2019homologation réservée', 'Accreditation window booked'] }
export default function Drift() {
  const { data, t, lang , tr } = useApp()
  const D = data.success.drift, U = data.success.update
  const L = o => (lang === 'fr' ? o.fr : o.en)
  const det = s => lang === 'fr' ? s.replace('missed structures copies', 'copies BE manquées').replace('invalid', 'invalides').replace('not booked: customer security side', 'non réservée : côté sécurité client') : s
  const max = Math.max(...D.months.flatMap(m => m.mix), ...D.baseline)
  const lastM = D.months[D.months.length - 1]
  const NM = { weld_porosity: 'Porosité', weld_crack: 'Fissure', weld_undercut: 'Caniveau', coating_blister: 'Cloquage', corrosion: 'Corrosion', rivet_fault: 'Rivet', surface_damage: 'Surface', sealant_defect: 'Mastic', conforming: 'Conforme' }
  return (
    <main className="fade">
      <div className="page-head"><div>
        <div className="eyebrow">{t('Dérive et mise à jour', 'Drift and update')}</div>
        <h1>{t('Détecter la dérive sans voir une seule photo.', 'Detect drift without seeing a single photo.')}</h1>
        <p className="lede">{t('Deux signaux, tous deux calculables à partir des compteurs du lot mensuel : la répartition des types de défauts (PSI) et l\u2019accord sur un échantillon audité par le client.', 'Two signals, both computable from the monthly bundle counters: the defect-type mix (PSI) and agreement on a customer-audited sample.')}</p></div></div>
      <div className="kpi">
        <Stat v={lastM.psi.toFixed(2)} l={t('PSI nov. (vigilance 0,10 · alerte 0,25)', 'PSI Nov (watch 0.10 · alert 0.25)')} color="var(--warn)" />
        <Stat v={`${lastM.audit_agree}/${lastM.audit_n}`} l={t('accord d\u2019audit nov. (minimum 85 %)', 'audit agreement Nov (minimum 85%)')} color="var(--crit)" sub={Math.round(lastM.audit_agree / lastM.audit_n * 100) + '%'} />
        <Stat v={lastM.mean_conf.toFixed(2)} l={t('confiance moyenne déclarée', 'mean stated confidence')} sub={t('septembre : 0,91', 'September: 0.91')} />
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="card"><h3>{t('Répartition des défauts', 'Defect mix')}<span className="tag">{t('SIMULÉ', 'SIMULATED')}</span></h3>
          <div className="mixgrid">{D.types.map((k, i) => <div key={k} className="mixrow"><span>{NM[k]}</span>
            <div className="mixbars">{[D.baseline[i], ...D.months.slice(1).map(m => m.mix[i])].map((v, j) => <i key={j} style={{ width: (v / max * 100) + '%', background: j === 0 ? '#c9c5ba' : j === 1 ? '#8d8a80' : (v > D.baseline[i] * 1.4 ? 'var(--signal)' : 'var(--ink)') }} title={(v * 100).toFixed(1) + '%'} />)}</div>
            <b className="mono">{(D.months[2].mix[i] * 100).toFixed(0)}%</b></div>)}</div>
          <div className="legend"><span><i style={{ background: '#c9c5ba' }} />{t('référence (sept.)', 'baseline (Sept)')}</span><span><i style={{ background: '#8d8a80' }} />{t('oct.', 'Oct')}</span><span><i style={{ background: 'var(--ink)' }} />{t('nov.', 'Nov')}</span><span><i style={{ background: 'var(--signal)' }} />{t('hausse > 40 %', 'rise > 40%')}</span></div>
          <p className="note">{L(D.reading)}</p></section>
        <section className="card"><h3>{t('Mois par mois', 'Month by month')}</h3>
          <table><thead><tr><th>{t('Mois', 'Month')}</th><th>PSI</th><th>{t('Accord audit', 'Audit agree')}</th><th>{t('Décision', 'Call')}</th></tr></thead>
            <tbody>{D.months.map(m => { const a = m.audit_agree / m.audit_n; const st = a < D.thresholds.audit_agree_min ? 'ALERT' : m.psi > D.thresholds.psi_watch ? 'WATCH' : 'OK'; return <tr key={m.month}><td className="n">{m.month}</td><td className="n">{m.psi.toFixed(3)}</td><td className="n">{m.audit_agree}/{m.audit_n}</td><td><span className={'verdict ' + (st === 'ALERT' ? 'NO_GO' : st === 'WATCH' ? 'GO_WITH_GUARDRAILS' : 'GO')}>{st}</span></td></tr> })}</tbody></table>
          <p className="note">{t('Décision d\u2019alerte : le désaccord d\u2019audit prime sur le PSI. Un PSI seul ne dit pas si le modèle se trompe, il dit que le monde a changé.', 'Alert call: audit disagreement outranks PSI. PSI alone does not say the model is wrong, it says the world changed.')}</p></section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>{t('Mise à jour du modèle : feu vert ou non', 'Model update: go or no-go')}<span className="tag">{t('CALCULÉ SUR LES RUNS RÉELS · ÉTIQUETTES BROUILLON', 'COMPUTED ON REAL RUNS · DRAFT LABELS')}</span></h3>
        <p className="note" style={{ marginTop: 0 }}>{t(`Version en place : ${U.incumbent_name}. Chaque candidat est rejoué sur les mêmes ${U.n} cas gelés, dont ${U.n_critical} critiques. Les barrières automatiques sont nécessaires, jamais suffisantes.`, `Incumbent: ${U.incumbent_name}. Each candidate is replayed on the same ${U.n} frozen cases, ${U.n_critical} of them critical. Automatic gates are necessary, never sufficient.`)}</p>
        <div className="scroll"><table><thead><tr><th>{t('Candidat', 'Candidate')}</th>{U.candidates[0].gates.map(g => <th key={g.id}>{GATE[g.id][lang === 'fr' ? 0 : 1]}</th>)}<th>{t('Gravité mieux / pire', 'Severity better / worse')}</th><th>{t('Décision', 'Call')}</th></tr></thead>
          <tbody>{U.candidates.map(c => <tr key={c.model}><td><b>{c.name}</b></td>{c.gates.map(g => <td key={g.id}><span className={'gk ' + (g.ok ? 'ok' : 'no')} title={g.detail}>{g.ok ? '✓' : '✕'}</span><div className="note mono" style={{ margin: '2px 0 0', fontSize: 10.5 }}>{det(g.detail)}</div></td>)}<td className="n">+{c.sev_improved} / −{c.sev_regressed}</td>
            <td><span className={'verdict ' + (c.decision === 'NO_GO' ? 'NO_GO' : 'GO_WITH_GUARDRAILS')}>{c.decision === 'NO_GO' ? 'NO GO' : t('→ RECETTE CLIENT', '→ CUSTOMER ACCEPTANCE')}</span></td></tr>)}</tbody></table></div>
        <p className="note">{tr(U.rule)} {tr(U.caveat)}</p>
      </section>
    </main>
  )
}
