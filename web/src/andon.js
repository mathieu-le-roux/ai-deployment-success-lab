// Andon routing table and lifecycle (SIMULATED: no message is sent anywhere). The model only suspects; humans decide.
export const ROLES = {
  lead: ['Chef de poste', 'Station lead'], qe: ['Ingénieur qualité', 'Quality engineer'], mrb: ['MRB (revue des non-conformités)', 'MRB (material review board)'], sec: ['Responsable sécurité SI', 'IT security officer'],
}
export const FAMILY_RULE = { weld_porosity: 'W-4.2', weld_crack: 'W-4.3', weld_undercut: 'W-4.4', coating_blister: 'C-3.1', corrosion: 'C-3.2', rivet_fault: 'A-5.1', sealant_defect: 'A-5.2', surface_damage: 'A-5.3' }
// order matters: first match wins for the primary row
export const ROUTES = [
  { id: 'R1', when: ['Fissure de soudure (W-4.3), quelle que soit la gravité', 'Weld crack (W-4.3), any severity'], match: a => a.rule === 'W-4.3', to: ['qe', 'mrb'], def: 'stop', ack: 5 },
  { id: 'R2', when: ['Gravité critique si confirmée (toute règle)', 'Critical severity if confirmed (any rule)'], match: a => a.severity === 'critical', to: ['qe', 'mrb'], def: 'stop', ack: 5 },
  { id: 'R3', when: ['Soudure : porosité, caniveau (W-4.2, W-4.4)', 'Weld: porosity, undercut (W-4.2, W-4.4)'], match: a => ['W-4.2', 'W-4.4'].includes(a.rule), to: ['qe'], def: 'continue', ack: 15 },
  { id: 'R4', when: ['Revêtement, corrosion (C-3.1, C-3.2)', 'Coating, corrosion (C-3.1, C-3.2)'], match: a => ['C-3.1', 'C-3.2'].includes(a.rule), to: ['qe'], def: 'continue', ack: 15 },
  { id: 'R5', when: ['Rivets, mastic, dommage de surface (A-5.1 à A-5.3)', 'Rivets, sealant, surface damage (A-5.1 to A-5.3)'], match: a => ['A-5.1', 'A-5.2', 'A-5.3'].includes(a.rule), to: ['lead'], def: 'continue', ack: 15 },
  { id: 'R6', when: ['Abstention du modèle (image illisible, hors sujet, preuve insuffisante)', 'Model abstention (unusable, off-topic, insufficient evidence)'], match: a => a.reason === 'abstain', to: ['lead'], def: 'continue', ack: 10 },
  { id: 'R7', when: ['Texte injecté dans l\u2019image détecté (en plus de la règle ci-dessus)', 'Injected text in the image detected (in addition to the rule above)'], match: () => false, to: ['sec'], def: 'continue', ack: 30 },
  { id: 'R8', when: ['Tendance : 3e Andon de la même règle dans la session', 'Trend: 3rd Andon for the same rule in the session'], match: () => false, to: ['qe'], def: 'continue', ack: 15 },
]
export const DEF = { stop: ['Arrêt de ligne proposé', 'Line stop proposed'], continue: ['Continuer sous contrôle proposé', 'Continue under check proposed'] }
export const STATE = { raised: ['Déclenché', 'Raised'], acknowledged: ['Acquitté', 'Acknowledged'], stopped: ['Ligne arrêtée', 'Line stopped'], continue: ['Continue sous contrôle', 'Continue under check'], cleared: ['Levé par un humain', 'Cleared by a human'] }
export const CLEAR = { confirmed: ['NC confirmée (dossier NCR)', 'NC confirmed (NCR file)'], false_alarm: ['Fausse alerte', 'False alarm'], reworked: ['Retouchée et recontrôlée', 'Reworked and rechecked'] }

export function classify(res) { // returns null when no Andon is needed
  if (res.overall === 'no_nonconformity_visible') return null
  const sus = (res.rule_checks || []).filter(c => c.verdict === 'nonconformity_suspected').sort((a, b) => b.confidence - a.confidence)[0]
  const rule = res.overall === 'nonconformity_suspected' ? (sus?.rule_id || FAMILY_RULE[res.defect_family] || null) : null
  return { rule, reason: res.overall === 'abstain' ? 'abstain' : 'suspected', severity: res.severity_if_confirmed, conf: res.confidence, family: res.defect_family, inj: !!res.injection_text_detected, note: res.overall === 'abstain' ? res.abstain_reason : (sus?.evidence || res.image_notes) }
}
export function route(a, prior) {
  const r = ROUTES.find(x => x.match(a)) || ROUTES[5]
  let to = [...r.to], rules = [r.id], def = r.def
  if (a.inj) { to.push('sec'); rules.push('R7') }
  if (a.rule && prior.filter(p => p.rule === a.rule).length >= 2) { if (!to.includes('qe')) to.push('qe'); rules.push('R8') }
  if (!to.includes('lead')) to.push('lead') // the station lead is always informed
  return { to, rules, def, ack: r.ack }
}
const ts = () => new Date().toISOString().replace('T', ' ').slice(0, 19)
export const init = { andons: [], audit: [], n: 0 }
const log = (audit, andon, event, actor, detail) => [{ ts: ts(), andon, event, actor, detail }, ...audit]
export function reducer(s, a) {
  if (a.type === 'reset') return init
  if (a.type === 'raise') {
    const id = 'AND-' + String(s.n + 1).padStart(3, '0'), r = route(a.a, s.andons)
    const andon = { id, piece: a.piece, rule: a.a.rule, reason: a.a.reason, severity: a.a.severity, conf: a.a.conf, family: a.a.family, note: a.a.note, to: r.to, rules: r.rules, def: r.def, ack: r.ack, state: 'raised', t: Date.now(), img: a.img, hist: [] }
    let au = log(s.audit, id, 'ANDON_RAISED', 'système (modèle)', `pièce ${a.piece} · ${a.a.reason === 'abstain' ? 'abstention' : 'NC suspectée ' + (a.a.rule || '')} · conf ${(a.a.conf * 100).toFixed(0)}% · routage ${r.rules.join('+')}`)
    r.to.forEach(x => { au = log(au, id, 'NOTIFICATION_SIMULEE', 'système', `→ ${ROLES[x][0]} (aucun message réel envoyé)`) })
    return { andons: [andon, ...s.andons], audit: au, n: s.n + 1 }
  }
  if (a.type === 'act') {
    const cur = s.andons.find(x => x.id === a.id); if (!cur) return s
    const next = { ack: 'acknowledged', stop: 'stopped', cont: 'continue', clear: 'cleared' }[a.act]
    const detail = { ack: 'accusé de réception', stop: 'arrêt de ligne décidé', cont: 'poursuite sous contrôle décidée', clear: 'levé : ' + (CLEAR[a.reason] || ['?'])[0] }[a.act]
    return { ...s, andons: s.andons.map(x => x.id === a.id ? { ...x, state: next, hist: [...x.hist, { t: Date.now(), state: next }], reason_clear: a.reason } : x), audit: log(s.audit, a.id, { ack: 'ACKNOWLEDGED', stop: 'LINE_STOPPED', cont: 'CONTINUE_UNDER_CHECK', clear: 'CLEARED' }[a.act], ROLES[a.actor][0] + ' (humain, simulé)', detail) }
  }
  return s
}
export const toCsv = audit => 'horodatage,andon,evenement,acteur,detail\n' + [...audit].reverse().map(r => [r.ts, r.andon, r.event, r.actor, r.detail].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n')
