const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = { window: null, S: {}, Math, Number, String, Object, Array, Set, Map };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'dreamscape-procedural.js'), 'utf8'), context, { filename: 'dreamscape-procedural.js' });
const spatial = context.S.dreamscape.procedural;

const table = spatial.describeObject({ name: 'Стол', dimensions: [2, 1, 1] });
assert.equal(table.shape, 'table');
assert.equal(table.parts.length, 5, 'table has a top and four legs');
const stairs = spatial.describeObject({ shape: 'stairs', dimensions: [3, 2, 4] });
assert.equal(stairs.parts.length, 8, 'staircase is built from bounded step geometry');
const tree = spatial.describeObject({ shape: 'tree' });
assert.deepEqual(Array.from(tree.parts.map(part => part.role)), ['trunk', 'foliage']);
const complex = spatial.describeObject({ shape: 'bridge', dimensions: [1000, 0, 1000] });
assert.ok(complex.parts.length <= 16, 'geometry part count is capped');
assert.ok(complex.dimensions.every(value => Number.isFinite(value) && value >= 0.12 && value <= 12));

const clamped = spatial.resolvePosition([100, -10, -100], { x: 0, y: 0, z: 0 }, { width: 10, depth: 8, height: 3 });
assert.deepEqual({ ...clamped }, { x: 4.65, y: 0, z: -3.65 });
const fallback = spatial.resolvePosition([null, NaN, 1], { x: 2, y: 0.4, z: 3 }, { width: 12, depth: 10, height: 4 });
assert.deepEqual({ ...fallback }, { x: 2, y: 0.4, z: 1 });

const audit = spatial.auditGraph({
  scenes: [{
    title: 'Комната', characters: ['Мира'], objects: ['Ключ'],
    characterPlacements: [{ name: 'Мира', position: [0, 0, 0], confidence: 0.8 }],
    objectPlacements: [], spatialRelations: [{ from: 'Мира', to: 'Несуществующая дверь', relation: 'next_to' }]
  }], unknowns: ['Цвет двери неясен']
});
assert.equal(audit.expectedEntities, 2);
assert.equal(audit.placedEntities, 1);
assert.equal(audit.placementCoverage, 50);
assert.equal(audit.explicitPositionCoverage, 100);
assert.equal(audit.confidenceCoverage, 100);
assert.equal(audit.unresolvedRelations.length, 1);
assert.equal(audit.missingPlacements[0].entity, 'ключ');
assert.equal(audit.unknowns, 1);
assert.equal(audit.notes.length, 2);

console.log('DREAMSCAPE procedural regression PASS: primitive grammar, geometry caps, deterministic coordinates, spatial diagnostics, and evidence-boundary labels.');
