import { useEffect, useMemo, useState } from 'react'
import { tr as trFn, DEFECT, SEV, OWNER, BASIS } from './i18n.js'
import Live from './views/Live.jsx'
import Welcome from './views/Welcome.jsx'
import Station from './views/Station.jsx'
import Triage from './views/Triage.jsx'
import Bench from './views/Bench.jsx'
import Cockpit from './views/Cockpit.jsx'
import Qbr from './views/Qbr.jsx'
import Drift from './views/Drift.jsx'
import Handover from './views/Handover.jsx'
import { Ctx } from './ctx.js'

const MODES = [
  { id: 'api', fr: 'API Mistral', en: 'Mistral API', egress: ['Prototype · replay d\u2019appels réels', 'Prototype · replay of real calls'] },
  { id: 'site', fr: 'Sur site', en: 'On site', egress: ['Déploiement cible : sur site, aucune donnée ne sort', 'Target deployment: on site, no data leaves'] },
  { id: 'air', fr: 'Hors réseau', en: 'Air-gapped', egress: ['0 octet sortant · modèle local', '0 outbound bytes · local model'] },
]
const MAIN = [
  ['accueil', 'Accueil', 'Start'],
  ['station', 'Poste ligne L3', 'Line L3 station'],
  ['live', 'Contrôle unitaire', 'Single check'],
  ['triage', 'Dossiers NCR', 'NCR files'],
]
const LENS = [
  ['cockpit', 'Adoption', 'Adoption'],
  ['qbr', 'QBR et voix client', 'QBR and VoC'],
  ['bench', 'Banc d\u2019essai', 'Eval bench'],
  ['drift', 'Dérive et mise à jour', 'Drift and update'],
  ['handover', 'Passation', 'Handover'],
]

export default function App() {
  const [lang, setLang] = useState(() => (new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr'))
  const [mode, setMode] = useState('site')
  const [view, setView] = useState(() => location.hash.slice(1) || 'accueil')
  const [data, setData] = useState(null)
  useEffect(() => { Promise.all([fetch('data/cases.json').then(r => r.json()), fetch('data/metrics.json').then(r => r.json()), fetch('data/success.json').then(r => r.json())]).then(([c, m, s]) => setData({ cases: c.cases, metrics: m.models, success: s, labelStatus: c.label_status })) }, [])
  useEffect(() => { location.hash = view }, [view])
  const t = (fr, en) => (lang === 'fr' ? fr : en)
  const ctx = useMemo(() => ({ lang, t, tr: x => trFn(x, lang), setView, mode, data, DEFECT, SEV, OWNER, BASIS }), [lang, mode, data])
  const m = MODES.find(x => x.id === mode)
  const isLens = LENS.some(x => x[0] === view)
  return (
    <Ctx.Provider value={ctx}>
      <div className={'app ' + (isLens ? 'lens' : 'legacy')}>
        <header className="top">
          <div className="brand"><i><svg width="16" height="16" viewBox="0 0 32 32"><path d="M5 22 12 13l6 5 9-11" stroke="#ff5a1f" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></i>{isLens ? <>TRACE <small>Success Lab</small></> : <>{t('Contrôle visuel', 'Visual inspection')} <small>{t('Ligne L3 · site Atlantique (fictif) · outil interne', 'Line L3 · Atlantique site (fictional) · internal tool')}</small></>}</div>
          <nav className="nav" role="tablist">{MAIN.map(([id, fr, en]) => <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}>{t(fr, en)}</button>)}<button role="tab" className="lensbtn" aria-selected={isLens} onClick={() => setView(isLens ? 'accueil' : 'cockpit')}>{t('Vue Success', 'Success lens')}</button></nav>
          <div className="spacer" />
          <div className="egress"><span className={'dot' + (mode === 'api' ? ' api' : '')} />{t(...m.egress)}</div>
          <div className="seg" role="group" aria-label="Mode">{MODES.map(x => <button key={x.id} aria-pressed={mode === x.id} onClick={() => setMode(x.id)}>{t(x.fr, x.en)}</button>)}</div>
          <div className="seg" role="group" aria-label="Langue">{['fr', 'en'].map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>
        </header>
        {isLens ? <nav className="nav sub" role="tablist">{LENS.map(([id, fr, en]) => <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}>{t(fr, en)}</button>)}</nav> : null}
        {isLens ? <div className="banner"><b>SYNTHETIC</b>{t('Client fictif, données fictives, documents fictifs. Étiquettes en cours de relecture : tous les chiffres sont provisoires.', 'Fictional client, data and documents. Labels are under review: every figure is provisional.')}</div>
          : <div className="banner"><b>{t('DÉMO', 'DEMO')}</b>{t('Cadrage : modèles Mistral déployés sur site, dans l\u2019infrastructure du client, avec ses règles et ses images de référence. Dans cette démo, l\u2019appel passe par l\u2019API Mistral depuis un aperçu cloud ; données et normes fictives.', 'Framing: Mistral models deployed on site, in the client\u2019s own stack, with its rules and its reference images. In this demo the call goes through the Mistral API from a cloud preview; data and standards are fictional.')}</div>}
        {!data ? <p className="lede">…</p> : { cockpit: <Cockpit />, qbr: <Qbr />, accueil: <Welcome />, live: <Live />, station: <Station />, triage: <Triage />, bench: <Bench />, drift: <Drift />, handover: <Handover /> }[view] || <Welcome />}
        <footer className="foot"><span>{t('Démonstration technique. Aucune donnée réelle, aucun client réel. Cet aperçu appelle l\u2019API Mistral depuis le cloud ; le déploiement cible tourne sur site.', 'Technical demonstration. No real data, no real client. This preview calls the Mistral API from the cloud; the target deployment runs on site.')}</span><span className="mono">TRACE · v0.1 · {new Date().getFullYear()}</span></footer>
      </div>
    </Ctx.Provider>
  )
}
