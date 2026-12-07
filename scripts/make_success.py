"""Synthetic post-deployment layer for the fictional customer 'Chantier Atlantique'.
Everything produced here is SIMULATED (seeded, reproducible) EXCEPT the update gate, which is computed from the real cached model runs.
Telemetry design: closed environment, so no live feed. The customer exports a monthly signed bundle of COUNTS ONLY (allow-list below) and carries it out.
Output: web/public/data/success.json   Run: python scripts/make_success.py"""
import json, math, random, pathlib, statistics, sys, hashlib
sys.path.insert(0, "scripts")
import score
rng = random.Random(20261207)
out = pathlib.Path("web/public/data"); out.mkdir(parents=True, exist_ok=True)

# ---------- adoption (weekly counts, 3 sites, 38 licensed inspectors) ----------
SITES = [("A", "Chantier naval, coques", "Naval yard, hulls", 15), ("B", "Aéro, assemblage final", "Aero, final assembly", 14), ("C", "Revêtements et traitements", "Coatings and surface treatment", 9)]
LICENSED = sum(s[3] for s in SITES)
START = "2026-09-07"
weeks = []
for w in range(14):
    # last bundle covers up to week 12 (exported 2026-11-30); week 13 not received yet. We never estimate a missing week.
    received = w <= 12
    rec = {"week": w, "received": received}
    if received:
        ramp = 1 / (1 + math.exp(-(w - 4) / 1.7))
        per_site = []
        tot_d = tot_a = tot_e = tot_r = act = 0
        for sid, _, _, lic in SITES:
            lag = {"A": 0.0, "B": 0.6, "C": 1.8}[sid]
            r2 = 1 / (1 + math.exp(-(w - 4 - lag) / 1.7))
            active = min(lic, round(lic * (0.15 + 0.78 * r2) + rng.uniform(-0.8, 0.8)))
            ncr = round(rng.gauss({"A": 78, "B": 64, "C": 41}[sid], 5))
            drafts = round(ncr * (0.1 + 0.8 * r2) * rng.uniform(0.93, 1.03))
            acc_share = 0.38 + 0.30 * r2 + rng.uniform(-0.03, 0.03)
            rej_share = 0.20 - 0.10 * r2 + rng.uniform(-0.02, 0.02)
            a = round(drafts * acc_share); r = round(drafts * rej_share); e = drafts - a - r
            per_site.append({"site": sid, "active": active, "ncr": ncr, "drafts": drafts, "accepted": a, "edited": e, "rejected": r})
            act += active; tot_d += drafts; tot_a += a; tot_e += e; tot_r += r
        rec.update({"sites": per_site, "active": act, "drafts": tot_d, "accepted": tot_a, "edited": tot_e, "rejected": tot_r,
                    "ncr": sum(s["ncr"] for s in per_site)})
    weeks.append(rec)
got = [w for w in weeks if w["received"]]
adoption = {"licensed": LICENSED, "start": START, "weeks": weeks, "sites": [{"id": s[0], "fr": s[1], "en": s[2], "licensed": s[3]} for s in SITES],
            "telemetry": {"mode": "monthly signed bundle, counts only", "last_bundle": "2026-11-30", "next_expected": "2026-12-31",
                          "allowlist": ["week index", "site id", "counts: NCR, drafts, accepted, edited, rejected", "active users (count, no identity)", "reject reason code (count)", "model and procedure-set version hash", "audited-sample outcomes (agreed / disagreed, counts)"],
                          "never": ["photos", "sheet content", "NCR text", "user names", "part numbers", "procedure text"]},
            "ttv": {"golive": "2026-09-07", "first_validated_ncr_day": 6, "target_day": 14}}
last = got[-1]
adoption["now"] = {"active_share": last["active"] / LICENSED, "draft_share": last["drafts"] / last["ncr"], "accept_share": last["accepted"] / last["drafts"], "reject_share": last["rejected"] / last["drafts"], "week": last["week"]}
adoption["reject_reasons"] = [["wrong_severity", 41], ["wrong_procedure", 17], ["sheet_unreadable", 26], ["new_material_not_in_procedures", 29], ["other", 12]]

# ---------- value baseline ----------
base = [max(6, rng.gauss(24, 5)) for _ in range(30)]   # pre go-live time study, minutes per NCR, observed by the customer
post = [max(4, rng.gauss(13, 4)) for _ in range(30)]   # week 11 sample, same protocol
def boot(a, b, n=4000):
    ds = []
    for _ in range(n):
        ds.append(statistics.median(rng.choices(a, k=len(a))) - statistics.median(rng.choices(b, k=len(b))))
    ds.sort(); return round(ds[int(.025 * n)], 1), round(ds[int(.975 * n)], 1)
