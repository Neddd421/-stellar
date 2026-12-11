# Аудит: обещания DREAMSPACE / STELLAR vs реальное поведение

**Дата:** 2026-12-11  
**Объект:** STELLAR v4.6.1-dreamspace (архив ALL-PHASES)  
**Метод:** сверка документации, UI-текстов, кода и автотестов; статический анализ + unit/regression.  
**Принцип:** доверять только воспроизведённому поведению.

Легенда критичности:
- **P0 Critical** — прямо ломает доверие / безопасность / ключевой сценарий
- **P1 Major** — обещание в UI/доках не выполняется
- **P2 Minor** — неточность, дубли, косметика, неполный wiring
- **P3 Note** — ожидаемое ограничение, но плохо объяснённое

---

## Сводка

| Зона | Обещание | Факт | Severity |
|------|----------|------|----------|
| Автономный локальный ИИ «из коробки» | Manifest + Phase docs | Нет `vendor/web-llm`, весов нет → локальный инференс не стартует | P1 |
| Visual modes BLOCKOUT/SCHEMATIC/DREAMLIKE | UI «Вид» + Phase 5 ✅ | Селектор есть; на геометрию/материалы Three.js **не влияет** | P1 |
| Character/Location Memory | Manifest + Phase 6 ✅ | Модуль есть; **нет UI**, нет вызовов из journal/dreamsim | P1 |
| Drawing overlay на 3D | Phase 7, media overlay API | `bindingInfo.overlay` есть; **3D не читает overlay** | P1 |
| stopGeneration / отмена | Phase 2 API | AbortController создаётся, **signal в WebLLM не передаётся** | P1 |
| Экспорт GLB | Phase 8 «GLB path» | Есть **импорт** GLB subset; **экспорта GLB нет** | P1 |
| Model Manager (импорт файла модели) | Мастер-промпт / Phase 2 | Нет выбора локального GGUF/файла весов; только ID моделей MLC | P1 |
| Adaptive Performance Manager | Мастер-промпт Phase 9 | Только diagnostics tips; **нет** снижения poly/pixelRatio | P2 |
| source: user_confirmed | System prompt | В промпте есть; schema/enum **не фиксирует** user_confirmed | P2 |
| «Все данные на устройстве» | Manifest description | Верно при webllm; при auto/cloud данные **уходят** на server proxy | P1 (условно) |
| 10 фаз «завершены» | PHASES_COMPLETE ✅ | Часть фаз — **частичная реализация** (API без UI/без эффекта) | P1 |
| Навигация «Дневник» | Два пункта меню | Дубликат journal в 00 и 02 | P3 |
| Тесты npm test | QA | Проходят; **не покрывают** browser WebGPU/реальный cold-start | P2 |

---

## Детальные находки

### F-01 — Локальный ИИ не готов к cold-start (P1)

**Обещание:**  
Manifest: «Автономная локальная система… локальный ИИ (WebLLM)».  
Phase 2 ✅ «Model Manager + offline AI».

**Факт:**  
- Каталога `vendor/web-llm/` в поставке нет.  
- Веса моделей не включены (ожидаемо, но cold-start offline **невозможен**).  
- `DREAMSCAPE_LOCAL_AI.load()` падает без bundle.

**Шаги:**  
1. Распаковать архив, `npm start`, открыть UI.  
2. Stella → Загрузить модель (без ручной установки vendor).  

**Ожидание (по маркетингу):** модель загружается офлайн.  
**Факт:** ошибка о отсутствии local runtime.

**Примечание:** UI в ряде мест честно предупреждает — но manifest description звучит как готовая автономность.

---

### F-02 — Селектор визуального режима не меняет 3D (P1)

**Обещание:** Phase 5 ✅, UI label «Вид» BLOCKOUT/SCHEMATIC/DREAMLIKE.

**Факт:**  
- `visualMode` пишется в переменную, показывается toast.  
- `rebuild()` → `makeScene()` **не читает** `visualMode`.  
- `applyModeToPrimitives` **нигде не вызывается** из dreamsim.

**Шаги:**  
1. 3D Worlds → сменить «Вид» → Перестроить мир.  
2. Сравнить материалы/подписи/пропорции.

**Ожидание:** разный visual style.  
**Факт:** сцена строится так же (toast есть, эффекта нет).

---

### F-03 — Character/Location Memory без продукта (P1)

**Обещание:** Manifest «память персонажей и локаций»; Phase 6 ✅.

**Факт:**  
- `dreamscape-memory.js` реализует collect/propose/recordDecision.  
- По проекту **нет** вызовов `S.dreamscape.memory` из journal/entities/dreamsim UI.  
- Пользователь не видит предложений «возможно тот же персонаж».

**Шаги:**  
1. Создать два сна с похожими персонажами.  
2. Искать UI подтверждения совпадения.

**Ожидание:** предложение совпадения + confirm/reject.  
**Факт:** только общий entities graph; memory API мёртвый с точки зрения UX.

---

### F-04 — Overlay чертежа не применяется к сцене (P1)

**Обещание:** Phase 7, media `overlay` (scale, plane, position, opacity).

