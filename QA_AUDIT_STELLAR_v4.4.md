# QA Audit — STELLAR v4.4

## Scope and artifacts

Reviewed the supplied v4.3 archive and modified the application in-place as an additive v4.4 package. The application remains a browser/PWA project with its existing localStorage/IndexedDB architecture.

## Content inventory

| Area | Before | After | Result |
|---|---:|---:|---|
| Courses | 15 | 55 | +40 |
| Laboratory protocols | No dedicated 30-item protocol library | 30 new protocols | +30 |
| Local AI runtime | Shared WebLLM browser runtime with implicit CDN import | Same-origin-first, CDN opt-in, serialized generation/load lifecycle | Improved; offline bundle still required |

Every added course has a description, duration, level, three quick-start steps, five modules, learning outcomes, assessment criteria, evidence/method note and safety note. Every added protocol has a question/hypothesis, design, metric, analysis note, four execution steps, limitations and safety note.

## Code changes

- `dreamscape-local-ai.js`: local-first runtime resolution, explicit remote fallback, serialized model loading and inference, bounded generation options, safer error handling.
- `stella.js`: shared runtime explanation and explicit CDN fallback preference.
- `db.js`: default setting for remote runtime fallback (off).
- `courses.js`: full module, outcome, assessment and safety details in course cards.
- `lab.js`: protocol catalog, launch-to-active flow, protocol steps/limitations and metric-value capture.
- `data-courses-expansion.js`, `data-experiments.js`: additive content catalogues.
- `index.html`, `service-worker.js`: script registration, app-shell cache update to v4.4.
- Documentation and regression tests updated.

## Automated checks

- All JavaScript source files passed `node --check`.
- All 16 Node.js smoke/regression test files passed.
- New `v44-expansion-smoke.cjs`: verifies +40/+30 inventory, five-module course structure, required course metadata, protocol completeness, PWA script order and launch-to-active-experiment persistence.
- New `local-ai-runtime-regression.cjs`: verifies same-origin runtime selection, single engine initialization, serialized generation, model switching and engine unload.
- Existing regression coverage passed for data migration, IndexedDB queue/retry, secure vault, MindCorpus, NEXUS, 3D graph and save-status behavior.

## Not verified in this environment

- Real WebGPU execution on Android/iOS/desktop hardware.
- GPU memory use, sustained latency, thermal throttling and model quality on the target device.
- A true air-gapped cold start. The supplied archive does not include `vendor/web-llm/index.js` or model weights. These large runtime/model artifacts must be packaged or provisioned locally; detailed deployment steps are in `LOCAL_AI_SETUP_RU.md`.
- External expert review by independent human researchers or browser/device penetration testing.

## Release decision

**Content expansion and automated integration checks: PASS.**

**Local AI architecture: PASS at code/test level, deployment incomplete until the local runtime bundle and model artifacts are supplied and real-device offline testing passes.**

Do not describe this archive as fully air-gapped or as having cloud-model-equivalent quality until those deployment and validation steps are completed.