d = statistics.median(base) - statistics.median(post); ci = boot(base, post)
wk_ncr = statistics.mean(w["ncr"] for w in got[-4:])
wk_share = statistics.mean(w["drafts"] / w["ncr"] for w in got[-4:])
hours_week = wk_ncr * wk_share * d / 60
value = {"base_median_min": round(statistics.median(base), 1), "post_median_min": round(statistics.median(post), 1), "delta_min": round(d, 1), "delta_ci95": ci, "n_base": 30, "n_post": 30,
         "protocol": ["Même protocole d'observation, mené par le client, 30 NCR chacune. La télémétrie ne porte jamais de durée : les durées viennent de l'étude seule.", "Same observer protocol, customer-run, 30 NCRs each. Telemetry never carries durations: durations come from the study only."],
         "weekly_ncr_mean_last4": round(wk_ncr), "draft_share_last4": round(wk_share, 2),
         "hours_saved_week": round(hours_week, 1), "hours_saved_week_range": [round(wk_ncr * wk_share * ci[0] / 60, 1), round(wk_ncr * wk_share * ci[1] / 60, 1)],
         "not_claimed": [["Aucune affirmation sur la réduction des rebuts ou reprises : pas de référence causale.", "No claim on scrap or rework reduction: no causal baseline."], ["Aucune affirmation sur la qualité : observée après, pas causée par.", "No claim on quality outcomes: observed after, not caused by."]],
         "base": [round(x, 1) for x in base], "post": [round(x, 1) for x in post]}

# ---------- health and renewal ----------
comp = [("adoption", 35, 0.78, ["Utilisateurs actifs 28/38, brouillons sur 83 % des NCR", "Active users 28/38, drafts on 83% of NCRs"]),
        ("quality", 25, 0.62, ["Désaccords d'audit en hausse sur les revêtements", "Audit disagreement rising on coatings"]),
        ("sentiment", 20, 0.70, ["Verbatims : 8 positifs, 3 neutres, 4 négatifs", "Verbatims: 8 positive, 3 neutral, 4 negative"]),
        ("support", 10, 0.80, ["2 tickets ouverts, aucun bloquant", "2 open tickets, none blocking"]),
        ("sponsor", 10, 0.40, ["Sponsor qualité parti le 12 nov, successeur non rencontré", "Quality sponsor left 12 Nov, successor not yet met"])]
score_h = round(sum(w * v for _, w, v, _ in comp))
health = {"score": score_h, "band": "amber", "components": [{"id": c, "weight": w, "value": v, "why": why} for c, w, v, why in comp],
          "formula": "sum(weight x component), weights fixed at kickoff and shown to the customer",
          "renewal": {"date": "2027-03-31", "days_left": (__import__("datetime").date(2027, 3, 31) - __import__("datetime").date(2026, 12, 7)).days, "model": "annual licence + support, closed deployment",
                      "signals": [{"k": "pos", "fr": "Troisième site (D) demandé par le directeur industriel, en attente d'homologation sécurité", "en": "Third site D requested by the industrial director, pending security accreditation"},
                                  {"k": "pos", "fr": "Adoption site A au-dessus de 90 % depuis 6 semaines", "en": "Site A adoption above 90% for 6 weeks"},
                                  {"k": "neg", "fr": "Sponsor parti, successeur non rencontré : rencontre à planifier avant le 18 déc.", "en": "Sponsor left, successor not met: meeting to schedule before 18 Dec"},
                                  {"k": "neg", "fr": "Dérive revêtements non résolue : l'ajout d'une nouvelle peinture aux procédures dépend du client", "en": "Coatings drift unresolved: adding the new paint to procedures depends on the customer"},
                                  {"k": "neg", "fr": "Mise à jour modèle = 6 semaines d'homologation : fenêtre à réserver maintenant", "en": "Model update = 6 weeks of accreditation: book the window now"}]},
          "next_actions": [{"fr": "Rencontrer le nouveau sponsor qualité (avant le 18 déc.)", "en": "Meet the new quality sponsor (before 18 Dec)", "owner": "CSM"},
                           {"fr": "Faire valider l'ajout de la peinture P-9 par le bureau des procédures", "en": "Get paint P-9 added to procedures by the procedures office", "owner": "Client"},
                           {"fr": "Réserver la fenêtre d'homologation pour la mise à jour", "en": "Book the accreditation window for the update", "owner": "CSM + sécurité client"}]}

