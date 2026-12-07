import { useApp } from '../ctx.js'
import { Stat, Hatch } from '../ui.jsx'

const pct = x => Math.round(x * 100) + '%'

function AdoptionChart({ weeks, t }) {
  const W = 760, H = 220, pl = 34, pb = 26, n = weeks.length, bw = (W - pl) / n
  const max = 260
  const y = v => H - pb - (v / max) * (H - pb - 10)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Brouillons par semaine : acceptés, modifiés, rejetés', 'Drafts per week: accepted, edited, rejected')} style={{ width: '100%', height: 'auto' }}>
      <defs><Hatch id="hatch" /></defs>
      {[0, 100, 200].map(v => <g key={v}><line x1={pl} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line2)" /><text x={pl - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--mute)" fontFamily="var(--mono)">{v}</text></g>)}
      {weeks.map((w, i) => {
        const x = pl + i * bw + 4, bwi = bw - 8
        if (!w.received) return <g key={i}><rect x={x} y={y(200)} width={bwi} height={y(0) - y(200)} fill="url(#hatch)" stroke="var(--line)" strokeDasharray="3 3" rx="3" /><text x={x + bwi / 2} y={H - 8} textAnchor="middle" fontSize="9.5" fill="var(--mute)" fontFamily="var(--mono)">S{w.week}</text></g>
        let acc = 0
        const seg = [['accepted', 'var(--ink)'], ['edited', '#8d8a80'], ['rejected', 'var(--signal)']]
        return <g key={i}>{seg.map(([k, col]) => { const h = (w[k] / max) * (H - pb - 10), yy = y(0) - acc - h; acc += h; return <rect key={k} x={x} y={yy} width={bwi} height={Math.max(0, h)} fill={col} rx={k === 'rejected' ? 3 : 0} />})}
          <text x={x + bwi / 2} y={H - 8} textAnchor="middle" fontSize="9.5" fill="var(--mute)" fontFamily="var(--mono)">S{w.week}</text></g>
      })}
    </svg>
  )
}

