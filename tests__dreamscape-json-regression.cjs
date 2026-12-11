const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {
  console,
  Math,
  Date,
  JSON,
  Object,
  Array,
  String,
  Number,
  Boolean,
  RegExp,
  Error,
  Set,
  Map,
  Promise,
  window: null,
  S: { utils: { esc: value => String(value ?? ''), toast() {}, hash: () => 'hash' }, modules: {} },
  document: {},
  THREE: {}
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, 'dreamscape-schema.js'), 'utf8'), context, { filename: 'dreamscape-schema.js' });
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, 'dreamsim.js'), 'utf8'), context, { filename: 'dreamsim.js' });
const schemaFile = JSON.parse(fs.readFileSync(require('node:path').join(__dirname, 'schemas__dreamscape-scene-graph.schema.json'), 'utf8'));
assert.equal(context.DREAMSCAPE_SCENE_GRAPH_SCHEMA.$id, schemaFile.$id);

const dreamsim = context.S.modules.dreamsim;
const graph = dreamsim.parseSceneGraph(JSON.stringify({
  scenes: [{ id: 'scene-a', order: 0, title: 'Комната', description: 'Большая комната', actions: [], characters: [], objects: [], characterPlacements: [], objectPlacements: [], spatialRelations: [], dimensions: [8, 3, 6], camera: { position: [0, 1.6, 8], target: [0, 1, 0] } }],
  locations: [{ name: 'Комната', dimensions: [8, 3, 6], confidence: 0.9 }],
  characters: [], objects: [], events: [{ order: 0, description: 'Вход в комнату' }],
  unknowns: ['Цвет стен не указан'], provenance: {}, worldStyle: { palette: ['синий'], visualNotes: [] }
}));
assert.equal(graph.scenes.length, 1);
assert.equal(graph.scenes[0].id, 'scene-a');
assert.deepEqual(Array.from(graph.provenance.sourceDreamIds), []);
assert.deepEqual(Array.from(dreamsim.validateSceneGraph({ scenes: [{ title: 'Без ID' }] }).scenes.map(x => x.id)), ['scene_1']);
assert.throws(() => dreamsim.parseSceneGraph('{invalid'), /невалидный JSON/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [] }), /не должен быть пустым/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ id: 'same' }, { id: 'same' }] }), /должны быть уникальными/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ dimensions: [1, 2] }] }), /три конечные координаты/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ objectPlacements: [{ name: 'Стол', confidence: 1.2 }] }] }), /от 0 до 1/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ spatialRelations: [{ from: 'A', to: 'B', relation: 'teleport' }] }] }), /неизвестное spatialRelations.relation/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ dimensions: [201, 2, 2] }] }), /размеры больше 0 и не более 200 м/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ camera: { position: [0, 0, 1001] } }] }), /безопасный диапазон ±1000 м/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ objectPlacements: [{ name: 'Стол' }, { name: ' стол ' }] }] }), /повторное размещение сущности/);
assert.throws(() => dreamsim.validateSceneGraph({ scenes: [{ spatialRelations: [{ from: 'Стол', to: 'стол', relation: 'next_to' }] }] }), /не может связывать объект с самим собой/);
assert.match(dreamsim.validateJsonSchema({ scenes: [{ id: 'a', title: 'scene', actions: ['x', 7] }] }, schemaFile).join(' '), /scenes\[0\]\.actions\[1\]/);
assert.ok(dreamsim.validateJsonSchema({ scenes: [{ id: 'a', title: 'scene', camera: { position: [0, 0, 1001] } }] }, schemaFile).some(error => /значение больше максимума/.test(error)), 'JSON Schema independently enforces coordinate bounds');
console.log('Dreamscape JSON regression PASS: parse, defaults, required scenes, unique IDs, coordinate triples, confidence range, coordinate and dimension bounds, duplicate placements, self-relations, and relation enums.');
