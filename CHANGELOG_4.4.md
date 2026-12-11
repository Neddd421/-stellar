# STELLAR v4.4 — NEXUS Intelligence Universe

## Added
- +40 structured courses (catalog grows from 15 to 55), each with five modules, outcomes, assessment, evidence/method notes and safety guidance.
- +30 laboratory protocols with explicit design, measurable outcomes, procedures, analysis notes, limitations and safety boundaries.
- Course details and protocol launch flows are integrated into the existing Courses and Laboratory views.
- Protocol logs preserve both the 1–10 subjective rating and a free-form measurement value.

## Local AI
- DREAMSCAPE and Stella share one WebLLM/WebGPU runtime.
- Runtime import is same-origin first (`vendor/web-llm/index.js`); CDN fallback is opt-in and off by default.
- Shared GPU generation is serialized; concurrent model loads are serialized; model switches unload the previous engine.
- Explicit error paths explain missing local runtime, insecure context, missing WebGPU and adapter failures.
- Offline deployment requirements are documented in `LOCAL_AI_SETUP_RU.md`.

## Platform
- PWA cache key bumped to `stellar-v4-4`; new catalog modules are precached.
- UI version and release notes updated.
- Added regression coverage for catalog counts, content completeness, protocol launch, local runtime selection, generation serialization, model switching and unload.

## Verification
- All JavaScript files pass `node --check`.
- All Node.js smoke and regression tests pass, including the new v4.4 tests.
- Browser WebGPU, Android GPU driver compatibility, true air-gapped cold-start, and real-device performance remain unverified in this environment.