# ---------- voice of customer (synthetic verbatims, coded) ----------
VOC = [("A", "inspecteur", "inspector", "positive", "time", "Je ne recopie plus la mesure, je vérifie. Ça change mes fins de poste.", "I no longer copy the measure, I check it. It changes the end of my shift."),
       ("A", "inspecteur", "inspector", "positive", "trust", "Voir la règle citée me permet de contredire vite quand c'est faux.", "Seeing the cited rule lets me contradict quickly when it's wrong."),
       ("B", "inspecteur", "inspector", "negative", "noise", "Trop de copies au bureau d'études, ils ont arrêté de lire.", "Too many copies to engineering, they stopped reading."),
       ("B", "responsable qualité", "quality lead", "positive", "audit", "Pour la première fois je peux montrer à l'auditeur d'où vient chaque champ.", "For the first time I can show the auditor where each field comes from."),
       ("C", "inspecteur", "inspector", "negative", "coverage", "La nouvelle peinture n'est pas dans les procédures, il se trompe.", "The new paint is not in the procedures, it gets it wrong."),
       ("C", "chef d'atelier", "workshop lead", "neutral", "training", "Il manque un support de formation pour les intérimaires.", "We lack a training aid for temp staff."),
       ("A", "responsable qualité", "quality lead", "positive", "time", "Les NCR arrivent complètes au comité, moins d'allers-retours.", "NCRs reach the board complete, fewer round trips."),
       ("B", "inspecteur", "inspector", "neutral", "speed", "Parfois lent sur la tablette, je ne l'utilise pas pour les cas urgents.", "Sometimes slow on the tablet, I skip it for urgent cases."),
       ("C", "inspecteur", "inspector", "negative", "sheet", "Sur une fiche mal scannée il hésite. Normal, mais il faut le dire à l'écran.", "On a poorly scanned sheet it hesitates. Fair, but it should say so on screen."),
       ("A", "directeur industriel", "industrial director", "positive", "expansion", "Je veux la même chose sur le site D dès que la sécurité l'autorise.", "I want the same on site D as soon as security allows it."),
       ("B", "inspecteur", "inspector", "positive", "trust", "Il ne décide jamais à ma place, c'est pour ça que je l'utilise.", "It never decides for me, that is why I use it."),
       ("A", "DSI site", "site IT", "neutral", "update", "Une mise à jour = un support physique et une recette. Prévenez-nous un mois avant.", "An update = physical media and an acceptance test. Warn us a month ahead."),
       ("C", "responsable qualité", "quality lead", "negative", "coverage", "Tant que la peinture P-9 n'est pas couverte, je garde le double contrôle.", "Until paint P-9 is covered, I keep the double check."),
       ("B", "chef d'atelier", "workshop lead", "positive", "time", "L'équipe de nuit s'en sert sans moi.", "The night team uses it without me."),
       ("A", "inspecteur", "inspector", "negative", "noise", "Je corrige toujours le même champ de routage.", "I always fix the same routing field.")]
voc = {"items": [{"site": a, "role": [rf, re_], "tone": t, "theme": th, "fr": f, "en": e} for a, rf, re_, t, th, f, e in VOC],
       "channels": "monthly workshop (3 sites) + support tickets + two interviews. Verbatims are paraphrased synthetic quotes."}
th = {}
for it in voc["items"]: th.setdefault(it["theme"], {"pos": 0, "neu": 0, "neg": 0}); th[it["theme"]][{"positive": "pos", "neutral": "neu", "negative": "neg"}[it["tone"]]] += 1
voc["themes"] = th
voc["link"] = {"noise": "cc_over_escalation: Small 4 copies the structures office on 14 of 40 cases where the label says no", "coverage": "drift: coating P-9 is not in the procedure set"}

# ---------- drift (monthly PSI on defect mix + audited-sample agreement) ----------
TYPES = ["weld_porosity", "weld_crack", "weld_undercut", "coating_blister", "corrosion", "rivet_fault", "surface_damage", "sealant_defect", "conforming"]
BASE_MIX = [.14, .05, .08, .17, .12, .14, .12, .08, .10]
def psi(p, q):
    return sum((b - a) * math.log((b + 1e-4) / (a + 1e-4)) for a, b in zip(p, q))
