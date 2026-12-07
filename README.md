# TRACE / Success Lab

Technical demonstration: NCR (non-conformance report) triage assistant for a **fictional** naval / aerospace manufacturer, designed for a **closed (air-gapped) deployment**, with the post-deployment success layer (adoption, value, health, voice of customer, drift, update gate, handover). Prototype calls the Mistral API; the same code runs against a local OpenAI-compatible server by changing one variable (`LLM_BASE_URL`).

**All data is synthetic.** Photos are AI-generated, sheets and procedures are fictional, the customer does not exist. Labels are `DRAFT_UNREVIEWED` until a human reviews them: no figure here is final.

## What is real and what is simulated
- Real: calls to 5 models, 2-stage pipeline (read photo + sheet, retrieve procedure sections with embeddings, draft a schema-validated NCR), 40-case evaluation with gates fixed before the runs, Wilson intervals, the update go/no-go gate (computed from cached runs), fingerprints in the handover pack.
- Simulated (seeded, labelled in the UI): adoption telemetry, time study, health inputs, verbatims, drift months.

## Metric note: citation validity was redefined (2026-12-07)
First definition ("invalid citation" = `cited_rule` does not start with a known procedure id) flagged DeepSeek V4.1 Flash at 93% and GLM 5.3 Flash at 90%. Reading the outputs showed these models cite the section only ("3.1 Blisters ...") and put the document in the separate `procedure` field. That is a format difference, not an invented rule.
Current definition (`scripts/score.py`, `citation_ok`): a citation is valid if the section number it names exists in the procedure the model says it applied. Result on draft labels: DeepSeek 5%, GLM 28%, others 0%. The gate threshold (5%) did not change. The old definition is kept here for the record; it should not be used to compare models.

## Run
    python scripts/eval.py --models mistral-small-latest   # needs MISTRAL_API_KEY, one model per call
    python scripts/export_web.py && python scripts/make_success.py && python scripts/make_handover.py
    cd web && npm ci && npm run build
Secrets live in `.env` (gitignored). The API key is never shipped to the browser.
