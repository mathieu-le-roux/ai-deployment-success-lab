# ai-deployment-success-lab

**What happens after the AI demo works.** A post-deployment success toolkit for an NCR (non-conformance report) triage assistant at a fictional naval and aerospace manufacturer, designed for closed, air-gapped deployment.

- **Evaluation bench:** 40 cases, gates fixed before the runs, Wilson confidence intervals, 5 models compared.
- **Adoption cockpit:** health, value and adoption views (simulated telemetry, labelled in the UI).
- **Update gate:** a computed go/no-go before any model change reaches production.
- **Handover pack:** fingerprints and run records so the customer team can own it.

Runs on the Mistral API or any local OpenAI-compatible server by changing one variable.

**This is a demo, not a product.** It shows how I would run an AI deployment after go-live.

> **Fictional scenario.** I do not work in manufacturing. I imagined this use case (non-conformance triage at a made-up naval and aerospace plant) to test Mistral models and APIs end to end. The customer, the photos, the procedures and the telemetry are invented or simulated.

**Skills demonstrated:** wiring LLM APIs (vision and embeddings), RAG over procedures, schema-validated outputs, a 5-model benchmark with confidence intervals, an update go/no-go gate, swapping to a local OpenAI-compatible server with one variable, and a customer handover pack.

**All data is synthetic.** Photos are AI-generated, procedures and the customer are fictional, and simulated parts are labelled.

**How this differs from my other projects:** this repo is about what happens *after* go-live (evaluation gates, adoption, updates, handover). A sibling project on the same fictional domain, to be published later, focuses on the *front end* of triage (OCR, voice and vision on the shop floor). [voice-of-customer-pipeline](https://github.com/mathieu-le-roux/voice-of-customer-pipeline) is a separate topic.


## Screenshots

All screens come from the running app. The data is synthetic and the app says so on every page.

**1. The triage assistant under evaluation.** A fictional line, a photo per part, a human decision at the end.

![The triage assistant: start page with scope, limits and on-site architecture](docs/01-triage-assistant.png)

**2. Evaluation bench.** Five models, same 40 cases, gates fixed before the runs. None clears the critical-recall gate, so the verdict is NO GO.

![Evaluation bench: five models compared on critical recall, severity, routing, cost and latency](docs/02-eval-bench.png)

**3. Drift and update gate.** Drift is detected from monthly counters only. A model update is a computed go or no-go.

![Drift monitoring and model update go/no-go table](docs/03-drift-and-update-gate.png)

**4. Adoption cockpit.** Who uses it, how often drafts are accepted, account health and renewal risks (simulated telemetry).

![Adoption cockpit with usage, drafts per week, account health and telemetry allow-list](docs/04-adoption-cockpit.png)

**5. QBR and voice of customer.** The measured gain, what we do not claim, and verbatims tied to themes (simulated study).

![QBR view with minutes per NCR before and after, and voice of customer verbatims](docs/05-qbr-and-voice-of-customer.png)

**6. Handover pack.** What the customer needs to run it without us in a closed zone.

![Handover pack with boundary diagram, one-variable model swap, checklist and fingerprints](docs/06-handover-pack.png)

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
