export const DEFECT={weld_porosity:['Porosité de soudure','Weld porosity'],weld_crack:['Fissure de soudure','Weld crack'],weld_undercut:['Caniveau de soudure','Weld undercut'],coating_blister:['Cloquage de revêtement','Coating blister'],corrosion:['Corrosion','Corrosion'],rivet_fault:['Défaut de rivet','Rivet fault'],surface_damage:['Dommage de surface','Surface damage'],sealant_defect:['Défaut de mastic','Sealant defect'],conforming:['Conforme','Conforming']}
export const SEV={none:['Aucune','None'],minor:['Mineure','Minor'],major:['Majeure','Major'],critical:['Critique','Critical']}
export const OWNER={'BU-SOUD':['Qualité soudage','Welding quality'],'BU-REV':['Qualité revêtements','Coatings quality'],'BU-AERO':['Qualité cellule','Airframe quality'],'BE-STRUCT':['Bureau d\'études structure','Structures engineering'],null:['Aucun (clôture)','None (close)'],NONE:['Aucun (clôture)','None (close)']}
export const BASIS={sheet_measure:['mesure de la fiche','sheet measurement'],photo_only:['photo seule','photo only'],both:['fiche + photo','sheet + photo'],undeterminable:['indéterminable','undeterminable']}

const FR = {
 'monthly signed bundle, counts only': 'lot mensuel signé, compteurs seulement',
 'week index': 'indice de semaine', 'site id': 'identifiant de site',
 'counts: NCR, drafts, accepted, edited, rejected': 'compteurs : NCR, brouillons, acceptés, modifiés, rejetés',
 'active users (count, no identity)': 'utilisateurs actifs (nombre, sans identité)',
 'reject reason code (count)': 'code de motif de rejet (nombre)',
 'model and procedure-set version hash': 'empreinte de version du modèle et du jeu de procédures',
 'audited-sample outcomes (agreed / disagreed, counts)': 'résultats de l\u2019échantillon audité (accord / désaccord, nombres)',
 'photos': 'photos', 'sheet content': 'contenu des fiches', 'NCR text': 'texte des NCR', 'user names': 'noms d\u2019utilisateurs', 'part numbers': 'numéros de pièce', 'procedure text': 'texte des procédures',
 'Automatic gates are necessary, never sufficient. Even a pass ends in a customer acceptance on their own samples, then a signed go.': 'Les barrières automatiques sont nécessaires, jamais suffisantes. Même un passage finit par une recette du client sur ses propres échantillons, puis un feu vert signé.',
 '8 critical cases: intervals are wide, one case moves critical recall by 12.5 points. This gate says what we can NOT claim.': '8 cas critiques : les intervalles sont larges, un seul cas déplace le rappel critique de 12,5 points. Cette barrière dit ce que nous ne pouvons PAS affirmer.',
}
export const tr = (en, lang) => (lang === 'fr' ? (FR[en] || en) : en)
