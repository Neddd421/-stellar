# QA STELLAR 3.1 — 3D Neural Reconstruction

## Automated checks

- All application `.js` files and `.cjs` tests pass `node --check`.
- `tests/architecture-smoke.cjs` passes (event bus, scoring, graph, migration, module registry, research suite, quality checks, CRUD).
- `tests/3d-graph-smoke.cjs` passes with 145 synthetic dream records. It verifies all 145 dream nodes, entity nodes, complete dream-ID provenance, detail-record provenance, chronological backbone connectivity, and valid edge indices.

## Key implementation changes

- Removed date scrubber, per-day isolate selector, layout selector, and top-40 dream selector from Cognitive Map.
- Removed the default 80-entity cap from the graph engine.
- Every dream now appears as a node; consecutive records are connected by temporal archive edges. Shared entities are represented as common nodes, avoiding quadratic all-pairs expansion between recurring dreams.
- Mind Map supports pointer rotation, right-drag/Shift-drag pan, wheel zoom, search focus, click selection, neighbor highlighting, source-dream list, and detail records.
- Added a brain-shaped two-hemisphere spatial composition and neural connections.
- Replaced generic fixed Dream Scene props with scene/location/character/object data-driven geometry, scene timeline, camera path, and direct pointer controls.
- Added detailed journal forms for characters, locations, objects, and ordered scenes.
- Added per-dream file attachments stored as binary blobs in IndexedDB.
- Added GLB, GLTF (embedded/external BIN), OBJ, STL, and Three.js Object JSON loaders; image/PDF/SVG files remain attached as reference assets.
- Added AI JSON scene-graph generation through the configured Stella OpenAI-compatible endpoint. Source dream records are not overwritten; generated output is stored separately with provenance and `unknowns`.
- Added explicit archive-clearing action with confirmation and a JSON backup download; no user records are automatically erased during migration.

## Limitations not hidden

- No language model weights are bundled into the static application. AI reconstruction requires a configured local or remote OpenAI-compatible model endpoint, model name, and optional API key.
- Binary geometry is imported locally; it is not uploaded to the AI model. The AI receives the dream text, structured descriptions, attachment metadata, and a local summary of imported model geometry (mesh names and bounding boxes).
- GLTF support covers common static mesh geometry and materials. Skinning, animation clips, external image textures, sparse accessors, and every optional glTF extension are not implemented.
- OBJ support covers vertices and polygon faces; material libraries and texture maps are not parsed.
- STL support covers binary and ASCII geometry.
- PDF/SVG/image attachments are stored and listed but are not automatically converted to 3D geometry.
- Automated syntax and graph tests are not a substitute for cross-browser WebGL, GPU, touch, and real-file acceptance testing.
- The ZIP contains application code, not the browser's private localStorage/IndexedDB contents. Existing user dreams are only deleted when the user explicitly invokes the archive-clearing action and confirms it.
