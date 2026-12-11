/**
 * DREAMSPACE diagnostics & adaptive performance hints
 * Phase 9–10: memory, WebGPU, scene complexity, offline readiness.
 * Does not claim capabilities that are absent.
 */
window.S = window.S || {};
S.dreamscape = S.dreamscape || {};
S.dreamscape.diagnostics = (() => {
  'use strict';

  function sceneComplexity(sceneGraph) {
    const scenes = sceneGraph?.scenes || [];
    let placements = 0;
    let relations = 0;
    let unknowns = 0;
    scenes.forEach(s => {
      placements += (s.characterPlacements || []).length + (s.objectPlacements || []).length;
      relations += (s.spatialRelations || []).length;
    });
    unknowns = (sceneGraph?.unknowns || []).length;
    const score = placements + relations * 0.5 + scenes.length * 2;
    let level = 'light';
    if (score > 40) level = 'heavy';
    else if (score > 18) level = 'medium';
    return { scenes: scenes.length, placements, relations, unknowns, score, level };
  }

  async function fullReport() {
    const ai = window.DREAMSCAPE_LOCAL_AI;
    const aiDiag = ai?.diagnostics ? await ai.diagnostics() : (ai?.capability?.() || {});
    const data = window.S?.store?.data?.() || {};
    const dreams = data.dreams || [];
    const scenes = data.scenes || [];
    const media = data.media || [];
    const complexity = sceneComplexity({ scenes, unknowns: [] });
    const offlineReady = !!(aiDiag.loaded || (aiDiag.runtimeSource === 'same-origin'));
    return {
      at: new Date().toISOString(),
      ai: aiDiag,
      counts: {
        dreams: dreams.length,
        scenes: scenes.length,
        media: media.length,
        characters: (window.S?.dreamscape?.memory?.collectCharacters?.(dreams) || []).length,
        locations: (window.S?.dreamscape?.memory?.collectLocations?.(dreams) || []).length
      },
      complexity,
      offlineReady,
      notes: [
        offlineReady
          ? 'Локальный runtime доступен или модель уже в памяти.'
          : 'Для офлайн cold-start нужны same-origin vendor/web-llm и закэшированные веса.',
        aiDiag.webgpu ? 'WebGPU обнаружен.' : 'WebGPU недоступен — 3D и локальный ИИ ограничены.',
        complexity.level === 'heavy'
          ? 'Сцена тяжёлая: рекомендуется уменьшить число объектов или выгрузить модель.'
          : 'Сложность сцены в допустимых пределах для мобильного просмотра.'
      ]
    };
  }

  function recommendPerformance(report) {
    const tips = [];
    if (!report?.ai?.webgpu) tips.push('Используйте Chrome с WebGPU или режим без локальной модели.');
    if (report?.complexity?.level === 'heavy') {
      tips.push('Ограничьте placements до ~20 на сцену.');
      tips.push('Выгрузите AI-модель после анализа (unload).');
    }
    if (report?.ai?.memoryHint?.usedJSHeapSize > 800 * 1024 * 1024) {
      tips.push('Высокое потребление JS-кучи: закройте лишние вкладки, выгрузите модель.');
    }
    if (!tips.length) tips.push('Специальных ограничений не требуется.');
    return tips;
  }

  return { sceneComplexity, fullReport, recommendPerformance };
})();
