# STELLAR 3.1 — 3D rebuild

- Cognitive Mind Map rebuilt as one archive-wide neural graph; date-specific controls removed.
- Complete dream archive represented; common entities connect recurring appearances; temporal backbone links the ordered dream records.
- Interactive 3D navigation and source-backed node details added.
- Dream Scene rebuilt from structured descriptions, ordered scenes, procedural characters/objects/locations, and attached 3D references.
- Detailed character, location, object, and scene forms added to the journal.
- Added local 3D model import and AI-generated scene graph integration via Stella model endpoint.
- Added archive clearing with explicit confirmation and backup export.


## DREAMSCAPE module upgrade

- Renamed the former 3D Dream Simulation navigation entry and workspace to DREAMSCAPE.
- Added reconstruction modes: Faithful, Creative, Spatial, and Exploration; the selected mode is included in AI scene-generation instructions and saved with the generated scene graph.
- Added a first-person camera mode with WASD/arrow-key movement, pointer-look, and on-screen directional controls for touch devices. The existing orbit camera remains available.
- Kept the existing local Three.js scene pipeline, scene timeline, source-aware selection, and IndexedDB-backed model attachments.
- Bumped the service-worker cache to `stellar-v3-2` so installed PWAs refresh the changed assets.
- Limitations remain explicit: procedural geometry is not text-to-3D generation; infinite world streaming, persistent cross-dream Character Memory/Dream Universe, complete object editing, and real asset-generation provider integrations are not yet implemented.


## STELLAR v3.3 — DREAMSCAPE Text-to-3D

- Добавлен backend adapter fal.ai Hunyuan 3D v3 с хранением API key только на сервере.
- В DREAMSCAPE добавлена команда генерации GLB-ассета для основной сцены.
- Полученная модель сохраняется в IndexedDB выбранного сна и подхватывается импортёром.
- Добавлена поддержка base-color текстур GLB в локальном импортёре.
- Обновлена версия cache Service Worker до `stellar-v3-3`.
- Backend включает ограничение 5 генераций/IP/час, проверку GLB magic bytes и размера результата.
- Для production требуется настроить secret `FAL_KEY`, HTTPS, точные CORS origins, persistent volume и аутентификацию API.
