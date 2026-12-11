/**
 * DREAMSCAPE procedural geometry + spatial diagnostics.
 * Pure data functions only: no Three.js dependency, no mutation of source records.
 */
window.S = window.S || {};
S.dreamscape = S.dreamscape || {};
S.dreamscape.procedural = (() => {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const toNumbers = value => {
    if (Array.isArray(value)) return value.map(Number).filter(Number.isFinite);
    return (String(value ?? '').match(/-?\d+(?:[.,]\d+)?/g) || [])
      .map(value => Number(value.replace(',', '.'))).filter(Number.isFinite);
  };
  const text = value => String(value ?? '').trim();
  const norm = value => text(value).toLocaleLowerCase().replace(/\s+/g, ' ');

  const DEFAULTS = Object.freeze({
    table: [1.5, 0.9, 1.0], chair: [0.75, 1.2, 0.75], bed: [1.8, 0.65, 2.1],
    stairs: [2.4, 1.8, 3.2], tree: [2.2, 4.2, 2.2], bridge: [3.8, 0.7, 1.8],
    arch: [2.4, 2.8, 0.5], portal: [2.2, 2.8, 0.4], door: [1.0, 2.2, 0.16],
    lamp: [0.45, 2.0, 0.45], sphere: [1, 1, 1], cylinder: [0.8, 1.2, 0.8],
    cone: [1, 1.2, 1], plane: [1, 0.08, 1], box: [0.8, 0.8, 0.8]
  });

  function resolveShape(value) {
    const shape = norm(value);
    if (/стол|table/.test(shape)) return 'table';
    if (/стул|кресл|chair|armchair/.test(shape)) return 'chair';
    if (/кроват|диван|bed|sofa/.test(shape)) return 'bed';
    if (/лестниц|ступен|stairs/.test(shape)) return 'stairs';
    if (/дерев|ёлк|елк|tree/.test(shape)) return 'tree';
    if (/мост|bridge/.test(shape)) return 'bridge';
    if (/арка|arch/.test(shape)) return 'arch';
    if (/портал|portal/.test(shape)) return 'portal';
    if (/двер|door/.test(shape)) return 'door';
    if (/ламп|фонар|lamp|light/.test(shape)) return 'lamp';
    if (/шар|мяч|сфер|sphere/.test(shape)) return 'sphere';
    if (/цилинд|столб|труба|cylinder/.test(shape)) return 'cylinder';
    if (/конус|cone/.test(shape)) return 'cone';
    if (/плоск|лист|plane/.test(shape)) return 'plane';
    return 'box';
  }

  function normalizeDimensions(entity, shape) {
    const raw = toNumbers(entity?.dimensions ?? entity?.size);
    const fallback = DEFAULTS[shape] || DEFAULTS.box;
    return [0, 1, 2].map(index => clamp(raw[index] || fallback[index], 0.12, 12));
  }

  function part(type, dimensions, position, role = 'body') {
    return {
      type, dimensions, position, role };
  }

  /** Return bounded, deterministic primitives for a named object shape. */
  function describeObject(entity = {}) {
    const shape = resolveShape(entity.shape || entity.form || entity.type || entity.name);
    const [x, y, z] = normalizeDimensions(entity, shape);
    const parts = [];
    const addBox = (dims, pos, role) => parts.push(part('box', dims, pos, role));
    const addCylinder = (dims, pos, role) => parts.push(part('cylinder', dims, pos, role));
    const addSphere = (dims, pos, role) => parts.push(part('sphere', dims, pos, role));
    const addCone = (dims, pos, role) => parts.push(part('cone', dims, pos, role));

    switch (shape) {
      case 'table': {
        const legW = Math.max(0.08, Math.min(0.18, x * 0.08));
        addBox([x, Math.max(0.08, y * 0.12), z], [0, y * 0.82, 0], 'surface');
        for (const sx of [-1, 1]) for (const sz of [-1, 1])
          addBox([legW, y * 0.78, legW], [sx * (x / 2 - legW), y * 0.39, sz * (z / 2 - legW)], 'support');
        break;
      }
      case 'chair': {
        const seatY = y * 0.48;
        addBox([x, Math.max(0.1, y * 0.1), z * 0.86], [0, seatY, z * 0.06], 'surface');
        addBox([x, y * 0.48, Math.max(0.1, z * 0.12)], [0, y * 0.76, -z * 0.37], 'backrest');
        for (const sx of [-1, 1]) for (const sz of [-1, 1])
          addBox([Math.max(0.07, x * 0.1), y * 0.46, Math.max(0.07, z * 0.1)], [sx * x * 0.4, y * 0.23, sz * z * 0.36], 'support');
        break;
      }
      case 'bed':
        addBox([x, y * 0.42, z], [0, y * 0.34, 0], 'frame');
        addBox([x * 0.92, y * 0.12, z * 0.78], [0, y * 0.61, z * 0.02], 'mattress');
        addBox([x * 0.94, y * 0.18, z * 0.1], [0, y * 0.7, -z * 0.43], 'headboard');
        addBox([x * 0.34, y * 0.06, z * 0.18], [0, y * 0.7, -z * 0.26], 'pillow');
        break;
      case 'stairs': {
        const count = 8, stepDepth = z / count, stepHeight = y / count;
        for (let index = 0; index < count; index++) {
          const height = stepHeight * (index + 1);
          const depth = z - index * stepDepth;
          addBox([x, height, stepDepth], [0, height / 2, z / 2 - depth / 2], 'step');
        }
        break;
      }
      case 'tree':
        addCylinder([Math.max(0.12, x * 0.16), y * 0.48, Math.max(0.12, z * 0.16)], [0, y * 0.24, 0], 'trunk');
        addCone([x, y * 0.72, z], [0, y * 0.67, 0], 'foliage');
        break;
      case 'bridge':
        addBox([x, y * 0.18, z], [0, y * 0.36, 0], 'deck');
        for (const side of [-1, 1]) {
          addBox([x, y * 0.12, Math.max(0.08, z * 0.07)], [0, y * 0.78, side * z * 0.43], 'railing');
          for (let index = 0; index < 4; index++)
            addBox([Math.max(0.07, x * 0.035), y * 0.58, Math.max(0.07, z * 0.07)],
              [-x * 0.4 + index * x * 0.27, y * 0.42, side * z * 0.43], 'post');
        }
        break;
      case 'arch':
      case 'portal': {
        const thickness = Math.max(0.12, Math.min(0.35, x * 0.12));
        addBox([thickness, y, z], [-x / 2 + thickness / 2, y / 2, 0], 'pillar');
        addBox([thickness, y, z], [x / 2 - thickness / 2, y / 2, 0], 'pillar');
        addBox([x, thickness, z], [0, y - thickness / 2, 0], shape === 'portal' ? 'portal-top' : 'arch-top');
        break;
      }
      case 'door':
        addBox([x, y, Math.max(0.08, z)], [0, y / 2, 0], 'door-leaf');
        addBox([x * 1.12, Math.max(0.08, y * 0.045), z * 1.2], [0, y + y * 0.03, 0], 'frame');
        break;
      case 'lamp':
        addCylinder([x * 0.7, y * 0.08, z * 0.7], [0, y * 0.04, 0], 'base');
        addCylinder([Math.max(0.06, x * 0.12), y * 0.76, Math.max(0.06, z * 0.12)], [0, y * 0.46, 0], 'stem');
        addSphere([x * 0.65, y * 0.22, z * 0.65], [0, y * 0.88, 0], 'light');
        break;
      case 'sphere':
        addSphere([Math.max(x, y, z), Math.max(x, y, z), Math.max(x, y, z)], [0, Math.max(x, y, z) / 2, 0], 'body');
        break;
      case 'cylinder': addCylinder([x, y, z], [0, y / 2, 0], 'body'); break;
      case 'cone': addCone([x, y, z], [0, y / 2, 0], 'body'); break;
      case 'plane': addBox([x, Math.max(0.04, y * 0.08), z], [0, Math.max(0.02, y * 0.04), 0], 'surface'); break;
      default: addBox([x, y, z], [0, y / 2, 0], 'body');
    }

    return { shape, dimensions: [x, y, z], parts: parts.slice(0, 16) };
  }

  function resolvePosition(value, fallback = { x: 0, y: 0, z: 0 }, room = {}) {
    const input = Array.isArray(value) ? value : value && typeof value === 'object'
      ? [value.x, value.y, value.z] : [];
    const safeFallback = [fallback.x, fallback.y, fallback.z].map(v => finite(v) ? v : 0);
    const raw = [0, 1, 2].map(index => finite(input[index]) ? input[index] : safeFallback[index]);
    const width = clamp(finite(room.width) ? room.width : 12, 2, 80);
    const depth = clamp(finite(room.depth) ? room.depth : 10, 2, 80);
    const height = clamp(finite(room.height) ? room.height : 3.2, 2, 30);
    return {
      x: clamp(raw[0], -width / 2 + 0.35, width / 2 - 0.35),
      y: clamp(raw[1], 0, height),
      z: clamp(raw[2], -depth / 2 + 0.35, depth / 2 - 0.35)
    };
  }

  function auditGraph(graph = {}) {
    const scenes = Array.isArray(graph.scenes) ? graph.scenes : [];
    const unresolvedRelations = [];
    const missingPlacements = [];
    let expectedEntities = 0, placedEntities = 0, explicitPositions = 0, confidenceFields = 0, placementRecords = 0;

    const globalNames = new Set();
    for (const field of ['locations', 'characters', 'objects'])
      for (const item of Array.isArray(graph[field]) ? graph[field] : [])
        if (item?.name) globalNames.add(norm(item.name));

    scenes.forEach((scene, sceneIndex) => {
      const characterNames = (scene.characters || []).map(x => typeof x === 'string' ? x : x?.name).filter(Boolean);
      const objectNames = (scene.objects || []).map(x => typeof x === 'string' ? x : x?.name).filter(Boolean);
      const characterPlacements = Array.isArray(scene.characterPlacements) ? scene.characterPlacements : [];
      const objectPlacements = Array.isArray(scene.objectPlacements) ? scene.objectPlacements : [];
      const known = new Set([...globalNames, norm(scene.location), ...characterNames, ...objectNames,
        ...characterPlacements.map(x => x?.name), ...objectPlacements.map(x => x?.name)].filter(Boolean).map(norm));
      const placementNames = new Set([...characterPlacements, ...objectPlacements].map(x => norm(x?.name)).filter(Boolean));
      const expected = [...new Set([...characterNames, ...objectNames].map(norm).filter(Boolean))];
      expectedEntities += expected.length;
      expected.forEach(name => {
        if (placementNames.has(name)) placedEntities++;
        else missingPlacements.push({ scene: scene.title || `Сцена ${sceneIndex + 1}`, entity: name });
      });
      for (const placement of [...characterPlacements, ...objectPlacements]) {
        if (!placement || typeof placement !== 'object') continue;
        placementRecords++;
        if (Array.isArray(placement.position) && placement.position.length === 3 && placement.position.every(finite)) explicitPositions++;
        if (finite(placement.confidence)) confidenceFields++;
      }
      (Array.isArray(scene.spatialRelations) ? scene.spatialRelations : []).forEach((relation, relationIndex) => {
        const from = norm(relation?.from), to = norm(relation?.to);
        if (!known.has(from) || !known.has(to)) unresolvedRelations.push({
          scene: scene.title || `Сцена ${sceneIndex + 1}`, index: relationIndex,
          from: relation?.from || '', to: relation?.to || ''
        });
      });
    });

    const relationCount = scenes.reduce((sum, scene) => sum + (Array.isArray(scene.spatialRelations) ? scene.spatialRelations.length : 0), 0);
    const unknowns = Array.isArray(graph.unknowns) ? graph.unknowns.length : 0;
    return {
      scenes: scenes.length,
      expectedEntities,
      placedEntities,
      placementCoverage: expectedEntities ? Math.round(placedEntities / expectedEntities * 100) : 100,
      placementRecords,
      explicitPositions,
      explicitPositionCoverage: placementRecords ? Math.round(explicitPositions / placementRecords * 100) : 0,
      confidenceCoverage: placementRecords ? Math.round(confidenceFields / placementRecords * 100) : 0,
      relationCount,
      unresolvedRelations,
      missingPlacements,
      unknowns,
      notes: [
        'Показатели описывают полноту структуры, а не истинность реконструкции.',
        'Объекты без точных координат размещаются процедурно только для визуального превью.'
      ]
    };
  }

  
  // Phase 5: visual reconstruction modes
  const VISUAL_MODES = Object.freeze({
    blockout: {
      id: 'blockout',
      label: 'BLOCKOUT',
      description: 'Простые формы без деталей',
      materialStyle: 'matte',
      showLabels: false,
      distort: false,
      edgeContrast: 0.3
    },
    schematic: {
      id: 'schematic',
      label: 'SCHEMATIC',
      description: 'Архитектурная схема с подписями и связями',
      materialStyle: 'wire-accent',
      showLabels: true,
      distort: false,
      edgeContrast: 0.85
    },
    dreamlike: {
      id: 'dreamlike',
      label: 'DREAMLIKE',
      description: 'Нестандартные пропорции и искажения только по желанию',
      materialStyle: 'soft',
      showLabels: true,
      distort: true,
      edgeContrast: 0.5
    }
  });

  function getVisualMode(modeId) {
    return VISUAL_MODES[modeId] || VISUAL_MODES.schematic;
  }

  function applyModeToPrimitives(primitives, modeId) {
    const mode = getVisualMode(modeId);
    if (!Array.isArray(primitives)) return [];
    return primitives.map((p, index) => {
      const next = { ...p };
      if (mode.distort && modeId === 'dreamlike') {
        // Mild non-destructive visual exaggeration for preview only; source dimensions stay intact.
        const scale = 1 + ((index % 5) - 2) * 0.03;
        if (Array.isArray(next.dimensions)) {
          next.displayDimensions = next.dimensions.map(v =>
            typeof v === 'number' && Number.isFinite(v) ? Number((v * scale).toFixed(3)) : v
          );
        }
      } else if (Array.isArray(next.dimensions)) {
        next.displayDimensions = next.dimensions.slice();
      }
      next.visualMode = mode.id;
      next.showLabel = mode.showLabels;
      next.materialStyle = mode.materialStyle;
      next.edgeContrast = mode.edgeContrast;
      return next;
    });
  }

return { describeObject, resolvePosition, auditGraph, resolveShape, VISUAL_MODES, getVisualMode, applyModeToPrimitives };
})();
