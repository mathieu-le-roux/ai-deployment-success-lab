import { useEffect, useReducer, useRef, useState } from 'react'
import { useApp } from '../ctx.js'
import { ROLES, DEF, STATE, CLEAR, classify, reducer, init } from '../andon.js'

const OV = { no_nonconformity_visible: ['Rien de visible contre les règles testées', 'Nothing visible against the rules checked', 'ok'], nonconformity_suspected: ['Non-conformité suspectée', 'Nonconformity suspected', 'no'], abstain: ['Abstention (preuve insuffisante)', 'Abstained (insufficient evidence)', 'na'] }
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0 }
const fmt = (n, d = 1) => Number(n).toFixed(d).replace('.', ',')
async function call(case_id) {
  const r = await fetch('/api/station', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ case_id }) })
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.note || 'indisponible'); return j
}

export function Arch() {
  const { t } = useApp()
  return (
    <div className="archx" role="img" aria-label={t('Architecture sur site', 'On-site architecture')}>
      <div className="site"><div className="sitelabel">{t('Réseau du client, sur site : aucune donnée ne sort (option hors réseau)', 'Client network, on site: no data leaves (air-gapped option)')}</div>
        <div className="flow">
          <div className="node"><b>{t('1. Caméra du poste S6', '1. Station S6 camera')}</b><span>{t('photo de chaque pièce', 'photo of each part')}</span></div><i>→</i>
          <div className="node"><b>{t('2. Passerelle interne', '2. Internal gateway')}</b><span>{t('contrôle des entrées, file d’attente, concurrence, limites', 'input checks, queue, concurrency, limits')}</span></div><i>→</i>
          <div className="node key"><b>{t('3. Modèle de vision Mistral', '3. Mistral vision model')}</b><span>{t('sur serveur d’inférence GPU du site ; sortie JSON à schéma strict', 'on a site GPU inference server; strict-schema JSON output')}</span></div><i>→</i>
          <div className="node"><b>{t('4. Routage Andon', '4. Andon routing')}</b><span>{t('selon règle et gravité', 'by rule and severity')}</span></div><i>→</i>
          <div className="node human"><b>{t('5. Humain décide', '5. Human decides')}</b><span>{t('chef de poste, ingénieur qualité, MRB : arrêt, poursuite sous contrôle, levée', 'station lead, quality engineer, MRB: stop, continue under check, clear')}</span></div>
        </div>
        <div className="store"><div><b>{t('Stockés sur site', 'Stored on site')}</b><span>{t('règles du client · images de référence · journal d’audit', 'client rules · reference images · audit log')}</span></div><div><b>{t('Garde-fous', 'Guardrails')}</b><span>{t('hors-sujet = abstention · texte dans l’image = donnée · jamais de décision automatique', 'off-topic = abstain · text in the image = data · never an automatic decision')}</span></div></div>
      </div>
      <div className="demo-note"><b>{t('Dans cette démo', 'In this demo')}</b> {t('l’étape 3 est l’API Mistral dans le cloud (même interface, autre adresse) ; la caméra, les rôles et les notifications sont simulés. Le déploiement sur site est montré comme cible, il n’existe pas ici.', 'step 3 is the Mistral API in the cloud (same interface, different address); the camera, roles and notifications are simulated. The on-site deployment is shown as the target, it does not exist here.')}</div>
    </div>
  )
}