export default function Cockpit() {
  const { data, t, lang , tr } = useApp()
  const S = data.success, A = S.adoption, H = S.health, nowW = A.now
  const L = o => (lang === 'fr' ? o.fr : o.en)
  const bandCol = { amber: 'var(--warn)', green: 'var(--ok)', red: 'var(--crit)' }[H.band]
  const last = A.weeks.filter(w => w.received).slice(-1)[0]
  return (
    <main className="fade">
      <div className="page-head"><div>
        <div className="eyebrow">{S.customer} · {t('semaine', 'week')} {nowW.week} · {t('déploiement hors réseau', 'air-gapped deployment')}</div>
        <h1>{t('Adopté par les ateliers, pas encore par tous les métiers.', 'Adopted on the floor, not yet by every trade.')}</h1>
        <p className="lede">{t('Pas de flux en direct : le client exporte chaque mois un lot signé de compteurs, rien d\u2019autre. Une semaine non reçue reste vide, on ne l\u2019estime jamais.', 'No live feed: the customer exports one signed bundle of counters per month, nothing else. A week not received stays empty, we never estimate it.')}</p></div></div>
      <div className="kpi">
        <Stat v={`${last.active}/${A.licensed}`} l={t('inspecteurs actifs, semaine ', 'active inspectors, week ') + last.week} />
        <Stat v={pct(nowW.draft_share)} l={t('des NCR démarrées par un brouillon', 'of NCRs started from a draft')} />
        <Stat v={pct(nowW.accept_share)} l={t('brouillons acceptés tels quels', 'drafts accepted as-is')} sub={t('rejetés : ', 'rejected: ') + pct(nowW.reject_share)} />
        <Stat v={H.score} l={t('santé du compte (sur 100)', 'account health (of 100)')} color={bandCol} sub={t('ambre · renouvellement dans ', 'amber · renewal in ') + H.renewal.days_left + t(' j', ' d')} />
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="card">
          <h3>{t('Brouillons par semaine', 'Drafts per week')}<span className="tag">{t('SIMULÉ', 'SIMULATED')}</span></h3>
          <AdoptionChart weeks={A.weeks} t={t} />
          <div className="legend"><span><i style={{ background: 'var(--ink)' }} />{t('acceptés', 'accepted')}</span><span><i style={{ background: '#8d8a80' }} />{t('modifiés', 'edited')}</span><span><i style={{ background: 'var(--signal)' }} />{t('rejetés', 'rejected')}</span><span><i className="hatch" />{t('lot non reçu', 'bundle not received')}</span></div>
          <p className="note">{t('Mise en service 7 sept. Premier NCR validé au jour ' + A.ttv.first_validated_ncr_day + ' (cible : jour ' + A.ttv.target_day + ').', 'Go-live 7 Sept. First validated NCR on day ' + A.ttv.first_validated_ncr_day + ' (target: day ' + A.ttv.target_day + ').')}</p>
        </section>
        <section className="card">
          <h3>{t('Par site', 'By site')}</h3>
          <table><thead><tr><th>{t('Site', 'Site')}</th><th>{t('Actifs', 'Active')}</th><th>{t('Brouillon / NCR', 'Draft / NCR')}</th><th>{t('Rejet', 'Reject')}</th></tr></thead>
            <tbody>{A.sites.map((s, i) => { const r = last.sites[i]; return <tr key={s.id}><td><b>{s.id}</b><div className="note" style={{ margin: 0 }}>{L(s)}</div></td>
              <td className="n">{r.active}/{s.licensed}<div className="bar"><i style={{ left: 0, width: pct(r.active / s.licensed) }} /></div></td>
              <td className="n">{pct(r.drafts / r.ncr)}</td><td className="n" style={{ color: r.rejected / r.drafts > .16 ? 'var(--crit)' : undefined }}>{pct(r.rejected / r.drafts)}</td></tr> })}</tbody></table>
          <h3 style={{ marginTop: 18 }}>{t('Pourquoi ils rejettent', 'Why they reject')}</h3>
          {(() => { const tot = A.reject_reasons.reduce((a, b) => a + b[1], 0); const NM = { wrong_severity: ['Gravité erronée', 'Wrong severity'], wrong_procedure: ['Mauvaise procédure', 'Wrong procedure'], sheet_unreadable: ['Fiche illisible', 'Sheet unreadable'], new_material_not_in_procedures: ['Matériau absent des procédures', 'Material not in procedures'], other: ['Autre', 'Other'] }
            return A.reject_reasons.map(([k, v]) => <div key={k} className="hb"><span>{NM[k][lang === 'fr' ? 0 : 1]}</span><div className="bar"><i style={{ left: 0, width: pct(v / tot) }} /></div><b className="mono">{v}</b></div>) })()}
        </section>
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="card">
          <h3>{t('Santé du compte', 'Account health')}<span className="mono" style={{ color: bandCol }}>{H.score}/100</span></h3>
          {H.components.map(c => <div key={c.id} className="hc"><div><b>{{ adoption: t('Adoption', 'Adoption'), quality: t('Qualité mesurée', 'Measured quality'), sentiment: t('Voix du client', 'Voice of customer'), support: 'Support', sponsor: 'Sponsor' }[c.id]}</b><small>{L(c.why[0] ? { fr: c.why[0], en: c.why[1] } : c.why)}</small></div>
            <div className="bar wide"><i style={{ left: 0, width: pct(c.value), background: c.value < .5 ? 'var(--crit)' : c.value < .7 ? 'var(--warn)' : 'var(--ok)' }} /></div><span className="mono">{Math.round(c.weight * c.value)}/{c.weight}</span></div>)}
          <p className="note">{t('Formule affichée au client dès le lancement : somme des composantes pondérées. Pas de score caché.', 'Formula shown to the customer at kickoff: sum of weighted components. No hidden score.')}</p>
        </section>
        <section className="card">
          <h3>{t('Renouvellement', 'Renewal')}<span className="mono">{H.renewal.date}</span></h3>
          <ul className="sig">{H.renewal.signals.map((s, i) => <li key={i} className={s.k}><span aria-hidden>{s.k === 'pos' ? '+' : '–'}</span>{L(s)}</li>)}</ul>
          <h3 style={{ marginTop: 16 }}>{t('Prochaines actions', 'Next actions')}</h3>
          <ol className="acts">{H.next_actions.map((a, i) => <li key={i}><span>{L(a)}</span><span className="tag">{a.owner}</span></li>)}</ol>
        </section>
      </div>
      <section className="card" style={{ marginTop: 16 }}>
        <h3>{t('Télémétrie limitée : ce qui sort du site', 'Limited telemetry: what leaves the site')}<span className="tag">{tr(A.telemetry.mode)}</span></h3>
        <div className="grid two" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div><b className="mini ok">{t('Liste blanche', 'Allow-list')}</b><ul className="plain">{A.telemetry.allowlist.map(x => <li key={x}>{tr(x)}</li>)}</ul></div>
          <div><b className="mini no">{t('Jamais', 'Never')}</b><ul className="plain">{A.telemetry.never.map(x => <li key={x}>{tr(x)}</li>)}</ul>
            <p className="note">{t('Dernier lot : ' + A.telemetry.last_bundle + '. Prochain attendu : ' + A.telemetry.next_expected + '. Le client relit le lot avant de le sortir.', 'Last bundle: ' + A.telemetry.last_bundle + '. Next expected: ' + A.telemetry.next_expected + '. The customer reads the bundle before carrying it out.')}</p></div>
        </div>
      </section>
    </main>
  )
}
