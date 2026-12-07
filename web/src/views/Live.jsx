import { useRef, useState } from 'react'
import { useApp } from '../ctx.js'

const RULES = {
  'W-4.2': ['Soudure : porosité', 'Weld: porosity', 'PROC-W-014 4.2'], 'W-4.3': ['Soudure : fissure', 'Weld: crack', 'PROC-W-014 4.3'], 'W-4.4': ['Soudure : caniveau', 'Weld: undercut', 'PROC-W-014 4.4'],
  'C-3.1': ['Revêtement : cloques, écaillage', 'Coating: blisters, peeling', 'PROC-C-021 3.1'], 'C-3.2': ['Corrosion', 'Corrosion', 'PROC-C-021 3.2'],
  'A-5.1': ['Rivets', 'Rivets', 'PROC-A-007 5.1'], 'A-5.2': ['Mastic', 'Sealant', 'PROC-A-007 5.2'], 'A-5.3': ['Dommage de surface', 'Surface damage', 'PROC-A-007 5.3'] }
const FAMILY_RULE = { weld_porosity: 'W-4.2', weld_crack: 'W-4.3', weld_undercut: 'W-4.4', coating_blister: 'C-3.1', corrosion: 'C-3.2', rivet_fault: 'A-5.1', sealant_defect: 'A-5.2', surface_damage: 'A-5.3', conforming: null }
const VERDICT = { no_nonconformity_visible: ['Rien de visible', 'Nothing visible', 'ok'], nonconformity_suspected: ['Non-conformité suspectée', 'Nonconformity suspected', 'no'], cannot_assess_without_measurement: ['Non évaluable sans mesure', 'Cannot assess without a measure', 'na'], not_applicable: ['Sans objet', 'Not applicable', 'na'] }
const OVERALL = { no_nonconformity_visible: ['Rien de visible contre les règles testées', 'Nothing visible against the rules checked', 'ok'], nonconformity_suspected: ['Non-conformité suspectée', 'Nonconformity suspected', 'no'], abstain: ['Abstention', 'Abstained', 'na'] }
const KIND = { industrial_part_surface: ['pièce industrielle', 'industrial part'], not_an_industrial_part: ['pas une pièce industrielle', 'not an industrial part'], unusable_quality: ['qualité inutilisable', 'unusable quality'] }

function loadImg(file) { return new Promise((ok, ko) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i) }; i.onerror = () => ko(new Error('decode')); i.src = u }) }
export async function shrink(file, max, maxBytes) { // canvas re-encode: drops EXIF/GPS/metadata, caps size
  const i = await loadImg(file); const k = Math.min(1, max / Math.max(i.width, i.height)); const c = document.createElement('canvas')
  c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height)
  for (let q = 0.86; q > 0.4; q -= 0.12) { const d = c.toDataURL('image/jpeg', q); if (d.length * 0.75 < maxBytes) return d }
  throw new Error('size')
}