months = [("2026-09", 0.0), ("2026-10", 0.45), ("2026-11", 1.0)]
drift_m = []
for lab, shift in months:
    mix = BASE_MIX[:]
    F=[.7,1,.6,2.0,1.7,1,1,1,.55]; mix=[m*(1+(f-1)*shift) for m,f in zip(mix,F)]
    s = sum(mix); mix = [x / s for x in mix]
    n_aud = 24
    agree = round(n_aud * (0.93 - 0.20 * shift ** 2))
    drift_m.append({"month": lab, "mix": [round(x, 3) for x in mix], "psi": round(psi(BASE_MIX, mix), 3), "audit_n": n_aud, "audit_agree": agree,
                    "mean_conf": round(0.91 - 0.12 * shift, 2)})
drift = {"types": TYPES, "baseline": BASE_MIX, "months": drift_m,
         "thresholds": {"psi_watch": 0.10, "psi_alert": 0.25, "audit_agree_min": 0.85},
         "reading": {"fr": "Novembre : PSI au-dessus du seuil de vigilance, accord d'audit à 75 % (minimum 85 %) : alerte déclenchée par l'audit. Cause probable : peinture P-9 absente des procédures. Action : ajouter P-9, ré-auditer 24 cas, pas de réentraînement.",
                     "en": "November: PSI above the watch threshold, audit agreement at 75% (minimum 85%): alert raised by the audit. Probable cause: paint P-9 missing from procedures. Action: add P-9, re-audit 24 cases, no retraining."},
         "simulated": True}

# ---------- update go/no-go: REAL, computed from cached runs ----------
cases = json.load(open("data/cases.json"))
def load(m): return [json.load(open(f"runs/cache/{m}/{c['id']}.json")) for c in cases]
NAMES = {"mistral-small-latest": "Small 4", "mistral-large-latest": "Large 4", "ministral-14b-latest": "Ministral 14B", "deepseek-v4-1-flash-1017": "DeepSeek V4.1 Flash", "zai-glm-5-3-flash": "GLM 5.3 Flash"}
INC = "mistral-small-latest"
gold = [c["gold"] for c in cases]
runs = {m: load(m) for m in NAMES}
sc = {m: score.score(gold, [r["pred"] for r in runs[m]], set()) for m in NAMES}
crit_idx = [i for i, g in enumerate(gold) if g["severity"] == "critical"]
cand = []
for m in NAMES:
    if m == INC: continue
    flips_good = flips_bad = crit_lost = crit_gained = 0
    for i in range(len(gold)):
        a = runs[INC][i]["pred"].get("severity") == gold[i]["severity"]; b = runs[m][i]["pred"].get("severity") == gold[i]["severity"]
        flips_good += (not a) and b; flips_bad += a and (not b)
        if i in crit_idx:
            crit_lost += a and not b; crit_gained += (not a) and b
    gates = [("critical_recall_not_below", sc[m]["critical_recall"] >= sc[INC]["critical_recall"], f"{sc[m]['critical_recall']:.3f} vs {sc[INC]['critical_recall']:.3f}"),
             ("severity_loss_max_2pts", sc[m]["severity_exact"] >= sc[INC]["severity_exact"] - 0.02, f"{sc[m]['severity_exact']:.3f} vs {sc[INC]['severity_exact']:.3f}"),
             ("no_under_escalation", sc[m]["cc_under_escalation"] == 0, f"{sc[m]['cc_under_escalation']} missed structures copies"),
             ("citations_valid_95", sc[m]["hallucinated_citation"] <= 0.05, f"{sc[m]['hallucinated_citation']:.3f} invalid"),
             ("p95_latency_max_30s", sorted(r['latency_s'] for r in runs[m])[int(.95 * 40) - 1] <= 30, f"{sorted(r['latency_s'] for r in runs[m])[int(.95*40)-1]:.1f} s"),
             ("accreditation_window_booked", False, "not booked: customer security side")]
    auto_ok = all(g[1] for g in gates[:5])
    cand.append({"model": m, "name": NAMES[m], "gates": [{"id": g, "ok": bool(o), "detail": d_} for g, o, d_ in gates], "sev_improved": flips_good, "sev_regressed": flips_bad,
                 "crit_lost": crit_lost, "crit_gained": crit_gained, "auto_gates_pass": auto_ok,
                 "decision": "GO_TO_CUSTOMER_ACCEPTANCE" if auto_ok else "NO_GO"})
