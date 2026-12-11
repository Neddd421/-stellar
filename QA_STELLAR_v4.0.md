# QA STELLAR v4.0

## Автоматические проверки

- `node --check` для всех JavaScript-файлов.
- `tests/architecture-smoke.cjs` — базовая архитектура, миграция, registry, research suite.
- `tests/3d-graph-smoke.cjs` — 3D-граф MindCorpus.
- `tests/native-ai-smoke.cjs` и `tests/local-ai-smoke.cjs` — WebLLM runtime, модели и PWA cache.
- `tests/mindcorpus-smoke.cjs` — единый MindCorpus UI, маршруты и граф.
- `tests/unified-memory-smoke.cjs` — канонические коллекции и интеграция поиска.
- `tests/nexus-smoke.cjs` — Graph RAG, briefing, NEXUS API, IndexedDB/offline assets.
- `tests/secure-vault-smoke.cjs` — PBKDF2/AES-GCM, включение/отключение Vault, encrypted persistence и запрет plaintext-записи.
- HTML parser — отсутствуют повторяющиеся IDs; все локальные script src существуют.

## Не подтверждено автоматическими тестами

- Полный браузерный UI smoke на реальном Chromium: headless Chromium зависает в среде выполнения и не выдаёт DOM; это не засчитывается как успешная проверка.
- Физический запуск на Poco X8 Pro Max, WebGPU производительность, термальный режим и расход памяти.
- Реальная миграция большой пользовательской базы и медиа-библиотеки на устройстве пользователя.
- Фактическое качество ответов Qwen3 на длинных личных корпусах.
- Поддержка Web Speech API и маршрутизация аудио зависят от браузера/поставщика.

Перед включением Private Vault обязательно создать и проверить зашифрованную резервную копию. Потерянный пароль не восстанавливается.
