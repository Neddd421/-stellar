const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

(async () => {
  const calls = [];
  const validSource = { sourceKey: 'dream:42', sourceType: 'dream', source: 'Дневник', date: '2026-12-01', title: 'Запись', excerpt: 'В записи описана синяя дверь.', tags: ['дверь'] };
  const context = {
    console, Math, Date, JSON, Object, Array, String, Number, Set, Map, Promise,
    window: null,
    S: { ai: { orchestrator: {
      buildContext: () => ({ records: [validSource] }),
      async generateCloud(options) {
        calls.push(options);
        if (options.system.includes('скептический рецензент')) return {
          provider: 'openai', model: 'test-model', fallbackUsed: false,
          text: JSON.stringify({ challenges: ['Одна запись не доказывает повторяемость.'], alternativeInterpretations: ['Возможна единичная деталь.'], contraryEvidence: [], missingEvidence: ['Нет независимых записей.'], confidenceLimits: ['Выборка мала.'] })
        };
        if (options.system.includes('аналитик доказательств')) return {
          provider: 'openai', model: 'test-model', fallbackUsed: false,
          text: JSON.stringify({ findings: [{ claim: 'В одной записи упоминается синяя дверь.', sourceIds: ['dream:42', 'made-up:id'], confidence: 'medium' }], uncertainties: ['Нет данных о цвете в других записях.'], answerableParts: ['Что записано в источнике'] })
        };
        return {
          provider: 'openai', model: 'test-model', fallbackUsed: false,
          text: 'В одном источнике указана синяя дверь [[dream:42]]. Несуществующая запись [[fake:id]] не должна пройти аудит.'
        };
      }
    } } }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'nexus-expert-council.js'), 'utf8'), context, { filename: 'nexus-expert-council.js' });

  const council = context.S.ai.council;
  const result = await council.run({ question: 'Что известно о двери?', provider: 'openai', sources: [validSource] });
  assert.equal(calls.length, 3, 'two parallel expert passes plus one synthesis pass');
  assert.equal(calls[0].maxTokens, 1100);
  assert.equal(calls[1].maxTokens, 900);
  assert.deepEqual(Array.from(calls.slice(0, 2).map(x => x.json)), [true, true]);
  assert.equal(result.analysis.findings.length, 1);
  assert.deepEqual(Array.from(result.analysis.findings[0].sourceIds), ['dream:42'], 'unknown analyst source IDs are discarded');
  assert.equal(result.review.challenges.length, 1);
  assert.deepEqual(Array.from(result.citationIds), ['dream:42']);
  assert.equal(result.invalidCitations.length, 1);
  assert.ok(result.answer.includes('[ссылка на отсутствующий источник удалена]'));
  assert.equal(result.audit.semanticSupportVerified, false);
  assert.equal(result.audit.citationIdsValidated, true);

  const normalized = council.normalizeSources(Array.from({ length: 10 }, (_, index) => ({ id: 'id' + index })));
  assert.equal(normalized.length, 8, 'source context is capped');
  assert.throws(() => council.parseAgentJSON('not json', 'test'), /невалидный JSON/);
  const audit = council.auditCitations('x [[dream:42]] y [[bad]]', council.normalizeSources([validSource]));
  assert.deepEqual(Array.from(audit.ids), ['dream:42']);
  assert.deepEqual(Array.from(audit.invalid), ['bad']);

  console.log('NEXUS Expert Council regression PASS: two parallel reviewers, bounded context, strict JSON handling, valid-ID filtering, and unverified-citation sanitization.');
})().catch(error => { console.error(error); process.exitCode = 1; });