update = {"incumbent": INC, "incumbent_name": NAMES[INC], "n": 40, "n_critical": len(crit_idx), "candidates": cand, "label_status": "DRAFT_UNREVIEWED",
          "rule": "Automatic gates are necessary, never sufficient. Even a pass ends in a customer acceptance on their own samples, then a signed go.",
          "caveat": "8 critical cases: intervals are wide, one case moves critical recall by 12.5 points. This gate says what we can NOT claim."}

# ---------- handover pack inventory (hashes are real, of the files in this repo) ----------
def h(p): return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()[:16]
handover = {"items": [
    {"id": "runbook", "fr": "Runbook d'exploitation sur site (démarrage, arrêt, sauvegarde)", "en": "On-site operations runbook (start, stop, backup)", "status": "ready"},
    {"id": "evalrep", "fr": "Rapport d'évaluation signé : modèle, cas, seuils, intervalles", "en": "Signed evaluation report: model, cases, thresholds, intervals", "status": "ready"},
    {"id": "modelcard", "fr": "Fiche modèle : version, poids (empreinte), limites connues", "en": "Model card: version, weights fingerprint, known limits", "status": "ready"},
    {"id": "dataflow", "fr": "Schéma des flux : ce qui entre, ce qui sort, par quel support", "en": "Data-flow diagram: what goes in, what goes out, on which medium", "status": "ready"},
    {"id": "rollback", "fr": "Procédure de retour arrière (version N-1 conservée sur site)", "en": "Rollback procedure (version N-1 kept on site)", "status": "ready"},
    {"id": "escal", "fr": "Matrice d'escalade et contacts habilités", "en": "Escalation matrix and cleared contacts", "status": "ready"},
    {"id": "train", "fr": "Support de formation intérimaires (demandé en atelier)", "en": "Temp-staff training aid (requested in workshop)", "status": "in_progress"},
    {"id": "telem", "fr": "Charte de télémétrie : liste blanche, signature, rythme mensuel", "en": "Telemetry charter: allow-list, signature, monthly cadence", "status": "ready"},
    {"id": "owner", "fr": "Propriétaire côté client du jeu de procédures (qui ajoute P-9)", "en": "Customer-side owner of the procedure set (who adds P-9)", "status": "open"}],
    "fingerprints": {"cases.json": h("data/cases.json"), "ROUTING.md": h("data/procedures/ROUTING.md"), "PROC-W-014.md": h("data/procedures/PROC-W-014.md"), "PROC-C-021.md": h("data/procedures/PROC-C-021.md"), "PROC-A-007.md": h("data/procedures/PROC-A-007.md")}}


# ---- keep every sentence consistent with the numbers (no hard-coded claims) ----
tn={"positive":0,"neutral":0,"negative":0}
for it in voc["items"]: tn[it["tone"]]+=1
n=adoption["now"]
health["components"][0]["why"]=[f"Utilisateurs actifs {last['active']}/{LICENSED}, brouillons sur {round(n['draft_share']*100)} % des NCR",f"Active users {last['active']}/{LICENSED}, drafts on {round(n['draft_share']*100)}% of NCRs"]
health["components"][2]["why"]=[f"Verbatims : {tn['positive']} positifs, {tn['neutral']} neutres, {tn['negative']} négatifs",f"Verbatims: {tn['positive']} positive, {tn['neutral']} neutral, {tn['negative']} negative"]
health["components"][0]["value"]=round((last["active"]/LICENSED+n["draft_share"])/2,2)
health["score"]=round(sum(c["weight"]*c["value"] for c in health["components"]))
health["band"]="green" if health["score"]>=80 else "amber" if health["score"]>=60 else "red"
ws=sum(1 for w in got if w["sites"][0]["drafts"]/w["sites"][0]["ncr"]>=0.80)
health["renewal"]["signals"][1]={"k":"pos","fr":f"Site A : brouillon sur au moins 80 % des NCR pendant {ws} semaines","en":f"Site A: drafts on at least 80% of NCRs for {ws} weeks"}

json.dump({"simulated_note": "SIMULATED except update.candidates (computed from real cached model runs on draft labels).", "customer": "Chantier Atlantique (fictif)",
           "adoption": adoption, "value": value, "health": health, "voc": voc, "drift": drift, "update": update, "handover": handover},
          open(out / "success.json", "w"), ensure_ascii=False)
print("success.json written; health", score_h, "hours/week", value["hours_saved_week"], value["hours_saved_week_range"], "psi", [m["psi"] for m in drift_m])
for c in cand: print(c["name"], c["decision"], [(g["id"], g["ok"]) for g in c["gates"]][:5], c["sev_improved"], c["sev_regressed"])
