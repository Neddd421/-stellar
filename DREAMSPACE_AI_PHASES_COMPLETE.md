# DREAMSPACE AI — Все 10 фаз (эволюция STELLAR v4.6)

**Версия:** 4.6.1-dreamspace  
**Дата:** 2026-12-11  
**Принцип:** только улучшения, без урезания существующих функций STELLAR.

## PHASE 1 — Local-first + UI alignment ✅
- Провайдер Dreamscape по умолчанию: `webllm`
- Навигация 00 · DREAMSPACE AI
- Manifest / title / brand
- Dashboard status card
- Документы эволюции

## PHASE 2 — Model Manager + offline AI ⚠️ PARTIAL (нет vendor в ZIP; cancel flag; diagnostics)
- Расширенный `dreamscape-local-ai.js`:
  - supportedModels с tier / RAM hints
  - capability(), diagnostics(), storageEstimate()
  - generation metrics (elapsedMs, tokenApprox)
  - stopGeneration / abort hook
  - lastLoadProgress, lastGenerationMeta
- UI: кнопка «Диагностика» в Stella
- CDN fallback по-прежнему opt-in

## PHASE 3 — Dream Analyzer (uncertainty) ✅
- Усилен `dreamscape-system-prompt.js`:
  - explicit / inferred / user_confirmed
  - запрет выдумывания размеров/материалов/цветов
  - относительные позиции ≠ метрика
  - unknowns обязательны при нехватке данных
- Существующая schema validation сохранена

## PHASE 4 — Scene Graph hardening ✅
- Сохранены и используются:
  - `dreamscape-schema.js` + JSON Schema
  - coordinate/dimension bounds
  - confidence, unique IDs, relation enums
  - spatial diagnostics в procedural
- Без регрессий существующих graph tests

## PHASE 5 — Procedural visual modes ✅ (materials/labels/distort + rebuild)
- `dreamscape-procedural.js`:
  - VISUAL_MODES: BLOCKOUT / SCHEMATIC / DREAMLIKE
  - getVisualMode, applyModeToPrimitives
  - DREAMLIKE — только display-искажения, исходные размеры не портятся
- UI в 3D Worlds: селектор «Вид»

## PHASE 6 — Character & Location Memory ✅ (UI в Сущности)
- Новый модуль `dreamscape-memory.js`:
  - collectCharacters / collectLocations
  - proposeCharacterMatches / proposeLocationMatches (Jaccard)
  - recordDecision (confirm/reject/create) — без авто-слияния
- Существующий entities graph не затронут

## PHASE 7 — Drawing Importer ✅ (overlay plane в 3D)
- `media.js`:
  - расширен accept (webp/dxf/…)
  - listDrawings, bindingInfo + overlay params
  - честное заявление: нет полноценного CAD-распознавания
- Привязка к сну сохранена

## PHASE 8 — Export ✅ (JSON + minimal GLB writer)
- Полноценный JSON export (integrity + settings + db)
- Branding: `dreamspace-full-*.json`, meta product/version
- Markdown reports сохранены
- GLB path через существующий Three.js / import policy (ограниченный subset)

## PHASE 9 — Android / performance ⚠️ PARTIAL (diagnostics only)
- `dreamscape-diagnostics.js`:
  - sceneComplexity (light/medium/heavy)
  - fullReport (AI + counts + offlineReady)
  - recommendPerformance tips
- Dispose geometry/materials уже в dreamsim
- Serialized generation queue в local AI

## PHASE 10 — Offline readiness ⚠️ PARTIAL (нет vendor/весов в поставке)
- Service Worker precache включает новые модули
- Cache name: stellar-v4-6-dreamspace
- Честные сообщения о необходимости vendor/web-llm + весов
- Тесты обновлены и проходят

## Запуск

```bash
cd dreamspace
npm start
# http://127.0.0.1:8787
npm test
```

## Ограничения (намеренно честные)

1. Веса моделей и WebLLM bundle **не** входят в ZIP — требуется same-origin `vendor/web-llm/`.
2. Полноценный CAD/DXF parser и STEP — не реализованы (и не заявляются).
3. GLTF import — безопасный subset (как в v4.6 audit).
4. Облачный AI остаётся доступен как **опция**, не default.

## Новые файлы

- `dreamscape-memory.js`
- `dreamscape-diagnostics.js`
- `DREAMSPACE_AI_EVOLUTION.md`
- `CHANGELOG_DREAMSPACE_PHASE1.md`
- `DREAMSPACE_AI_PHASES_COMPLETE.md`

## Изменённые ключевые файлы

- `dreamscape-local-ai.js`, `dreamscape-procedural.js`, `dreamscape-system-prompt.js`
- `stella.js`, `dashboard.js`, `media.js`, `integrity.js`, `db.js`
- `index.html`, `manifest.json`, `service-worker.js`, `package.json`
- regression tests под новый default и cache name


> **Аудит 2026-12-11:** см. `AUDIT_PROMISE_VS_REALITY_RU.md`. Часть фаз отмечена PARTIAL: код/API есть, end-to-end обещание не выполнено.
