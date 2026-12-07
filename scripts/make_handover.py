"""Generate the handover pack (Markdown) from success.json. Fingerprints are real SHA-256 of repo files."""
import json
S=json.load(open("web/public/data/success.json")); H=S["handover"]; U=S["update"]; D=S["drift"]
ST={"ready":"[x]","in_progress":"[~]","open":"[ ]"}
L=["# Handover pack: NCR draft assistant (SYNTHETIC example)","","Customer: "+S["customer"]+". All content is fictional. Status: DRAFT labels, figures provisional.","","## 1. Checklist"]
L+=[f"- {ST[i['status']]} {i['en']}" for i in H["items"]]
L+=["","## 2. What is installed (fingerprints, SHA-256 first 16 chars)"]+[f"- `{k}`: `{v}`" for k,v in H["fingerprints"].items()]
L+=["","## 3. Operating mode","Assist only: a human decides every NCR. The system drafts, cites the rule, and never proposes a disposition.","","## 4. Telemetry charter","Monthly signed bundle, counts only. Allowed: "+"; ".join(S["adoption"]["telemetry"]["allowlist"])+". Never: "+"; ".join(S["adoption"]["telemetry"]["never"])+".",
"","## 5. Drift watch",f"PSI watch {D['thresholds']['psi_watch']}, alert {D['thresholds']['psi_alert']}; audit agreement minimum {D['thresholds']['audit_agree_min']}. Audit disagreement outranks PSI.","","## 6. Update procedure",
"1. Candidate replayed on the frozen cases (gates below). 2. Customer acceptance on their own samples. 3. Signed go. 4. Install from media, keep N-1 on site. 5. Rollback if audit agreement drops below the minimum within 2 weeks.","","### Automatic gates (necessary, never sufficient)"]
L+=[f"- {c['name']}: {c['decision']} ("+", ".join(f"{g['id']}={'ok' if g['ok'] else 'fail'}" for g in c['gates'][:5])+")" for c in U["candidates"]]
L+=["","### Known limit",U["caveat"],""]
open("web/public/data/HANDOVER.md","w").write("\n".join(L)); print("ok")
