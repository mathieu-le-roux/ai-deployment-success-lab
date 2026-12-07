import { useState } from 'react'
import { useApp } from '../ctx.js'

function Boundary({ mode, t }) {
  const W = 760, H = 290
  const zone = (x, w, label, sub, fill) => <g><rect x={x} y="12" width={w} height="190" rx="14" fill={fill} stroke="var(--line)" /><text x={x + 16} y="38" fontSize="12.5" fontWeight="600" fill="var(--ink)">{label}</text><text x={x + 16} y="56" fontSize="11" fill="var(--mute)">{sub}</text></g>
  const box = (x, y, w, label, strong) => <g><rect x={x} y={y} width={w} height="34" rx="8" fill="var(--card)" stroke={strong || 'var(--ink)'} /><text x={x + w / 2} y={y + 21} textAnchor="middle" fontSize="11" fontFamily="var(--mono)">{label}</text></g>
  const arrow = (d, col = 'var(--ink)', dash) => <path d={d} stroke={col} strokeWidth="1.5" fill="none" strokeDasharray={dash} markerEnd="url(#ah)" />
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={t('Schéma de la frontière réseau', 'Network boundary diagram')}>
    <defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="context-stroke" /></marker></defs>
    {zone(8, 450, t('Zone fermée du client', 'Customer closed zone'), t('aucun accès réseau · personnel habilité', 'no network access · cleared staff'), '#f3f1ea')}
    {zone(520, 232, t('Notre côté', 'Our side'), t('aucun accès à la zone fermée', 'no access to the closed zone'), '#fbfaf6')}
    {box(26, 84, 130, 'tablet · photo')}{box(26, 134, 130, 'sheet scan')}
    {box(196, 84, 170, 'pipeline (same code)')}{box(196, 134, 170, mode === 'api' ? 'Mistral API (cloud)' : 'local model (vLLM)', mode === 'api' ? 'var(--signal)' : undefined)}
    {box(392, 84, 52, 'NCR')}
    {arrow('M156 101h40')}{arrow('M156 151h40')}{arrow('M366 101h26')}
    {box(536, 84, 200, t('lot mensuel signé', 'monthly signed bundle'))}{box(536, 134, 200, t('modèle + procédures', 'model + procedures'))}
    {arrow('M444 101h92', 'var(--ink)', '2 0')}{arrow('M536 151h-92v-0', 'var(--ink)')}
    <text x="450" y="94" fontSize="10" fill="var(--mute)" fontFamily="var(--mono)" textAnchor="middle" />
    {mode === 'api' ? <g>{arrow('M281 168v22h-0', 'var(--signal)')}<text x="26" y="196" fontSize="10.5" fill="var(--signal)" fontFamily="var(--mono)">{t('PROTOTYPE : données synthétiques seulement, appel sortant', 'PROTOTYPE: synthetic data only, outbound call')}</text></g>
      : <text x="26" y="196" fontSize="10.5" fill="var(--ok)" fontFamily="var(--mono)">{t('CIBLE : 0 octet sortant par le réseau', 'TARGET: 0 bytes leave over the network')}</text>}
    <text x="12" y="232" fontSize="11" fill="var(--mute)">{t('Sortie : compteurs relus par le client, sur support amovible.', 'Out: counters reviewed by the customer, on removable media.')}</text>
    <text x="12" y="252" fontSize="11" fill="var(--mute)">{t('Entrée : nouveau modèle, recette client, puis installation. N-1 gardée.', 'In: new model, customer acceptance, then install. N-1 kept.')}</text>
  </svg>
}

export default function Handover() {
  const { data, t, lang } = useApp()
  const [mode, setMode] = useState('air')
  const H = data.success.handover
  const L = o => (lang === 'fr' ? o.fr : o.en)
  const ST = { ready: [t('prêt', 'ready'), 'GO'], in_progress: [t('en cours', 'in progress'), 'GO_WITH_GUARDRAILS'], open: [t('ouvert', 'open'), 'NO_GO'] }
  const nReady = H.items.filter(i => i.status === 'ready').length
  return (
    <main className="fade">
      <div className="page-head"><div>
        <div className="eyebrow">{t('Passation et environnement fermé', 'Handover and closed environment')}</div>
        <h1>{t('Le client sait l\u2019exploiter sans nous : c\u2019est le test.', 'The customer can run it without us: that is the test.')}</h1>
        <p className="lede">{t('En zone fermée, le support à distance n\u2019existe pas. La réussite se prépare avant la mise en service : runbook, retour arrière, empreintes, propriétaire côté client.', 'In a closed zone there is no remote support. Success is prepared before go-live: runbook, rollback, fingerprints, a customer-side owner.')}</p></div></div>
      <div className="grid two">
        <section className="card"><h3>{t('Frontière', 'Boundary')}
          <span className="seg" role="group" aria-label="mode">{[['api', t('Prototype', 'Prototype')], ['air', t('Cible fermée', 'Closed target')]].map(([k, l]) => <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</span></h3>
          <Boundary mode={mode} t={t} />
          <p className="note">{t('Même code, une seule variable change : l\u2019URL du modèle. Ce que nous ne pouvons pas voir (photos, fiches, NCR) est exactement ce que le client protège.', 'Same code, one variable changes: the model URL. What we cannot see (photos, sheets, NCRs) is exactly what the customer protects.')}</p>
          <pre className="code">{`# pipeline/client.py
BASE_URL = os.environ.get("LLM_BASE_URL",
           "https://api.mistral.ai/v1")   # prototype
# closed target:  LLM_BASE_URL=http://vllm.local:8000/v1`}</pre></section>
        <section className="card"><h3>{t('Pack de passation', 'Handover pack')}<span className="mono">{nReady}/{H.items.length}</span></h3>
          <ul className="check">{H.items.map(i => <li key={i.id}><span className={'verdict ' + ST[i.status][1]}>{ST[i.status][0]}</span><span>{L(i)}</span></li>)}</ul>
          <h3 style={{ marginTop: 16 }}>{t('Empreintes (SHA-256, 16 premiers car.)', 'Fingerprints (SHA-256, first 16 chars)')}</h3>
          <dl className="fp">{Object.entries(H.fingerprints).map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd className="mono">{v}</dd></div>)}</dl>
          <p className="note">{t('Calculées sur les fichiers de ce dépôt : le client compare avant d\u2019installer, et peut prouver ce qui tourne.', 'Computed on this repository\u2019s files: the customer compares before installing, and can prove what is running.')}</p>
          <a className="dl" href="data/HANDOVER.md" download>{t('Télécharger le pack (Markdown)', 'Download the pack (Markdown)')}</a></section>
      </div>
    </main>
  )
}
