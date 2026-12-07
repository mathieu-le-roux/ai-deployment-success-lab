import { useEffect, useMemo, useState } from 'react'
import { tr as trFn, DEFECT, SEV, OWNER, BASIS } from './i18n.js'
import Live from './views/Live.jsx'
import Triage from './views/Triage.jsx'
import Bench from './views/Bench.jsx'
import Cockpit from './views/Cockpit.jsx'
import Qbr from './views/Qbr.jsx'
import Drift from './views/Drift.jsx'
import Handover from './views/Handover.jsx'
import { Ctx } from './ctx.js'

const MODES = [
  { id: 'api', fr: 'API Mistral', en: 'Mistral API', egress: ['Prototype · replay d\u2019appels réels', 'Prototype · replay of real calls'] },
  { id: 'site', fr: 'Sur site', en: 'On site', egress: ['Aucune donnée ne quitte le site', 'No data leaves the site'] },
  { id: 'air', fr: 'Hors réseau', en: 'Air-gapped', egress: ['0 octet sortant · modèle local', '0 outbound bytes · local model'] },
]
const VIEWS = [
  ['cockpit', 'Cockpit', 'Cockpit'],
  ['qbr', 'QBR et voix client', 'QBR and VoC'],
  ['live', 'Atelier live', 'Live lab'],
  ['triage', 'Triage NCR', 'NCR triage'],
  ['bench', 'Banc d\u2019essai', 'Eval bench'],
  ['drift', 'Dérive et mise à jour', 'Drift and update'],
  ['handover', 'Passation', 'Handover'],
]

export default function App() {
  const [lang, setLang] = useState(() => (new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr'))
  const [mode, setMode] = useState('api')
  const [view, setView] = useState(() => location.hash.slice(1) || 'cockpit')
  const [data, setData] = useState(null)
  useEffect(() => { Promise.all([fetch('data/cases.json').then(r => r.json()), fetch('data/metrics.json').then(r => r.json()), fetch('data/success.json').then(r => r.json())]).then(([c, m, s]) => setData({ cases: c.cases, metrics: m.models, success: s, labelStatus: c.label_status })) }, [])
  useEffect(() => { location.hash = view }, [view])
  const t = (fr, en) => (lang === 'fr' ? fr : en)
  const ctx = useMemo(() => ({ lang, t, tr: x => trFn(x, lang), setView, mode, data, DEFECT, SEV, OWNER, BASIS }), [lang, mode, data])
  const m = MODES.find(x => x.id === mode)
  return (
    <Ctx.Provider value={ctx}>
      <div className="app">
        <header className="top">
          <div className="brand"><i><svg width="16" height="16" viewBox="0 0 32 32"><path d="M5 22 12 13l6 5 9-11" stroke="#ff5a1f" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></i>TRACE <small>Success Lab</small></div>
          <nav className="nav" role="tablist">{VIEWS.map(([id, fr, en]) => <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}>{t(fr, en)}</button>)}</nav>
          <div className="spacer" />
          <div className="egress"><span className={'dot' + (mode === 'api' ? ' api' : '')} />{t(...m.egress)}</div>
          <div className="seg" role="group" aria-label="Mode">{MODES.map(x => <button key={x.id} aria-pressed={mode === x.id} onClick={() => setMode(x.id)}>{t(x.fr, x.en)}</button>)}</div>
          <div className="seg" role="group" aria-label="Langue">{['fr', 'en'].map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>
        </header>
        <div className="banner"><b>SYNTHETIC</b>{t('Client fictif, données fictives, documents fictifs. Étiquettes en cours de relecture : tous les chiffres sont provisoires.', 'Fictional client, data and documents. Labels are under review: every figure is provisional.')}</div>
        {!data ? <p className="lede">…</p> : { cockpit: <Cockpit />, qbr: <Qbr />, live: <Live />, triage: <Triage />, bench: <Bench />, drift: <Drift />, handover: <Handover /> }[view] || <Cockpit />}
        <footer className="foot"><span>{t('Démonstration technique. Aucune donnée réelle, aucun client réel.', 'Technical demonstration. No real data, no real client.')}</span><span className="mono">TRACE · v0.1 · {new Date().getFullYear()}</span></footer>
      </div>
    </Ctx.Provider>
  )
}
