# DREAMSPACE AI — Evolution of STELLAR v4.6

**Дата начала эволюции:** 2026-12-11  
**Базовая версия:** STELLAR v4.6 (FLAT-ROOT)  
**Цель:** превратить существующую систему в автономную PWA-систему реконструкции сновидений с **локальным ИИ** согласно мастер-промпту.

## Принципы эволюции

1. **Не ломаем работающее.** Все существующие функции (дневник, MindCorpus, entities, 3D scene graph, procedural geometry, PWA) остаются работоспособными после каждого шага.
2. **Local-first по умолчанию.** Анализ снов и реконструкция 3D используют только локальный runtime (WebLLM). Облачные провайдеры остаются доступными только как явная опция пользователя.
3. **Честность.** Никаких фиктивных ответов ИИ, никаких «модель загружена», если она не загружена. Недоступные возможности помечаются явно.
4. **Мобильный фокус.** Оптимизация под Android Chrome / POCO X8 Pro Max (ограничение памяти, жесты, portrait/landscape).
5. **Поэтапность.** После каждой фазы приложение запускается и проходит существующие smoke-тесты.

## Технический аудит (кратко)

| Область | Статус v4.6 | Решение эволюции |
|---------|-------------|------------------|
| Runtime | WebLLM (MLC) + Qwen3 0.6/1.7B | Primary. Добавить RuntimeAdapter для возможной замены. |
| GGUF | Нет прямого | Через WebLLM (MLC формат). Прямой GGUF — будущий fallback (wllama). |
| Cloud AI | Server proxy + .env | Остаётся, но **не** является путём по умолчанию для Dreamscape. |
| Структура | Flat JS | Постепенная модуляризация + документирование границ. |
| Scene Graph | Есть + JSON Schema | Усилить uncertainty, source (explicit/inferred/user_confirmed). |
| Character/Location Memory | Entities + timeline | Выделить явные Character Memory / Location Memory. |
| Drawing Importer | Ограниченный | Расширить (PNG/JPG/SVG/PDF + overlay). |
| Model Manager | Минимальный | Полноценный: импорт, статус памяти, unload, тест. |
| Offline cold-start | Требует vendor + кэш весов | Документировать + улучшить UI-индикаторы. |

## Фазы

### PHASE 1 — Local-first hardening + UI alignment (завершена 2026-12-11)
- [x] Документ эволюции
- [x] Локальный WebLLM — провайдер по умолчанию для Dreamscape
- [x] Улучшенные индикаторы состояния модели / offline (карточка на Dashboard + тексты Stella)
- [x] Навигация: выделен блок 00 · DREAMSPACE AI (Главная, Дневник, 3D Worlds, Персонажи, AI Models, Чертежи, Настройки)
- [x] Обновление манифеста и названий (DREAMSPACE / STELLAR Dreamspace)
- [x] Усиление предупреждений о приватности и отсутствии облачной отправки
- [x] Версия 4.6.1-dreamspace, новый cache SW

### PHASE 2 — Model Manager + надёжный offline AI
- Полноценный UI управления моделями
- Проверка WebGPU / памяти
- Явный статус «модель загружена / выгружена»
- Поддержка same-origin vendor/web-llm

### PHASE 3 — Dream Analyzer (строгий)
- Промпты с правилами uncertainty
- Source tracking (explicit / inferred / user_confirmed)
- Schema validation + нормализация
- Оригинал текста пользователя никогда не перезаписывается

### PHASE 4 — Scene Graph hardening
- Координатная система + относительные позиции
- Редактирование объектов вручную
- Diagnostics (unknowns, confidence)

### PHASE 5 — Procedural 3D режимы
- BLOCKOUT / SCHEMATIC / DREAMLIKE
- Transform Controls, Raycasting, mobile gestures

### PHASE 6 — Character & Location Memory
- Предложения совпадений (не автоматическое слияние)
- Пользовательское подтверждение

### PHASE 7–10
- Drawing Importer + overlay
- Экспорт GLB / ZIP проекта
- Adaptive Performance Manager
- Полное offline-тестирование

## Критические запреты (соблюдаются)

- Не отправлять содержимое дневника во внешние сервисы без явного выбора пользователя.
- Не имитировать работу нейросети.
- Не выдумывать размеры, материалы, цвета, объекты.
- Не скрывать отсутствие WebGPU / модели.
- Не добавлять обязательные сетевые запросы в рабочий режим.

## Как запускать после изменений

```bash
cd dreamspace
npm start
# → http://127.0.0.1:8787
```

Тесты:
```bash
npm test
```

## Следующий конкретный шаг

После сохранения этого документа — изменение default-провайдера Dreamscape на `webllm` и обновление UI/индикаторов.