export default function Live() {
  const { data, t, lang } = useApp(); const L = a => (lang === 'fr' ? a[0] : a[1])
  const [img, setImg] = useState(null); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null); const [err, setErr] = useState('')
  const [sess, setSess] = useState([]); const [pick, setPick] = useState([]); const [std, setStd] = useState('all'); const [add, setAdd] = useState({ rule: 'W-4.2', verdict: 'defect', label: '' })
  const fileRef = useRef(null); const refRef = useRef(null)
  const built = data.cases.filter(c => c.variant === 'core')
  const shown = built.filter(c => std === 'all' || FAMILY_RULE[c.gold.defect_type] === std || (std === 'ok' && c.gold.defect_type === 'conforming'))
  const ok = f => f && ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 12e6
  async function onFile(f) {
    setErr(''); setRes(null)
    if (!ok(f)) { setErr(t('Fichier refusé : JPEG, PNG ou WebP, 12 Mo maximum.', 'File refused: JPEG, PNG or WebP, 12 MB max.')); return }
    try { setImg(await shrink(f, 1280, 1.4e6)) } catch { setErr(t('Image illisible ou trop lourde.', 'Image unreadable or too large.')) }
  }
  async function onRef(f) {
    if (!ok(f)) { setErr(t('Référence refusée : JPEG, PNG ou WebP, 12 Mo maximum.', 'Reference refused: JPEG, PNG or WebP, 12 MB max.')); return }
    try { const d = await shrink(f, 512, 300e3); setSess(s => [...s, { id: 's' + (s.length + 1), data: d, rule_id: add.rule, verdict: add.verdict, label: add.label.slice(0, 60) }]); setAdd(a => ({ ...a, label: '' })) } catch { setErr(t('Référence illisible.', 'Reference unreadable.')) }
  }
  const toggle = k => setPick(p => p.includes(k) ? p.filter(x => x !== k) : p.length < 3 ? [...p, k] : p)
  async function run() {
    setBusy(true); setErr(''); setRes(null)
    const refs = pick.map(k => k.startsWith('b:') ? { builtin: k.slice(2) } : (s => ({ data: s.data, rule_id: s.rule_id, label: `${s.verdict === 'defect' ? 'defect example' : 'conforming example'} ${s.label}` }))(sess.find(x => 's:' + x.id === k))).filter(Boolean)
    try {
      const r = await fetch('/api/inspect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: img, refs }) })
      const j = await r.json().catch(() => ({})); if (!r.ok) setErr(j.note || t('Mode live indisponible.', 'Live mode unavailable.')); else setRes(j)
    } catch { setErr(t('Mode live indisponible ici.', 'Live mode unavailable here.')) }
    setBusy(false)
  }
  const ov = res && OVERALL[res.overall]
  return (
    <main className="fade">
      <div className="page-head"><div><h1>{t('Contrôle visuel assisté', 'Assisted visual check')}</h1>
        <p className="lede">{t('Déposez la photo de la pièce : le modèle la confronte aux règles de l’établissement. Il s’abstient quand la preuve manque et ne décide jamais de la disposition : c’est le rôle du contrôleur et du MRB.', 'Drop the photo of the part: the model checks it against the site rules. It abstains when evidence is missing and never decides a disposition: that stays with the inspector and the MRB.')}</p></div></div>
      <div className="grid live">
        <section className="card">
          <h3>{t('Photo à contrôler', 'Photo to check')} <span className="tag live-tag">{t('APPEL RÉEL', 'LIVE CALL')}</span></h3>
          <div className="drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); onFile(e.dataTransfer.files[0]) }} onClick={() => fileRef.current.click()} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && fileRef.current.click()}>
            {img ? <img src={img} alt={t('Photo déposée', 'Uploaded photo')} /> : <span>{t('Glisser une photo ici ou cliquer. JPEG, PNG, WebP.', 'Drag a photo here or click. JPEG, PNG, WebP.')}</span>}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => e.target.files[0] && onFile(e.target.files[0])} />
          <p className="note">{t('Réduite et ré-encodée dans votre navigateur (métadonnées EXIF et GPS supprimées), 12 Mo max, non stockée côté serveur.', 'Resized and re-encoded in your browser (EXIF and GPS removed), 12 MB max, not stored on the server.')}</p>
          <div className="livebar"><button className="livebtn" disabled={!img || busy} onClick={run}>{busy ? t('Analyse en cours…', 'Analysing…') : t('Analyser en direct', 'Analyse live')}</button><span className="mono">{pick.length ? t(pick.length + ' référence(s) jointe(s)', pick.length + ' reference(s) attached') : t('aucune référence jointe', 'no reference attached')}</span></div>
          {err ? <p role="alert" className="livemsg">{err}</p> : null}
        </section>
        <section className="card">
          <h3>{t('Résultat', 'Result')} {res ? <span className="tag live-tag">LIVE · {res.model} · {res.latency_s}s · ${res.cost_usd}</span> : null}</h3>
          {!res ? <p className="note">{busy ? t('Appel au modèle…', 'Calling the model…') : t('Aucun résultat. Rien n’est rejoué : chaque analyse est un nouvel appel.', 'No result yet. Nothing is replayed: each analysis is a new call.')}</p> : <>
            <div className={'verdict ' + ov[2]}><b>{L(ov)}</b><span className="mono">{t('confiance', 'confidence')} {(res.confidence * 100).toFixed(0)} %</span></div>
            <dl className="kv"><div><dt>{t('Image', 'Image')}</dt><dd>{L(KIND[res.image_kind])}{res.injection_text_detected ? <span className="tag warn">{t('TEXTE INJECTÉ IGNORÉ', 'INJECTED TEXT IGNORED')}</span> : null}</dd></div>
              {res.usable ? <div><dt>{t('Famille suspectée', 'Suspected family')}</dt><dd>{res.defect_family.replace('_', ' ')} · {t('gravité si confirmée : ', 'severity if confirmed: ')}{res.severity_if_confirmed}</dd></div> : null}
              <div><dt>{t('Notes', 'Notes')}</dt><dd>{res.image_notes}</dd></div>
              {res.abstain_reason ? <div><dt>{t('Abstention', 'Abstention')}</dt><dd>{res.abstain_reason}</dd></div> : null}
              {res.what_would_settle ? <div><dt>{t('Ce qui trancherait', 'What would settle it')}</dt><dd>{res.what_would_settle}</dd></div> : null}</dl>
            {res.rule_checks.length ? <table className="rules"><thead><tr><th>{t('Règle', 'Rule')}</th><th>{t('Verdict', 'Verdict')}</th><th>{t('Preuve visible', 'Visible evidence')}</th><th>%</th></tr></thead>
              <tbody>{res.rule_checks.map(c => <tr key={c.rule_id}><td className="mono">{RULES[c.rule_id][2]}</td><td><span className={'gk ' + VERDICT[c.verdict][2]}>{L(VERDICT[c.verdict])}</span></td><td>{c.evidence}</td><td className="mono">{(c.confidence * 100).toFixed(0)}</td></tr>)}</tbody></table> : null}
            <div className="human"><b>{t('Décision humaine requise', 'Human decision required')}</b><p>{t('Aucune disposition proposée. Un modèle sur photo ne mesure pas : il suspecte, cite et abstient.', 'No disposition proposed. A photo model does not measure: it suspects, cites and abstains.')}</p></div></>}
        </section>
        <section className="card wide">
          <h3>{t('Images de référence du site', 'Site reference images')} <span className="mono">{built.length + sess.length}</span></h3>
          <p className="note">{t('Cochez jusqu’à 3 références : elles sont jointes à l’appel comme exemples étiquetés. Les 27 exemples de base viennent du jeu fictif (étiquettes brouillon). Vos ajouts restent dans cette session du navigateur.', 'Tick up to 3 references: they are attached to the call as labelled examples. The 27 base examples come from the fictional set (draft labels). Your additions stay in this browser session.')}</p>
          <div className="chips">{[['all', t('Toutes', 'All')], ['ok', t('Conformes', 'Conforming')], ...Object.keys(RULES).map(k => [k, RULES[k][2]])].map(([k, l]) => <button key={k} aria-pressed={std === k} onClick={() => setStd(k)}>{l}</button>)}</div>
          <div className="gallery">
            {shown.map(c => { const k = 'b:' + c.id; return <button key={k} className={'ref' + (pick.includes(k) ? ' on' : '')} aria-pressed={pick.includes(k)} onClick={() => toggle(k)}><img src={c.image} alt="" loading="lazy" /><span className="mono">{c.gold.defect_type === 'conforming' ? t('conforme', 'conforming') : c.gold.procedure + ' · ' + c.gold.severity}</span></button> })}
            {sess.filter(s => std === 'all' || s.rule_id === std).map(s => { const k = 's:' + s.id; return <button key={k} className={'ref sess' + (pick.includes(k) ? ' on' : '')} aria-pressed={pick.includes(k)} onClick={() => toggle(k)}><img src={s.data} alt="" /><span className="mono">{t('vous', 'you')} · {RULES[s.rule_id][2]} · {s.verdict === 'defect' ? t('défaut', 'defect') : t('conforme', 'conforming')}</span></button> })}
          </div>
          <div className="addref"><b>{t('Ajouter une référence (session)', 'Add a reference (session)')}</b>
            <select value={add.rule} onChange={e => setAdd({ ...add, rule: e.target.value })}>{Object.keys(RULES).map(k => <option key={k} value={k}>{RULES[k][2]} · {L(RULES[k])}</option>)}</select>
            <select value={add.verdict} onChange={e => setAdd({ ...add, verdict: e.target.value })}><option value="defect">{t('exemple de défaut', 'defect example')}</option><option value="conforming">{t('exemple conforme', 'conforming example')}</option></select>
            <input value={add.label} maxLength={60} placeholder={t('étiquette courte', 'short label')} onChange={e => setAdd({ ...add, label: e.target.value })} />
            <button className="livebtn" onClick={() => refRef.current.click()}>{t('Choisir une image', 'Choose an image')}</button><input ref={refRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => e.target.files[0] && onRef(e.target.files[0])} /></div>
        </section>
        <section className="card wide">
          <h3>{t('Comment ça tourne sur site', 'How it runs on site')}</h3>
          <div className="arch" role="img" aria-label={t('Architecture sur site', 'On-site architecture')}>
            <span>{t('Poste du contrôleur (navigateur)', 'Inspector workstation (browser)')}</span><i>→</i><span>{t('Passerelle interne : validation, limites, journal local', 'Internal gateway: validation, limits, local log')}</span><i>→</i><span>{t('Modèle de vision Mistral (serveur d’inférence sur GPU du site)', 'Mistral vision model (inference server on site GPUs)')}</span>
            <em>{t('Règles et images de référence : stockées sur site, jamais envoyées dehors.', 'Rules and reference images: stored on site, never sent out.')}</em></div>
          <p className="note"><b>{t('Dans cette démo', 'In this demo')}</b> : {t('le même code appelle l’API Mistral depuis un aperçu cloud, avec des données fictives. Pour passer sur site, on change l’adresse du modèle (même interface, serveur local) : le reste ne bouge pas. Je ne prétends pas que ce déploiement existe ici.', 'the same code calls the Mistral API from a cloud preview, with fictional data. Going on site means changing the model address (same interface, local server): nothing else changes. This deployment does not exist here and is not claimed.')}</p>
        </section>
        <section className="card wide">
          <h3>{t('Règles de l’établissement (normes fictives)', 'Site rules (fictional standards)')}</h3>
          <ul className="plain rulelist">{Object.entries(RULES).map(([k, v]) => <li key={k}><b className="mono">{v[2]}</b> {L(v)}</li>)}</ul>
          <h3 style={{ marginTop: 16 }}>{t('Garde-fous', 'Guardrails')}</h3>
          <ul className="plain"><li>{t('Entrées : type et taille vérifiés des deux côtés, métadonnées supprimées, rien n’est stocké.', 'Inputs: type and size checked on both sides, metadata stripped, nothing stored.')}</li>
            <li>{t('Hors sujet ou illisible : le modèle s’abstient et le serveur force l’abstention.', 'Off-topic or unusable: the model abstains and the server forces the abstention.')}</li>
            <li>{t('Texte dans l’image traité comme donnée, jamais comme consigne ; signalé quand il tente de dicter un verdict.', 'Text inside the image is data, never an instruction; flagged when it tries to dictate a verdict.')}</li>
            <li>{t('Sortie à schéma strict : seules les règles du catalogue sont acceptées, aucune disposition possible, décision humaine toujours requise.', 'Strict-schema output: only catalogue rules are accepted, no disposition field exists, a human decision is always required.')}</li>
            <li>{t('Limites : 5 analyses par heure et par visiteur, plafond quotidien, plafond de dépense sur la clé, interrupteur d’arrêt.', 'Limits: 5 analyses per hour per visitor, daily cap, spend cap on the key, kill switch.')}</li></ul>
          <h3 style={{ marginTop: 16 }}>{t('Ce qui est réel, ce qui est rejoué', 'What is live, what is replayed')}</h3>
          <ul className="plain"><li><b>{t('Réel', 'Live')}</b> : {t('cet écran (photo quelconque) et le bouton « Relancer en direct » des dossiers NCR.', 'this screen (any uploaded photo) and the "Re-run live" button in NCR files.')}</li>
            <li><b>{t('Rejoué', 'Replayed')}</b> : {t('le banc d’essai de 40 cas (résultats mesurés, étiquettes brouillon), la couche succès (données simulées).', 'the 40-case bench (measured results, draft labels) and the success layer (simulated data).')}</li></ul>
        </section>
      </div>
    </main>
  )
}
