import { useState } from 'react'
import { useApp } from '../ctx.js'
import { Stat } from '../ui.jsx'

function Strip({ base, post, med, ci, t }) {
  const W = 560, H = 150, pl = 90, lo = 0, hi = 40, x = v => pl + (v - lo) / (hi - lo) * (W - pl - 20)
  const row = (arr, y, col, label, m) => <g>
    <text x={pl - 12} y={y + 4} textAnchor="end" fontSize="12" fill="var(--ink2)">{label}</text>
    {arr.map((v, i) => <circle key={i} cx={x(v)} cy={y + ((i * 7) % 11) - 5} r="3.2" fill={col} opacity=".45" />)}
    <line x1={x(m)} x2={x(m)} y1={y - 16} y2={y + 16} stroke={col} strokeWidth="3" /><text x={x(m)} y={y - 20} textAnchor="middle" fontSize="11" fontFamily="var(--mono)" fill={col}>{m} min</text></g>
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={t('Minutes par NCR avant et après', 'Minutes per NCR before and after')}>
    {[0, 10, 20, 30, 40].map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1="26" y2={H - 26} stroke="var(--line2)" /><text x={x(v)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--mute)" fontFamily="var(--mono)">{v}</text></g>)}
    {row(base, 50, '#8d8a80', t('Avant', 'Before'), med[0])}{row(post, 105, 'var(--ink)', t('Après', 'After'), med[1])}
  </svg>
}

export default function Qbr() {
  const { data, t, lang } = useApp()
  const S = data.success, V = S.value, A = S.adoption, C = S.voc
  const [tone, setTone] = useState('all')
  const L = o => (lang === 'fr' ? o.fr : o.en)
  const items = C.items.filter(i => tone === 'all' || i.tone === tone)
  const TH = { time: ['Temps', 'Time'], trust: ['Confiance', 'Trust'], noise: ['Bruit', 'Noise'], audit: ['Audit', 'Audit'], coverage: ['Couverture', 'Coverage'], training: ['Formation', 'Training'], speed: ['Vitesse', 'Speed'], sheet: ['Fiche', 'Sheet'], expansion: ['Extension', 'Expansion'], update: ['Mise à jour', 'Update'] }
  return (
    <main className="fade">
      <div className="page-head"><div>
        <div className="eyebrow">QBR · T4 2026 · {S.customer}</div>
        <h1>{t('Le gain est mesuré par le client, pas affirmé par nous.', 'The gain is measured by the customer, not claimed by us.')}</h1>
        <p className="lede">{t('Deux études de 30 NCR, même protocole, faites par l\u2019équipe qualité. La télémétrie ne porte aucune durée : elle ne sert qu\u2019à mettre l\u2019échelle.', 'Two 30-NCR studies, same protocol, run by the quality team. Telemetry carries no durations: it only supplies the scale.')}</p></div></div>
      <div className="kpi">
        <Stat v={`−${V.delta_min} min`} l={t('médiane par NCR : ' + V.base_median_min + ' → ' + V.post_median_min, 'median per NCR: ' + V.base_median_min + ' → ' + V.post_median_min)} sub={'IC 95 % [' + V.delta_ci95[0] + ' ; ' + V.delta_ci95[1] + ']'} />
        <Stat v={'≈ ' + Math.round(V.hours_saved_week) + ' h'} l={t('par semaine, ordre de grandeur', 'per week, order of magnitude')} sub={t('plage ', 'range ') + Math.round(V.hours_saved_week_range[0]) + '–' + Math.round(V.hours_saved_week_range[1]) + ' h'} />
        <Stat v={V.weekly_ncr_mean_last4} l={t('NCR / semaine (4 dernières, compteurs)', 'NCRs / week (last 4, counters)')} sub={t('brouillon sur ', 'draft on ') + Math.round(V.draft_share_last4 * 100) + '%'} />
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="card"><h3>{t('Minutes par NCR', 'Minutes per NCR')}<span className="tag">{t('SIMULÉ · n=30 + 30', 'SIMULATED · n=30 + 30')}</span></h3>
          <Strip base={V.base} post={V.post} med={[V.base_median_min, V.post_median_min]} t={t} />
          <p className="note">{V.protocol[lang === 'fr' ? 0 : 1]}</p></section>
        <section className="card"><h3>{t('Ce que nous ne disons pas', 'What we do not say')}</h3>
          <ul className="plain no">{V.not_claimed.map(x => <li key={x[1]}>{x[lang === 'fr' ? 0 : 1]}</li>)}</ul>
          <h3 style={{ marginTop: 16 }}>{t('Récit pour le comité', 'Story for the steering committee')}</h3>
          <p className="story serif">{t(
            `En douze semaines, ${Math.round(A.now.draft_share * 100)} % des NCR démarrent d'un brouillon sourcé, et l'équipe qualité a mesuré ${V.delta_min} minutes de moins par NCR. Aucune NCR n'a été décidée par le système. Deux freins : la peinture P-9 n'est pas dans les procédures, et le sponsor qualité a changé. Nous demandons deux décisions : un propriétaire du jeu de procédures, et une fenêtre d'homologation pour la mise à jour.`,
            `In twelve weeks, ${Math.round(A.now.draft_share * 100)}% of NCRs start from a sourced draft, and the quality team measured ${V.delta_min} fewer minutes per NCR. No NCR was decided by the system. Two brakes: paint P-9 is not in the procedures, and the quality sponsor changed. We ask for two decisions: an owner for the procedure set, and an accreditation window for the update.`)}</p></section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>{t('Voix du client', 'Voice of customer')}<span className="tag">{t('SYNTHÈSE · verbatims fictifs', 'SYNTHETIC · fictional verbatims')}</span></h3>
        <div className="themes">{Object.entries(C.themes).map(([k, v]) => <span key={k} className="chip">{TH[k][lang === 'fr' ? 0 : 1]} <b className="mono"><i style={{ color: 'var(--ok)' }}>{v.pos}</i> <i>{v.neu}</i> <i style={{ color: 'var(--crit)' }}>{v.neg}</i></b></span>)}</div>
        <div className="models" role="group" aria-label="tone" style={{ marginTop: 12 }}>{[['all', t('Tous', 'All')], ['positive', t('Positifs', 'Positive')], ['neutral', t('Neutres', 'Neutral')], ['negative', t('Négatifs', 'Negative')]].map(([k, l]) => <button key={k} aria-pressed={tone === k} onClick={() => setTone(k)}>{l}</button>)}</div>
        <div className="quotes">{items.map((i, n) => <figure key={n} className={'q ' + i.tone}><blockquote>{L(i)}</blockquote><figcaption className="mono">{i.site} · {i.role[lang === 'fr' ? 0 : 1]} · {TH[i.theme][lang === 'fr' ? 0 : 1]}</figcaption></figure>)}</div>
        <p className="note">{t('Deux thèmes négatifs sont reliés à des mesures : « bruit » (copies inutiles au bureau d\u2019études, voir Banc d\u2019essai) et « couverture » (dérive des revêtements).', 'Two negative themes tie to measurements: "noise" (needless copies to engineering, see Eval bench) and "coverage" (coatings drift).')}</p>
      </section>
    </main>
  )
}
