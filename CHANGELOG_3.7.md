# STELLAR 3.7 — Unified MindCorpus

- MindCorpus is now a shared read-only index across canonical app collections: dreams, sleep logs, research notes, knowledge entries, life events, multimodal captures, Stella AI conversations, experiments, hypotheses, experiment logs and chains.
- Added `mindcorpus-core.js` source adapters with stable namespaced source IDs and provenance metadata.
- Original records remain in their original collections. AI summaries, tags, folders and entities for external sources are stored separately in `mindCorpusAnnotations`; manual/imported MindCorpus records keep their own revision history.
- Stella AI orchestration and retrieval now search the unified corpus using weighted local text ranking; it can generate an answer with the on-device WebLLM runtime when no external endpoint is configured.
- DREAMSCAPE Memory mode now retrieves related context from the full MindCorpus rather than dreams alone.
- Global search includes non-dream corpus sources; the 3D graph includes source types, AI entities/folders and explicit cross-record links.
- Global search now includes non-dream corpus sources.
- IndexedDB upgraded to version 4 and persists MindCorpus records and annotations as dedicated stores; schema version 37.
- Service worker cache bumped to `stellar-v3-7`.
