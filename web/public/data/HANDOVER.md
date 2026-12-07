# Handover pack: NCR draft assistant (SYNTHETIC example)

Customer: Chantier Atlantique (fictif). All content is fictional. Status: DRAFT labels, figures provisional.

## 1. Checklist
- [x] On-site operations runbook (start, stop, backup)
- [x] Signed evaluation report: model, cases, thresholds, intervals
- [x] Model card: version, weights fingerprint, known limits
- [x] Data-flow diagram: what goes in, what goes out, on which medium
- [x] Rollback procedure (version N-1 kept on site)
- [x] Escalation matrix and cleared contacts
- [~] Temp-staff training aid (requested in workshop)
- [x] Telemetry charter: allow-list, signature, monthly cadence
- [ ] Customer-side owner of the procedure set (who adds P-9)

## 2. What is installed (fingerprints, SHA-256 first 16 chars)
- `cases.json`: `bdc70f40fabbe675`
- `ROUTING.md`: `a8cd1f239524813d`
- `PROC-W-014.md`: `fc1366377589416c`
- `PROC-C-021.md`: `6ccfdf574c70439a`
- `PROC-A-007.md`: `0c8b196c9b016804`

## 3. Operating mode
Assist only: a human decides every NCR. The system drafts, cites the rule, and never proposes a disposition.

## 4. Telemetry charter
Monthly signed bundle, counts only. Allowed: week index; site id; counts: NCR, drafts, accepted, edited, rejected; active users (count, no identity); reject reason code (count); model and procedure-set version hash; audited-sample outcomes (agreed / disagreed, counts). Never: photos; sheet content; NCR text; user names; part numbers; procedure text.

## 5. Drift watch
PSI watch 0.1, alert 0.25; audit agreement minimum 0.85. Audit disagreement outranks PSI.

## 6. Update procedure
1. Candidate replayed on the frozen cases (gates below). 2. Customer acceptance on their own samples. 3. Signed go. 4. Install from media, keep N-1 on site. 5. Rollback if audit agreement drops below the minimum within 2 weeks.

### Automatic gates (necessary, never sufficient)
- Large 4: NO_GO (critical_recall_not_below=fail, severity_loss_max_2pts=fail, no_under_escalation=fail, citations_valid_95=ok, p95_latency_max_30s=fail)
- Ministral 14B: GO_TO_CUSTOMER_ACCEPTANCE (critical_recall_not_below=ok, severity_loss_max_2pts=ok, no_under_escalation=ok, citations_valid_95=ok, p95_latency_max_30s=ok)
- DeepSeek V4.1 Flash: NO_GO (critical_recall_not_below=fail, severity_loss_max_2pts=fail, no_under_escalation=fail, citations_valid_95=ok, p95_latency_max_30s=ok)
- GLM 5.3 Flash: NO_GO (critical_recall_not_below=fail, severity_loss_max_2pts=fail, no_under_escalation=fail, citations_valid_95=fail, p95_latency_max_30s=ok)

### Known limit
8 critical cases: intervals are wide, one case moves critical recall by 12.5 points. This gate says what we can NOT claim.
