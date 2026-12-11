# STELLAR 4.2 — Integrity & Reliability Patch

## Исправления по независимому аудиту v4.1

- Private Vault отключается через единую readwrite-транзакцию IndexedDB: зашифрованные данные заменяются расшифрованными данными и медиа, secure payload очищается, а маркер `vaultMode=disabled` фиксируется атомарно. При ошибке до commit исходный зашифрованный payload остаётся на месте; при аварии после commit маркер позволяет восстановить корректное состояние при следующем запуске.
- Повторное открытие IndexedDB после reject больше не использует навсегда отклонённый Promise; соединение закрывается при `versionchange`.
- Memory Time Machine сравнивает одинаковую каноническую проекцию записи; fingerprint учитывает дату, теги и AI-аннотации.
- NEXUS Graph и Graph RAG используют согласованное распознавание explicit references, включая ID/key-ссылки, `from`/`to`, `targetId`, `lifeEventId`, `mediaId`, `hypothesisId`, `knowledgeEntryId`, `sourceKeys` и другие поля по общей схеме именования.
- Экспорт Life Graph включает события, найденные связи, основания сходства и связанные записи.
- Статус сохранения меняется на «сохранено» только после завершения Promise сохранения; ошибка commit отображается как ошибка.
- `SpeechRecognition.onend` старой сессии больше не перезаписывает статус новой сессии.
- Редактирование события жизни включает категорию и теги.

## Версионирование и проверка

- Architecture version: 4.2.0.
- Schema version: 41 (структура хранилища не менялась).
- Service worker cache: `stellar-v4-2`.
- Node regression/smoke tests и `node --check` повторно выполняются на этой сборке.
- Полноценный browser E2E, физический Android/Poco, реальные browser IndexedDB fault-injection и нагрузка 10k/50k/100k остаются отдельными обязательными проверками; PASS этих сценариев не заявляется.
