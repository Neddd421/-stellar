# STELLAR 4.1 — Reliability & Integrity Update

- Crash-resumable Private Vault migration with explicit verification of IndexedDB, legacy media and localStorage plaintext copies.
- Strict legacy media migration and complete current/legacy media backup inventory.
- Recoverable IndexedDB write queue after transaction rejection.
- One-transaction IndexedDB backup restore after full archive validation.
- Complete editing for NEXUS ideas, projects and life/decision events.
- Corrected SpeechRecognition final/interim handling and session lifecycle.
- NEXUS graph includes explicit references and AI tags; Serendipity uses AI annotations.
- Full normalized-record snapshot comparison and future-date exclusion in briefings.
- Normalized NEXUS collections during database load/migration.
- MindCorpus annotation map built once per corpus pass; Graph RAG uses ID indexing.
- Schema 41 / architecture 4.1.0; service worker cache `stellar-v4-1`.

QA note: Node smoke/regression tests pass. Browser E2E, physical Android verification and large-scale mobile load tests remain pending; see `QA_AUDIT_STELLAR_v4.1.md`.
