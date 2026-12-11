# DREAMSPACE AI — Phase 1 Evolution Log

**База:** STELLAR v4.6  
**Дата:** 2026-12-11  
**Версия:** 4.6.1-dreamspace

## Что сделано в Phase 1

### Local-first hardening
- `dreamscapeAIProvider` по умолчанию установлен в `webllm` (и в defaultData, и в миграции).
- UI выбора провайдера: локальный WebLLM стоит первым и помечен как «рекомендуется».
- Тексты настроек Stella/DREAMSPACE переписаны: подчёркнуто, что облако — явная опция, данные при локальном режиме не покидают устройство.
- Системный промпт сохранён и усилен формулировками про uncertainty / source tracking.

### UI / Branding
- Title, brand и PWA manifest обновлены: **STELLAR v4.6 · DREAMSPACE AI**.
- Добавлен выделенный блок навигации **00 · DREAMSPACE AI** с 6 ключевыми пунктами (Главная, Дневник, 3D Worlds, Персонажи, AI Models, Чертежи/медиа, Настройки).
- Dashboard hero переписан под миссию локальной реконструкции сновидений.
- На главной добавлена карточка «Статус локального ИИ · DREAMSPACE» с честными требованиями (WebGPU + vendor bundle + веса).

### PWA / Cache
- Service Worker cache name: `stellar-v4-6-dreamspace`.
- package.json version: `4.6.1-dreamspace`.

### Документация
- Создан `DREAMSPACE_AI_EVOLUTION.md` с аудитом, принципами и дорожной картой Phase 1–10.
- Этот файл — журнал Phase 1.

## Что остаётся (Phase 2+)
- Полноценный Model Manager (импорт локальных файлов, оценка памяти, тест производительности).
- Same-origin WebLLM vendor bundle (не входит в ZIP).
- Усиление Dream Analyzer (явный source: explicit | inferred | user_confirmed).
- Режимы визуализации BLOCKOUT / SCHEMATIC / DREAMLIKE.
- Character Memory / Location Memory с предложениями совпадений (без авто-слияния).
- Drawing Importer + overlay на 3D.
- Adaptive Performance Manager.
- Полный offline cold-start test на Android.

## Как проверить
```bash
npm start
# http://127.0.0.1:8787
npm test
```

Локальная модель не стартует без `vendor/web-llm/index.js` и весов — это ожидаемое и честно отображаемое ограничение.