function Tour({ onClose }) {
  const { data, t, lang, setView } = useApp(); const L = a => (lang === 'fr' ? a[0] : a[1])
  const [step, setStep] = useState(0); const [sample, setSample] = useState(null); const [res, setRes] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const root = useRef(null); useEffect(() => { root.current && root.current.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [])
  const [st, dispatch] = useReducer(reducer, init); const [bench, setBench] = useState(null)
  const core = data.cases.filter(c => c.variant === 'core')
  const samples = ['case12', 'case04', 'case26'].map((id, i) => ({ c: core.find(c => c.id === id), n: 'ABC'[i] })).filter(x => x.c)
  const andon = st.andons[0], actor = andon && andon.to[0]
  async function pick(c) {
    setSample(c); setRes(null); setErr(''); setBusy(true); dispatch({ type: 'reset' })
    try { const j = await call(c.id); setRes(j); const a = classify(j); if (a) dispatch({ type: 'raise', a, piece: 'P0001', img: c.image }) } catch (e) { setErr(String(e.message)) }
    setBusy(false)
  }
  async function runBench() {
    setBusy(true); setErr(''); const ids = [...core].sort(() => Math.random() - 0.5).slice(0, 12).map(c => c.id), out = []; const t0 = performance.now(); let k = 0
    await Promise.all(Array.from({ length: 4 }, async () => { while (k < ids.length) { const id = ids[k++]; try { out.push(await call(id)) } catch (e) { setErr(String(e.message)) } } }))
    setBench({ n: out.length, wall: (performance.now() - t0) / 1000, lat: out.map(o => o.latency_s), cost: out.reduce((a, o) => a + o.cost_usd, 0) }); setBusy(false)
  }
  const TITLES = [['1. Une photo arrive du poste', '1. A photo arrives from the station'], ['2. Un Andon part vers le bon rôle', '2. An Andon goes to the right role'], ['3. Et à 500 photos par heure ?', '3. And at 500 photos per hour?'], ['4. Comment ça tourne sur site', '4. How it runs on site'], ['5. À vous', '5. Your turn']]
  const canNext = step === 0 ? !!res : step === 2 ? !!bench : true
  return (
    <section className="card tour" aria-live="polite" ref={root}>
      <div className="tourhead"><b>{t('Démo guidée', 'Guided demo')} · {step + 1}/5</b><button className="livebtn ghost" onClick={onClose}>{t('Fermer', 'Close')}</button></div>
      <h3>{L(TITLES[step])}</h3>
      {step === 0 ? <>
        <p className="note">{t('Choisissez une photo d’échantillon (pièces fictives). Elle est envoyée au vrai modèle, qui la compare aux règles du site.', 'Pick a sample photo (fictional parts). It is sent to the real model, which checks it against the site rules.')}</p>
        <div className="samples">{samples.map(x => <button key={x.c.id} className={'ref' + (sample && sample.id === x.c.id ? ' on' : '')} disabled={busy} onClick={() => pick(x.c)}><img src={x.c.image} alt="" /><span className="mono">{t('Échantillon ', 'Sample ')}{x.n}</span></button>)}</div>
        <p className="note">{t('Échantillons choisis pour que le parcours soit lisible, pas représentatifs : la justesse n’est pas établie (voir les limites plus bas).', 'Samples picked to keep the walkthrough readable, not representative: accuracy is not established (see limits below).')}</p>
        {busy ? <p className="note">{t('Analyse en cours (appel réel, 3 à 5 s)…', 'Analysing (live call, 3 to 5 s)…')}</p> : null}
        {res ? <><div className={'verdict ' + OV[res.overall][2]}><b>{L(OV[res.overall])}</b><span className="mono">{t('confiance', 'confidence')} {(res.confidence * 100).toFixed(0)} % · {res.latency_s} s</span></div>
          <ul className="plain">{(res.rule_checks.length ? res.rule_checks : []).slice(0, 3).map(c => <li key={c.rule_id}><b className="mono">{c.rule_id}</b> {c.verdict === 'nonconformity_suspected' ? t('(suspecté) ', '(suspected) ') : ''}{c.evidence}</li>)}{res.abstain_reason ? <li>{res.abstain_reason}</li> : null}</ul>
          <p className="note"><b>{t('Le modèle suspecte, cite la règle et s’abstient quand la preuve manque. Il ne décide jamais.', 'The model suspects, cites the rule and abstains when evidence is missing. It never decides.')}</b></p></> : null}</> : null}
      {step === 1 ? (!res ? <p className="note">{t('Revenez à l’étape 1 et choisissez un échantillon.', 'Go back to step 1 and pick a sample.')}</p> : !andon ? <p className="note">{t('Rien de visible sur cet échantillon : pas d’Andon, la pièce suit son cours. Revenez à l’étape 1 et essayez un autre échantillon pour voir un Andon.', 'Nothing visible on this sample: no Andon, the part moves on. Go back to step 1 and try another sample.')}</p> : <>
        <p className="note">{t('Non-conformité suspectée : un Andon est déclenché automatiquement et routé selon la règle et la gravité. Notifications simulées, rien n’est envoyé.', 'Nonconformity suspected: an Andon is raised automatically and routed by rule and severity. Notifications are simulated, nothing is sent.')}</p>
        <div className={'andon ' + andon.state}><div className="abody"><div className="ahead"><b className="mono">{andon.id}</b> <span className={'gk ' + (andon.state === 'cleared' ? 'ok' : andon.state === 'stopped' ? 'no' : 'na')}>{L(STATE[andon.state])}</span></div>
          <div className="note" style={{ margin: '4px 0' }}>{t('Notifiés : ', 'Notified: ')}<b>{andon.to.map(x => L(ROLES[x])).join(', ')}</b> · {L(DEF[andon.def])} · {t('accusé attendu sous ', 'ack within ')}{andon.ack} min</div>
          <div className="note" style={{ margin: '4px 0' }}>{t('Agir en tant que ', 'Acting as ')}{L(ROLES[actor])} {t('(simulé) :', '(simulated):')}</div>
          <div className="abtn">
            {andon.state === 'raised' ? <button className="livebtn" onClick={() => dispatch({ type: 'act', id: andon.id, act: 'ack', actor })}>{t('Accuser réception', 'Acknowledge')}</button> : null}
            {andon.state === 'acknowledged' ? <><button className="livebtn" onClick={() => dispatch({ type: 'act', id: andon.id, act: 'stop', actor })}>{t('Arrêter la ligne', 'Stop the line')}</button><button className="livebtn ghost" onClick={() => dispatch({ type: 'act', id: andon.id, act: 'cont', actor })}>{t('Continuer sous contrôle', 'Continue under check')}</button></> : null}
            {(andon.state === 'stopped' || andon.state === 'continue') ? <button className="livebtn ghost" onClick={() => dispatch({ type: 'act', id: andon.id, act: 'clear', actor, reason: 'confirmed' })}>{t('Lever : ', 'Clear: ')}{L(CLEAR.confirmed)}</button> : null}
            {andon.state === 'cleared' ? <span className="note">{t('Levé par un humain. Chaque pas est dans le journal d’audit :', 'Cleared by a human. Every step is in the audit log:')}</span> : null}</div></div></div>
        <ul className="plain mono audit">{st.audit.slice(0, 6).map((r, i) => <li key={i}>{r.ts.slice(11)} · {r.event} · {r.actor}</li>)}</ul></>) : null}
      {step === 2 ? <>
        <p className="note">{t('Une vraie ligne envoie des centaines de photos par heure. Cliquez : 12 photos partent en parallèle (4 à la fois) vers le vrai modèle, on mesure.', 'A real line sends hundreds of photos per hour. Click: 12 photos go to the real model in parallel (4 at a time), and we measure.')}</p>
        <div className="livebar"><button className="livebtn" disabled={busy} onClick={runBench}>{busy ? t('Mesure en cours…', 'Measuring…') : t('Lancer 12 photos', 'Run 12 photos')}</button></div>
        {bench ? <><div className="kpis"><div><b>{bench.n}</b><span>{t('photos analysées', 'photos analysed')}</span></div><div><b>{fmt(bench.n / bench.wall * 3600, 0)}</b><span>{t('photos/h mesurées', 'photos/h measured')}</span></div><div><b>{fmt(pct(bench.lat, .5))} s</b><span>{t('latence par photo (p50)', 'latency per photo (p50)')}</span></div></div>
          <p className="note"><b>{t('Mesuré', 'Measured')}</b> : ${fmt(bench.cost, 4)} {t('pour', 'for')} {bench.n} {t('photos', 'photos')}. <b>{t('Calculé', 'Computed')}</b> : {t('à 500 photos/h, environ', 'at 500 photos/h, about')} ${fmt(500 * bench.cost / bench.n, 2)}/h {t('et une seule photo en vol suffit (3,8 s par photo). Non mesuré : une heure entière.', 'and a single photo in flight is enough (3.8 s per photo). Not measured: a full hour.')}</p></> : null}</> : null}
      {step === 3 ? <Arch /> : null}
      {step === 4 ? <><p>{t('Vous avez vu : une photo, une règle citée, un Andon routé, un humain qui décide, une mesure de cadence, une architecture sur site. Prolongez avec le poste complet (flux de photos, tableau Andon, journal d’audit) ou avec vos propres photos.', 'You saw: a photo, a cited rule, a routed Andon, a human deciding, a throughput measure, an on-site architecture. Go further with the full station (photo stream, Andon board, audit log) or with your own photos.')}</p>
        <div className="livebar"><button className="livebtn" onClick={() => setView('station')}>{t('Ouvrir le poste de la ligne L3', 'Open the line L3 station')}</button><button className="livebtn ghost" onClick={() => setView('live')}>{t('Essayer avec ma photo', 'Try my own photo')}</button></div></> : null}
      {err ? <p role="alert" className="livemsg">{err}</p> : null}
      <div className="livebar tournav"><button className="livebtn ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>{t('Précédent', 'Back')}</button>{step < 4 ? <button className="livebtn" disabled={!canNext || busy} onClick={() => setStep(step + 1)}>{t('Suivant', 'Next')}</button> : null}</div>
    </section>
  )
}

export default function Welcome() {
  const { t, setView } = useApp(); const [tour, setTour] = useState(false)
  return (
    <main className="fade welcome">
      <section className="card intro">
        <h1>{t('Contrôle visuel assisté sur une ligne de défense : cas d’usage Mistral sur site', 'Assisted visual inspection on a defence line: Mistral on-site use case')}</h1>
        <ul className="plain big">
          <li><b>{t('Quoi', 'What')}</b> : {t('sur la ligne L3 (panneaux de caisson de lanceur de missiles, client fictif), une caméra photographie chaque pièce. Un modèle de vision Mistral, déployé sur site dans l’infrastructure du client, la compare aux règles et aux images de référence du client.', 'on line L3 (launcher-box panels, fictional client), a camera photographs each part. A Mistral vision model, deployed on site in the client’s own infrastructure, checks it against the client’s rules and reference images.')}</li>
          <li><b>{t('Résultat', 'Outcome')}</b> : {t('si une non-conformité est suspectée, un Andon part automatiquement vers le bon rôle (chef de poste, ingénieur qualité, MRB). Le modèle suspecte, l’humain décide.', 'if a nonconformity is suspected, an Andon is automatically raised to the right role (station lead, quality engineer, MRB). The model suspects, the human decides.')}</li>
          <li><b>{t('Ce que c’est', 'What this is')}</b> : {t('un prototype réel (vrais appels au modèle, vraies mesures), avec client, données et normes fictifs. Préparé par Mathieu Le Roux pour illustrer ce type de déploiement.', 'a working prototype (real model calls, real measurements) with a fictional client, data and standards. Prepared by Mathieu Le Roux to illustrate this type of deployment.')}</li>
        </ul>
        <div className="livebar cta"><button className="livebtn big" onClick={() => setTour(true)}>{t('Lancer la démo guidée (60 à 90 s)', 'Start the guided demo (60 to 90 s)')}</button><button className="livebtn ghost big" onClick={() => setView('station')}>{t('Ouvrir directement le poste L3', 'Open the L3 station directly')}</button></div>
      </section>
      {tour ? <Tour onClose={() => setTour(false)} /> : null}
      <section className="card">
        <h3>{t('Ce que ça démontre', 'What this demonstrates')}</h3>
        <div className="demo3">
          <div><h4>{t('Comprendre le déploiement', 'Understanding the deployment')}</h4><ul className="plain"><li>{t('Sur site, dans la stack du client', 'On site, in the client’s stack')}</li><li>{t('Option hors réseau : aucun octet sortant', 'Air-gapped option: no outbound bytes')}</li><li>{t('Les données, règles et images de référence restent chez le client', 'Data, rules and reference images stay with the client')}</li><li>{t('Garde-fous : abstention, entrées validées, texte dans l’image traité comme donnée', 'Guardrails: abstention, validated inputs, text in the image treated as data')}</li><li>{t('Humain dans la boucle : aucune décision automatique', 'Human in the loop: no automatic decision')}</li></ul></div>
          <div><h4>{t('Savoir brancher la technique', 'Knowing how to plug it in')}</h4><ul className="plain"><li>{t('API de vision, un appel par image', 'Vision API, one call per image')}</li><li>{t('Sortie JSON à schéma strict, règles validées côté serveur', 'Strict-schema JSON output, rules validated server side')}</li><li>{t('File d’attente et concurrence, débit, latence et coût mesurés', 'Queue and concurrency, throughput, latency and cost measured')}</li><li>{t('Routage Andon par règle et gravité, cycle de vie complet', 'Andon routing by rule and severity, full lifecycle')}</li><li>{t('Journal d’audit exportable', 'Exportable audit log')}</li></ul></div>
          <div><h4>{t('Limites, dites franchement', 'Limits, stated plainly')}</h4><ul className="plain"><li>{t('La démo appelle l’API Mistral dans le cloud : pas de vrai déploiement sur site', 'The demo calls the Mistral API in the cloud: no real on-site deployment')}</li><li>{t('Images, normes et client fictifs', 'Fictional images, standards and client')}</li><li>{t('Justesse non établie (étiquettes en relecture) : aucun taux de détection affiché', 'Accuracy not established (labels under review): no detection rate shown')}</li><li>{t('Caméra, rôles et notifications simulés', 'Camera, roles and notifications simulated')}</li></ul></div>
        </div>
      </section>
      <section className="card"><h3>{t('Architecture sur site, en une page', 'On-site architecture on one page')}</h3><Arch /></section>
    </main>
  )
}
