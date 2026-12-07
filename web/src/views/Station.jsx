import { useEffect, useReducer, useRef, useState } from 'react'
import { useApp } from '../ctx.js'
import { shrink } from './Live.jsx'
import { ROLES, ROUTES, DEF, STATE, CLEAR, classify, reducer, init, toCsv } from '../andon.js'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] }
const OV = { no_nonconformity_visible: ['Rien de visible', 'Nothing visible', 'ok'], nonconformity_suspected: ['NC suspectée', 'NC suspected', 'no'], abstain: ['Abstention', 'Abstained', 'na'] }
const RATES = [['burst', 0, 'Rafale (le plus vite possible)', 'Burst (as fast as possible)'], ['500', 7200, '500 photos/h (1 toutes les 7,2 s)', '500 photos/h (one every 7.2 s)'], ['100', 36000, '100 photos/h (1 toutes les 36 s)', '100 photos/h (one every 36 s)']]
const fmt = (n, d = 1) => Number(n).toFixed(d).replace('.', ',')

export default function Station() {
  const { data, t, lang } = useApp(); const L = a => (lang === 'fr' ? a[0] : a[1])
  const [st, dispatch] = useReducer(reducer, init)
  const [, force] = useReducer(x => x + 1, 0)
  const [n, setN] = useState(24); const [conc, setConc] = useState(4); const [rate, setRate] = useState('burst'); const [mix, setMix] = useState('line'); const [actor, setActor] = useState('lead'); const [err, setErr] = useState('')
  const S = useRef({ items: [], queue: [], feedDone: true, stop: false, running: false, t0: 0, t1: 0, uploads: [], seq: 0 })
  const stopped = st.andons.some(a => a.state === 'stopped'); const stopRef = useRef(false); stopRef.current = stopped
  const fileRef = useRef(null)
  const core = data.cases.filter(c => c.variant === 'core')
  const s = S.current, items = s.items, done = items.filter(i => i.status === 'done'), fail = items.filter(i => i.status === 'error')
  const lat = done.map(i => i.lat), mlat = done.map(i => i.res.latency_s * 1000)
  const wall = ((s.running ? Date.now() : s.t1) - s.t0) / 1000 || 0
  const cost = done.reduce((a, i) => a + i.res.cost_usd, 0), meanCost = done.length ? cost / done.length : 0, meanLat = done.length ? mlat.reduce((a, b) => a + b, 0) / done.length / 1000 : 0
  const thr = wall > 0 ? done.length / wall * 3600 : 0
  const needConc = meanLat ? Math.ceil(500 / 3600 * meanLat) : 0, capConc = meanLat ? conc * 3600 / meanLat : 0
  const flagged = items.filter(i => i.andon).length
  useEffect(() => { if (!s.running) return; const k = setInterval(force, 500); return () => clearInterval(k) }, [s.running])

  async function worker() {
    while (!s.stop) {
      const it = s.queue.shift()
      if (!it) { if (s.feedDone) return; await sleep(80); continue }
      it.status = 'running'; it.t1 = performance.now(); force()
      try {
        const r = await fetch('/api/station', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(it.case_id ? { case_id: it.case_id } : { image: it.data }) })
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.note || 'http ' + r.status)
        it.res = j; it.lat = performance.now() - it.t1; it.status = 'done'
        const a = classify(j); if (a) { it.andon = true; dispatch({ type: 'raise', a, piece: it.id, img: it.src }) }
      } catch (e) { it.status = 'error'; it.msg = String(e.message || e); if (/cap|limit|par heure|per hour|budget/i.test(it.msg)) { setErr(it.msg); s.stop = true } }
      force()
    }
  }
  async function start() {
    if (s.running) return
    setErr(''); dispatch({ type: 'reset' })
    Object.assign(s, { items: [], queue: [], feedDone: false, stop: false, running: true, t0: Date.now(), t1: 0, seq: 0 })
    const interval = RATES.find(r => r[0] === rate)[1]
    const okc = core.filter(c => c.gold.defect_type === 'conforming'), bad = core.filter(c => c.gold.defect_type !== 'conforming'); const ups = s.uploads.splice(0)
    const feed = Array.from({ length: n }, (_, i) => mix === 'line' ? (Math.random() < 0.1 ? bad[Math.floor(Math.random() * bad.length)] : okc[i % okc.length]) : null); const shuf = [...core].sort(() => Math.random() - 0.5)
    const workers = Array.from({ length: conc }, () => worker())
    for (let i = 0; i < n && !s.stop; i++) {
      while (stopRef.current && !s.stop) await sleep(200) // line stopped by a human: the station camera has no new parts
      const u = ups.shift(), c = feed[i] || shuf[i % shuf.length]
      const it = { id: 'P' + String(++s.seq).padStart(4, '0'), status: 'queued', t0: performance.now(), ...(u ? { src: u, data: u, upload: true } : { src: c.image, case_id: c.id }) }
      s.items.push(it); s.queue.push(it); force()
      if (interval && i < n - 1) await sleep(interval)
    }
    s.feedDone = true; await Promise.all(workers); s.running = false; s.t1 = Date.now(); force()
  }
  async function onUp(fl) {
    try { for (const f of [...fl].slice(0, 10)) s.uploads.push(await shrink(f, 1280, 1.4e6)); force() } catch { setErr(t('Image illisible ou trop lourde.', 'Image unreadable or too large.')) }
  }
  const act = (id, a, reason) => dispatch({ type: 'act', id, act: a, actor, reason })
  const can = a => a.to.includes(actor)
  const open = st.andons.filter(a => a.state !== 'cleared')
  const dl = () => { const u = URL.createObjectURL(new Blob([toCsv(st.audit)], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = 'andon-audit-L3.csv'; a.click() }

  return (
    <main className="fade station">
      <div className="page-head"><div><h1>{t('Poste de contrôle visuel : ligne L3, panneaux de caisson de lanceur', 'Visual check station: line L3, launcher-box panels')}</h1>
        <p className="lede">{t('Chaque photo de la caméra du poste S6 est analysée par le modèle contre les règles du site. Une non-conformité suspectée, ou une abstention, déclenche un Andon vers le bon rôle. Le modèle suspecte, l’humain décide : arrêt de ligne, poursuite sous contrôle ou levée.', 'Every photo from the station S6 camera is analysed by the model against the site rules. A suspected nonconformity, or an abstention, raises an Andon to the right role. The model suspects, the human decides: line stop, continue under check, or clear.')}</p></div></div>
      <div className={'linebar ' + (stopped ? 'stop' : open.length ? 'warn' : 'run')} role="status"><b>{t('Ligne L3', 'Line L3')} : {stopped ? t('ARRÊT (décision humaine)', 'STOPPED (human decision)') : t('en marche', 'running')}</b><span>{t('Andon ouverts', 'Open Andon')} : {open.length}</span><span>{t('Photos analysées', 'Photos analysed')} : {done.length}/{items.length}</span><span>{t('Alertes', 'Alerts')} : {flagged}</span></div>
      <div className="grid live">
        <section className="card">
          <h3>{t('Flux caméra du poste S6', 'Station S6 camera feed')} <span className="tag sim-tag">{t('FLUX SIMULÉ', 'SIMULATED FEED')}</span> <span className="tag live-tag">{t('ANALYSE RÉELLE', 'LIVE ANALYSIS')}</span></h3>
          <p className="note">{t('Pas de caméra ici : le flux rejoue le jeu d’images de référence (mélangé), plus les photos que vous injectez. « Ligne réaliste » rejoue surtout les 3 images conformes du jeu (le reste vient des défauts) pour approcher un taux d’alerte de ligne ; c’est une composition simulée. Chaque image est envoyée au modèle réel, sans cache : un appel par photo.', 'No camera here: the feed replays the reference image set (shuffled), plus the photos you inject. "Realistic line" mostly replays the 3 conforming images of the set (the rest are defects) to approach a line alert rate; it is a simulated mix. Each image goes to the real model, no cache: one call per photo.')}</p>
          <div className="ctrl">
            <label>{t('Cadence', 'Pace')}<select value={rate} disabled={s.running} onChange={e => setRate(e.target.value)}>{RATES.map(r => <option key={r[0]} value={r[0]}>{lang === 'fr' ? r[2] : r[3]}</option>)}</select></label>
            <label>{t('Composition', 'Mix')}<select value={mix} disabled={s.running} onChange={e => setMix(e.target.value)}><option value="line">{t('Ligne réaliste (~10 % de défauts)', 'Realistic line (~10 % defects)')}</option><option value="ref">{t('Jeu de référence (riche en défauts)', 'Reference set (defect-rich)')}</option></select></label>
            <label>{t('Photos', 'Photos')}<select value={n} disabled={s.running} onChange={e => setN(+e.target.value)}>{[12, 24, 40, 60].map(x => <option key={x}>{x}</option>)}</select></label>
            <label>{t('Concurrence', 'Concurrency')}<select value={conc} disabled={s.running} onChange={e => setConc(+e.target.value)}>{[1, 2, 4, 6, 8].map(x => <option key={x}>{x}</option>)}</select></label>
          </div>
          <div className="livebar"><button className="livebtn" disabled={s.running} onClick={start}>{s.running ? t('Flux en cours…', 'Feed running…') : t('Démarrer le flux', 'Start feed')}</button>
            {s.running ? <button className="livebtn ghost" onClick={() => { s.stop = true; s.feedDone = true; s.queue.length = 0 }}>{t('Arrêter le flux', 'Stop feed')}</button> : null}
            <button className="livebtn ghost" onClick={() => fileRef.current.click()}>{t('Injecter des photos', 'Inject photos')}{s.uploads.length ? ' (' + s.uploads.length + ')' : ''}</button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e => onUp(e.target.files)} /></div>
          <p className="note">{t('Plafonds : 150 photos par heure et par visiteur, 400 par jour, plafond de dépense sur la clé, interrupteur d’arrêt. Une pause « ligne arrêtée » suspend l’arrivée de nouvelles pièces.', 'Limits: 150 photos per hour per visitor, 400 per day, spend cap on the key, kill switch. A "line stopped" decision pauses the arrival of new parts.')}</p>
          {err ? <p role="alert" className="livemsg">{err}</p> : null}
        </section>
        <section className="card">
          <h3>{t('Débit, latence, coût', 'Throughput, latency, cost')} <span className="tag live-tag">{t('MESURÉ', 'MEASURED')}</span></h3>
          <div className="kpis">
            <div><b>{done.length ? fmt(thr, 0) : '–'}</b><span>{t('photos/h mesurées sur ce run', 'photos/h measured in this run')}</span></div>
            <div><b>{done.length ? fmt(pct(mlat, .5) / 1000, 1) + ' s' : '–'}</b><span>{t('latence modèle p50', 'model latency p50')}</span></div>
            <div><b>{done.length ? fmt(pct(mlat, .95) / 1000, 1) + ' s' : '–'}</b><span>{t('latence modèle p95', 'model latency p95')}</span></div>
            <div><b>{done.length ? fmt(pct(lat, .95) / 1000, 1) + ' s' : '–'}</b><span>{t('bout en bout p95 (file + réseau)', 'end to end p95 (queue + network)')}</span></div>
            <div><b>{done.length ? '$' + fmt(cost, 4) : '–'}</b><span>{t('coût réel du run', 'actual cost of the run')}</span></div>
            <div><b>{s.queue.length}</b><span>{t('en file', 'queued')} · {items.filter(i => i.status === 'running').length} {t('en cours', 'in flight')} · {fail.length} {t('erreurs', 'errors')}</span></div>
          </div>
          {done.length ? <p className="note">{t('Taux d’alerte sur ce flux : ', 'Alert rate on this feed: ')}<b>{fmt(flagged / done.length * 100, 0)} %</b> {t('(Andon déclenchés / photos analysées). Ce n’est pas un taux de fausses alertes : le flux ne compte que 3 images conformes rejouées, étiquettes en cours de relecture. Sur une vraie ligne, le seuil d’alerte et les images de référence se règlent avec le client pour éviter la fatigue d’alerte.', '(Andon raised / photos analysed). It is not a false-alarm rate: the feed only has 3 conforming images replayed, labels under review. On a real line, the alert threshold and reference images are tuned with the client to avoid alert fatigue.')}</p> : null}
          <h3 style={{ marginTop: 12 }}>{t('Projection à 500 photos/h', 'Projection at 500 photos/h')} <span className="tag calc-tag">{t('CALCULÉE', 'COMPUTED')}</span></h3>
          {done.length ? <ul className="plain proj">
            <li>{t('Coût : ', 'Cost: ')}<b>${fmt(500 * meanCost, 2)}/h</b> {t('(500 × coût moyen mesuré', '(500 × measured mean cost')} ${fmt(meanCost, 5)}) · {t('soit ', 'i.e. ')}~${fmt(500 * meanCost * 8, 0)} {t('par poste de 8 h', 'per 8 h shift')}</li>
            <li>{t('Concurrence nécessaire (loi de Little) : ', 'Concurrency needed (Little’s law): ')}<b>{needConc}</b> {t('appels simultanés', 'simultaneous calls')} ({t('latence moyenne', 'mean latency')} {fmt(meanLat, 1)} s)</li>
            <li>{t('Capacité à ', 'Capacity at ')}{conc} {t('en parallèle : ', 'in parallel: ')}<b>{fmt(capConc, 0)} {t('photos/h', 'photos/h')}</b> {capConc >= 500 ? t('(suffisant pour 500/h)', '(enough for 500/h)') : t('(insuffisant pour 500/h)', '(not enough for 500/h)')}</li>
            <li className="note">{t('Mesuré : latence et coût par appel, sur ce run court. Calculé : tout ce qui est extrapolé à l’heure. Non mesuré : une heure entière à 500/h, les limites de débit de la clé à ce régime, la variabilité du réseau. Sur site, coût API remplacé par le coût du serveur d’inférence.', 'Measured: latency and cost per call, over this short run. Computed: everything extrapolated to the hour. Not measured: a full hour at 500/h, the key’s rate limits at that load, network variability. On site, API cost is replaced by the inference server cost.')}</li></ul>
            : <p className="note">{t('Lancez un flux pour mesurer.', 'Start a feed to measure.')}</p>}
        </section>
        <section className="card wide">
          <h3>{t('Photos du poste', 'Station photos')} <span className="mono">{items.length}</span></h3>
          <div className="scroll tall"><table className="rules feedtab"><thead><tr><th>{t('Pièce', 'Part')}</th><th></th><th>{t('Résultat', 'Result')}</th><th>{t('Famille suspectée', 'Suspected family')}</th><th>%</th><th>{t('Latence', 'Latency')}</th><th>Andon</th></tr></thead>
            <tbody>{[...items].reverse().slice(0, 40).map(i => { const a = st.andons.find(x => x.piece === i.id); return <tr key={i.id}><td className="mono">{i.id}{i.upload ? ' ⬆' : ''}</td><td><img className="thumb" src={i.src} alt="" /></td>
              <td>{i.status === 'done' ? <span className={'gk ' + OV[i.res.overall][2]}>{L(OV[i.res.overall])}</span> : i.status === 'error' ? <span className="gk na">{t('erreur', 'error')}</span> : <span className="mono">{i.status === 'running' ? t('analyse…', 'analysing…') : t('en file', 'queued')}</span>}</td>
              <td>{i.res ? (i.res.defect_family || '').replace('_', ' ') : ''}</td><td className="mono">{i.res ? (i.res.confidence * 100).toFixed(0) : ''}</td><td className="mono">{i.res ? fmt(i.res.latency_s, 1) + ' s' : ''}</td><td className="mono">{a ? a.id : ''}</td></tr> })}</tbody></table></div>
        </section>
        <section className="card wide">
          <h3>{t('Tableau Andon', 'Andon board')} <span className="tag sim-tag">{t('NOTIFICATIONS SIMULÉES', 'SIMULATED NOTIFICATIONS')}</span></h3>
          <div className="livebar"><label className="mono">{t('Agir en tant que : ', 'Act as: ')}<select value={actor} onChange={e => setActor(e.target.value)}>{Object.keys(ROLES).map(k => <option key={k} value={k}>{L(ROLES[k])}</option>)}</select></label>
            <span className="note" style={{ margin: 0 }}>{t('Seuls les rôles notifiés peuvent agir. Aucun message réel n’est envoyé.', 'Only notified roles can act. No real message is sent.')}</span></div>
          {!st.andons.length ? <p className="note">{t('Aucun Andon pour l’instant.', 'No Andon yet.')}</p> :
            <div className="andons">{st.andons.map(a => <div key={a.id} className={'andon ' + a.state + ((a.severity === 'critical' || a.rule === 'W-4.3') ? ' crit' : '')}>
              <img className="thumb big" src={a.img} alt="" />
              <div className="abody"><div className="ahead"><b className="mono">{a.id}</b> <span className="mono">{a.piece}</span> <span className={'gk ' + (a.state === 'cleared' ? 'ok' : a.state === 'stopped' ? 'no' : 'na')}>{L(STATE[a.state])}</span></div>
                <div className="note" style={{ margin: '2px 0' }}>{a.reason === 'abstain' ? t('Abstention', 'Abstention') : t('NC suspectée', 'NC suspected')} {a.rule ? '· ' + a.rule : ''} · {a.family.replace('_', ' ')} · {t('gravité si confirmée : ', 'severity if confirmed: ')}{a.severity} · {(a.conf * 100).toFixed(0)} %</div>
                <div className="note" style={{ margin: '2px 0' }}>{a.note}</div>
                <div className="note" style={{ margin: '2px 0' }}>{t('Notifiés : ', 'Notified: ')}{a.to.map(x => L(ROLES[x])).join(', ')} · {t('routage ', 'routing ')}{a.rules.join('+')} · {L(DEF[a.def])} · {t('accusé attendu sous ', 'ack expected within ')}{a.ack} min</div>
                <div className="abtn">
                  {a.state === 'raised' ? <button className="livebtn" disabled={!can(a)} onClick={() => act(a.id, 'ack')}>{t('Accuser réception', 'Acknowledge')}</button> : null}
                  {a.state === 'acknowledged' ? <><button className="livebtn" disabled={!can(a)} onClick={() => act(a.id, 'stop')}>{t('Arrêter la ligne', 'Stop the line')}</button><button className="livebtn ghost" disabled={!can(a)} onClick={() => act(a.id, 'cont')}>{t('Continuer sous contrôle', 'Continue under check')}</button></> : null}
                  {(a.state === 'stopped' || a.state === 'continue') ? Object.keys(CLEAR).map(k => <button key={k} className="livebtn ghost" disabled={!can(a)} onClick={() => act(a.id, 'clear', k)}>{t('Lever : ', 'Clear: ')}{L(CLEAR[k])}</button>) : null}
                  {a.state !== 'cleared' && !can(a) ? <span className="note">{t('Rôle courant non notifié.', 'Current role not notified.')}</span> : null}</div></div></div>)}</div>}
        </section>
        <section className="card wide">
          <h3>{t('Table de routage (règle et gravité vers rôle)', 'Routing table (rule and severity to role)')}</h3>
          <div className="scroll"><table className="rules"><thead><tr><th></th><th>{t('Condition', 'Condition')}</th><th>{t('Notifiés', 'Notified')}</th><th>{t('Action proposée', 'Proposed action')}</th><th>{t('Accusé sous', 'Ack within')}</th></tr></thead>
            <tbody>{ROUTES.map(r => <tr key={r.id}><td className="mono">{r.id}</td><td>{L(r.when)}</td><td>{[...r.to, 'lead'].filter((x, i, a) => a.indexOf(x) === i).map(x => L(ROLES[x])).join(', ')}</td><td>{L(DEF[r.def])}</td><td className="mono">{r.ack} min</td></tr>)}</tbody></table></div>
          <p className="note">{t('La gravité n’est connue que si une mesure la confirme : le modèle donne la gravité « si confirmée », sans la mesurer. Le chef de poste est toujours informé. Les délais d’accusé sont des valeurs de démonstration à fixer avec le client.', 'Severity is only known when a measurement confirms it: the model gives severity "if confirmed" without measuring. The station lead is always informed. Ack delays are demonstration values to set with the client.')}</p>
        </section>
        <section className="card wide">
          <h3>{t('Journal d’audit', 'Audit log')} <span className="mono">{st.audit.length}</span></h3>
          <div className="livebar"><button className="livebtn ghost" disabled={!st.audit.length} onClick={dl}>{t('Exporter en CSV', 'Export CSV')}</button><span className="note" style={{ margin: 0 }}>{t('Conservé dans cette session du navigateur seulement. Sur site : base du site, horodatage serveur, signé.', 'Kept in this browser session only. On site: site database, server timestamps, signed.')}</span></div>
          <div className="scroll tall"><table className="rules"><thead><tr><th>{t('Horodatage', 'Timestamp')}</th><th>Andon</th><th>{t('Événement', 'Event')}</th><th>{t('Acteur', 'Actor')}</th><th>{t('Détail', 'Detail')}</th></tr></thead>
            <tbody>{st.audit.slice(0, 120).map((r, i) => <tr key={i}><td className="mono">{r.ts}</td><td className="mono">{r.andon}</td><td className="mono">{r.event}</td><td>{r.actor}</td><td>{r.detail}</td></tr>)}</tbody></table></div>
        </section>
        <section className="card wide">
          <h3>{t('Ligne et pièce choisies (fictives)', 'Chosen line and part (fictional)')}</h3>
          <p className="note">{t('Ligne L3 : fabrication des panneaux de structure d’un caisson de lanceur de missiles (cadre en aluminium soudé, raidisseurs rivetés, joint de bord au mastic, revêtement de protection). Choix : une seule pièce où les 8 règles s’appliquent vraiment (soudures du cadre, revêtement et corrosion, rivets, mastic, chocs de manutention), et où un défaut non vu coûte cher en aval (étanchéité, tenue structurelle). Ordre de grandeur : environ 40 panneaux/h × 12 vues par panneau = 480 photos/h, d’où les 500 photos/h. Ces chiffres de cadence sont des hypothèses de démonstration.', 'Line L3: structural panels of a missile launcher box (welded aluminium frame, riveted stiffeners, sealed edge joint, protective coating). Why: one part where all 8 rules really apply (frame welds, coating and corrosion, rivets, sealant, handling damage) and where a missed defect is expensive downstream (sealing, structural strength). Order of magnitude: about 40 panels/h × 12 views per panel = 480 photos/h, hence 500 photos/h. These rates are demonstration assumptions.')}</p>
          <h3 style={{ marginTop: 12 }}>{t('Ce qui est réel, ce qui est simulé', 'What is live, what is simulated')}</h3>
          <ul className="plain"><li><b>{t('Réel', 'Live')}</b> : {t('chaque analyse (appel au modèle Mistral Small, sortie à schéma strict, mêmes garde-fous), la latence, le coût, la concurrence et la file mesurés dans votre navigateur.', 'each analysis (call to the Mistral Small model, strict-schema output, same guardrails), and the latency, cost, concurrency and queue measured in your browser.')}</li>
            <li><b>{t('Simulé', 'Simulated')}</b> : {t('la caméra et la ligne (flux rejoué depuis le jeu de référence), les rôles, les notifications (rien n’est envoyé), l’horloge de ligne, l’arrêt de ligne.', 'the camera and the line (feed replayed from the reference set), the roles, the notifications (nothing is sent), the line clock, the line stop.')}</li>
            <li><b>{t('Calculé', 'Computed')}</b> : {t('coût/h, concurrence nécessaire et capacité à 500/h, à partir des mesures.', 'cost/h, needed concurrency and capacity at 500/h, from the measurements.')}</li>
            <li><b>{t('Non établi', 'Not established')}</b> : {t('la justesse sur des photos de ligne réelles (les images du flux sont celles du banc d’essai, étiquettes en cours de relecture : aucun taux de détection n’est affiché).', 'accuracy on real line photos (feed images are the bench images, labels under review: no detection rate is shown).')}</li></ul>
        </section>
      </div>
    </main>
  )
}