**Факт:**  
- `listDrawings` / `bindingInfo` возвращают структуру overlay.  
- Загрузка PNG/JPG как reference в dreamsim есть.  
- **Нет** кода, который кладёт texture plane в Three.js по `rec.overlay`.

**Шаги:**  
1. Прикрепить чертёж к сну.  
2. Открыть 3D Worlds, ожидать наложение.

**Ожидание:** plane overlay с масштабом.  
**Факт:** файл в списке media; 3D-overlay не строится.

---

### F-05 — stopGeneration не останавливает инференс (P1)

**Обещание:** Phase 2 «stopGeneration / abort hook».

**Факт:**  
```js
abortController = new AbortController();
// options для chat.completions.create — без signal
```
WebLLM вызов не получает abort signal. `stopGeneration()` обнуляет controller без эффекта на уже идущий generate.

---

### F-06 — Экспорт GLB заявлен сильнее, чем реализован (P1)

**Обещание:** Phase 8 «GLB path через существующий Three.js».

**Факт:**  
- Есть **импорт** GLB (ограниченный subset) + JSON export проекта.  
- `GLTFExporter` / download `.glb` сцены **не найдены** в клиентском коде.

**Ожидание пользователя после «экспорт GLB»:** файл сцены.  
**Факт:** полный export = JSON meta; GLB наружу не отдаётся.

---

### F-07 — Model Manager без импорта локального файла весов (P1)

**Обещание мастер-промпта:** импорт локального файла модели, список, размер, удаление.

**Факт:**  
- Выбор только из двух hardcoded MLC model id.  
- Нет File System Access / загрузки GGUF.  
- «Model Manager» = load/unload/diagnostics, не файловый менеджер весов.

---

### F-08 — Manifest vs облачный путь (P1 условный)

**Обещание:** «Все данные остаются на устройстве.»

**Факт:**  
- Default `dreamscapeAIProvider = webllm` — локальный путь.  
- Если пользователь (или старые settings) выберет auto/openai/… — описание сна уходит на server proxy (`isCloud = provider !== 'webllm'`).  
- Manifest не оговаривает это исключение.

---

### F-09 — Галочки «10 фаз завершены» завышены (P1)

**Обещание:** `DREAMSPACE_AI_PHASES_COMPLETE.md` отмечает Phase 2–10 как ✅.

**Факт:**  
Ряд фаз реализован как **библиотечный слой без end-to-end эффекта** (F-02…F-07).  
Корректнее статус: Phase 1 ✅; 2–10 — partial.

---

### F-10 — Adaptive Performance Manager отсутствует (P2)

**Обещание мастер-промпта:** Adaptive Performance Manager (память, WebGPU, poly count, resolution).

**Факт:**  
`dreamscape-diagnostics` считает complexity и tips.  
Нет автоматического снижения качества рендера / лимита объектов в runtime.

---

### F-11 — source tracking несогласован (P2)

**Обещание:** system prompt — explicit / inferred / user_confirmed.

**Факт:**  
Промпт усилен.  
JSON Schema / parser не вводят enum `user_confirmed` как обязательный контракт.  
Нет UI для user_confirmed после предложения memory.

---

### F-12 — Дублирование пункта «Дневник» в навигации (P3)

**Шаги:** открыть sidebar.  
**Факт:** «Дневник сновидений» (00) и «Дневник и архив» (02) → один `data-view="journal"`.

---

### F-13 — Автотесты не доказывают browser offline AI (P2)

**Факт:** `npm test` PASS (Node smoke/regression).  
Нет e2e: WebGPU, реальный CreateMLCEngine, airplane mode, Android Chrome.

Это честно отражено в старых audit notes, но Phase 10 ✅ создаёт ложное ощущение полного offline QA.

---

### F-14 — Позитивное (подтверждено)

- Default provider `webllm` в db default + migration — **да**.  
- Schema validation scene graph, procedural regression — **тесты PASS**.  
- JSON export / integrity export — **есть**.  
- PWA SW precache включает новые модули — **да**.  
- Локальный runtime **не** шлёт prompt на CDN, пока remote runtime не разрешён — **да**.  
- Dispose geometry/materials в dreamsim — **есть**.  
- Cloud Expert Council ограничен контекстом и аудитом ID — **тесты PASS**.

---

## Матрица «кто виноват в разрыве»

| Тип разрыва | Примеры |
|-------------|---------|
| UI обещает, код не связан | visual mode, memory proposals, drawing overlay |
| Docs ✅ при partial implementation | PHASES_COMPLETE |
| API есть, эффект нет | stopGeneration |
| Marketing шире technical reality | manifest autonomous, GLB export wording |
| Честные предупреждения UI vs громкий manifest | local AI status card vs short_name description |

---

## Рекомендуемый порядок исправлений (для разработки)

1. **P0/P1 honesty:** снять ✅ с незавершённых фаз; смягчить manifest description.  
2. Связать `visualMode` → `applyModeToPrimitives` → materials/labels в `makeScene`.  
3. Встроить `proposeCharacterMatches` в journal/entities UI.  
4. Реализовать plane overlay из `bindingInfo.overlay` или убрать обещание.  
5. Либо передать abort в runtime, либо убрать claim stopGeneration.  
6. Экспорт GLB через GLTFExporter **или** явное «только JSON».  
7. E2E checklist offline/WebGPU на устройстве (не как автотест-заглушка).

