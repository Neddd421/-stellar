# STELLAR v4.6 — технический аудит и результаты

## Объём

Проверялись четыре пересекающихся контура: (1) Hybrid AI/orchestration и Expert Council, (2) Dreamscape scene graph и генерация геометрии, (3) новые retrieval/diagnostic возможности, (4) безопасность, сохранность данных, производительность и регрессии.

## Что изменено

### Hybrid AI / Expert Council

- NEXUS Expert Council выполняет два независимых облачных анализа параллельно и отдельный синтез. Все три запроса используют существующий server-side AI router; API-секреты не помещаются в клиентский архив.
- Передаваемый контекст ограничен восемью нормализованными записями и 1 200 символами содержимого каждой записи.
- JSON промежуточных проходов строго парсится. Ссылки ограничиваются ID реально переданных источников; invalid ID удаляются. Семантическая поддержка утверждений автоматически не доказывается и прямо помечена в метаданных.
- Результаты экспертов не записываются в исходные MindCorpus-записи. В историю Stella попадают только финальный ответ, выбранные ID, provenance и review.
- Client fetch поддерживает `AbortSignal`, client timeout capped at 180 секунд и снятие abort listener в `finally`.

### Dreamscape / 3D

- Добавлен чистый data-only procedural module, не зависящий от Three.js.
- Геометрия ограничена 16 составными частями на объект; размеры примитивов нормализуются в пределах 0.12–12 м.
- Координаты размещений ограничены комнатой; graph-level validation дополнительно проверяет координаты до ±1000 м, размеры в диапазоне (0, 200] м, confidence [0,1], уникальность ID сцен, дублирующие размещения и self-relations.
- Scene diagnostics считают структурную полноту: expected/placed entities, positions, confidence, missing placements, unresolved relations и unknowns. Эти показатели не доказывают, что реконструкция соответствует воспоминанию или реальному пространству.
- При закрытии сцены отключаются observers, события клавиатуры/мыши, animation loop; dispose освобождает уникальные geometry/material/texture и renderer. Поздно завершившийся импорт проверяет, что исходная сцена всё ещё активна.
- Импорт ограничен 8 файлами, 25 МБ на файл, 50 МБ на batch. OBJ/STL и GLTF/GLB имеют собственные лимиты вершин/треугольников/буферов/узлов/индексов.
- GLTF/GLB намеренно поддерживает только ограниченный безопасный subset: GLTF 2.0, triangles, POSITION/NORMAL/TEXCOORD_0, базовые transforms и простые PBR-materials. Unsupported data (sparse accessors, required extensions, animation, skinning, morph targets, non-triangle primitive modes) отклоняется явно.
- SVG и непросматриваемые вложения не встраиваются в отдельное окно приложения; для скачивания используется download flow. Превью открывается только для PNG/JPEG/WebP/PDF.

### Данные / совместимость

- `schemaVersion` сохранён на 41. `architectureVersion` переведён на 4.6.0 в default/load/migrate и в helper обновления исследовательского слоя.
- Существующие user data collections и старый ключ localStorage не переименовывались.
- Manifest, app title, package version и service worker cache namespace обновлены на v4.6.
- Новые скрипты включены в HTML и Service Worker precache в корректном порядке.

## Тестирование

### Автоматические тесты

Успешно выполнено `npm test` в рабочей копии: полный прогон 24 тестовых скриптов завершился успешно. Новый suite охватывает provider routing, Dreamscape JSON, procedural geometry, import-policy contract, Expert Council, migration, Prompt Registry и server smoke; прежний suite охватывает 3D graph, architecture, IndexedDB, local AI runtime, MindCorpus, NEXUS, private vault, store status и другие регрессии.

Тесты provider API используют mocks. IndexedDB rollback suite использует staged mock и не заменяет проверку реальной браузерной IndexedDB на каждом целевом браузере.

### Проверка синтаксиса

Отдельный `node --check` успешно выполнен для всех 93 файлов `.js`, `.mjs` и `.cjs` (без `node_modules`).

## Не выполнено / нельзя подтвердить локально

1. Не предоставлены реальные ключи OpenAI, Anthropic или Gemini. Живые API-запросы, latency, квоты и поведение провайдеров в сети не проверены.
2. В архиве отсутствуют `vendor/web-llm/index.js` и веса Qwen. Проверяется лишь корректность loader-конфигурации и fallback-контракта; фактическая загрузка модели на устройстве не подтверждена.
3. Не выполнялся реальный WebGPU cold start, WebGL визуальная регрессия, проверка touch/keyboard в браузере, тест GPU-лимитов и измерение FPS на физических устройствах.
4. Не проверены все внешние GLTF/GLB производители. Поддерживаемое подмножество описано в release notes; неизвестные обязательные extensions должны быть отклонены.
5. Встроенный Node backend по умолчанию предназначен для localhost. Для public/multi-user production необходимы HTTPS, аутентификация, пользовательская изоляция, CSRF-защита, reverse proxy, persistence/backup policy и отдельное rate limiting.
6. Нельзя доказать отсутствие всех дефектов. Тесты показывают прохождение известных контрактов, а не формальную верификацию приложения.

## Итог

v4.6 добавляет реальные, проверяемые модули, укрепляет ограничения импорта и lifecycle 3D, не повышая schemaVersion пользовательского архива. Релиз можно считать прошедшим доступную автоматическую проверку в Node-среде. Он не должен маркироваться как live-verified для облачных API, локальной WebLLM и физического GPU без дополнительных испытаний.