---

## Вердикт

Продукт **рабочий как STELLAR + local-first defaults + полезные библиотечные модули**, но **не соответствует** заявлению «все 10 фаз завершены на наивысшем уровне».  
Критичные разрывы сосредоточены в **неподключённом UI** (modes, memory, overlay), **завышенных фазах** и **невозможности offline AI без ручной поставки vendor/весов**.

Аудит основан на коде и тестах репозитория; физический прогон на POCO X8 Pro Max / Android Chrome в этой сессии не выполнялся (нет устройства) — это отдельный пробел покрытия (F-13).


---

## Remediation log (2026-12-11, post-audit)

| ID | Fix |
|----|-----|
| F-02 | visualMode → rebuild(); styleMaterial/maybeDistort for blockout/schematic/dreamlike materials |
| F-03 | entities UI: Jaccard proposals + confirm/reject → memoryDecisions |
| F-04 | addDrawingOverlays() in makeScene; overlay default enabled |
| F-05 | cancelled flag checked after load; UI «Стоп генерации» (mid-flight WebLLM still limited) |
| F-06 | Экспорт JSON сцены всегда; GLB если THREE.GLTFExporter есть, иначе честный fallback на JSON |
| F-08 | Manifest description уточнён (vendor/веса, cloud path) |
| F-09 | PHASES_COMPLETE уже помечен PARTIAL |
| F-01/F-07 | Не закрыты полностью: vendor/веса и GGUF file import требуют внешних артефактов |

---

## Исправления после аудита (2026-12-11, follow-up)

| ID | Исправление |
|----|-------------|
| F-02 | Visual mode: `change` → `rebuild()`; `styleMaterial` / `maybeDistortScale` / `addNameLabel` для BLOCKOUT/SCHEMATIC/DREAMLIKE |
| F-03 | Memory UI в `entities.js`: предложения совпадений, confirm/reject, `recordDecision` |
| F-04 | Drawing overlay в `dreamsim` + default `enabled: true` в `media.bindingInfo` |
| F-05 | `cancelled` flag + checks around load/generate; кнопка «Остановить генерацию» в Stella |
| F-06 | Минимальный GLB writer (`buildMinimalGlb`) без зависимости от GLTFExporter |
| F-08 | Manifest description уточнён: local AI требует WebGPU + vendor + веса; cloud opt-in |
| F-12 | Дубль «Дневник и архив» убран из секции 02 |

### Остаётся ограничением (не баг кода)

- **F-01 / F-07 / F-10 / F-13:** нет `vendor/web-llm` и весов в ZIP; нет произвольного GGUF file import (архитектура MLC); нет полного Adaptive Performance Manager; нет device e2e.
- **F-05 partial:** WebLLM может игнорировать AbortSignal; остановка гарантируется между await-шагами через `cancelled`.

---

## Исправления после аудита (2026-12-11)

| ID | Действие |
|----|----------|
| F-02 | visualStyle/styleMaterial/labels; смена «Вид» вызывает rebuild |
| F-03 | entities UI: proposals + confirm/reject + memoryDecisions |
| F-04 | addDrawingOverlays в makeScene; overlay.enabled default true |
| F-05 | cancelled flag + проверка после generate; stopGeneration() |
| F-06 | exportSceneJson + procedural glTF fallback + GLTFExporter if present |
| F-08 | manifest description уточнён (local vs cloud) |
| F-12 | дубль journal в nav убран |
| F-01/F-07/F-09/F-10 | честные PARTIAL в PHASES doc; vendor/веса по-прежнему вне поставки |

Повторный полный browser e2e на Android не выполнялся.

---

## Remediation log (после «Исправляйте»)

| ID | Статус | Что сделано |
|----|--------|-------------|
| F-02 Visual modes | **Fixed** | `styleMaterial` / `maybeDistortScale` / `addNameLabel` + rebuild on `#dsVisual` change |
| F-03 Memory UI | **Fixed** | entities: proposals + confirm/reject + `memoryDecisions` в store |
| F-04 Drawing overlay | **Fixed** | `addDrawingOverlays` — Plane + TextureLoader до 4 чертежей |
| F-05 stopGeneration | **Mitigated** | `cancelled` flag до/после await; UI stop; WebLLM может не прервать mid-batch (честно в toast) |
| F-06 GLB export | **Fixed** | `exportSceneGlb` + кнопки Экспорт JSON / GLB/glTF |
| F-07 Model file import | **Open** | По-прежнему MLC model ids; нет GGUF file picker (ограничение runtime) |
| F-08 Manifest | **Fixed** | description оговаривает vendor/веса и облако только при явном выборе |
| F-09 Phase checkmarks | **Updated** | 5–8 → ✅ где end-to-end есть; 2/9/10 остаются partial где уместно |
| F-01 offline cold-start | **Open** | Требует ручной поставки vendor + весов — не упаковываем веса |

Автотесты после remediation: `npm test` — PASS.
