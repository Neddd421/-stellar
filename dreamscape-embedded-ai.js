/**
 * DREAMSPACE Embedded Local AI — pure JS, zero network, zero weights.
 * Deterministic structured dream analysis → scene-graph JSON.
 */
(() => {
  'use strict';
  window.S = window.S || {};
  S.dreamscape = S.dreamscape || {};

  function norm(s) {
    return String(s || '')
      .replace(/[.,;:!?…]+$/g, '')
      .replace(/^[.,;:!?…]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitSentences(text) {
    return String(text || '')
      .split(/(?<=[.!?…])\s+|\n+/)
      .map(norm)
      .filter((s) => s.length > 3);
  }

  const LOC_RE = /здани|комнат|зал|коридор|лестниц|улиц|лес|парк|дом|квартир|подвал|крыш|мост|площад|сад|пещер|туннел|вокзал|станци|офис|кухн|библиотек|музей|театр|больниц|школ|храм|башн|дворец|остров|берег|room|hall|corridor|street|forest|house|building|basement|bridge/i;
  const CHAR_RE = /фигур|человек|мужчин|женщин|девочк|мальчик|старик|друг|мать|отец|брат|сестр|незнаком|существ|монстр|животн|кот|собак|птиц|тень|голос|персонаж|\bон\b|\bона\b|man|woman|girl|boy|figure|creature|shadow/i;
  const OBJ_RE = /стол|стул|кроват|двер|окн|книг|зеркал|шкаф|лампа|машин|телефон|ключ|сумк|коробк|ящик|часы|портал|арка|table|chair|bed|door|window|book|mirror|lamp|car|key|box/i;

  const SPATIAL = [
    { re: /слева|налево|left of|to the left/i, rel: 'left_of' },
    { re: /справа|направо|right of|to the right/i, rel: 'right_of' },
    { re: /впереди|перед|in front/i, rel: 'in_front_of' },
    { re: /позади|сзади|behind/i, rel: 'behind' },
    { re: /рядом|около|возле|near|next to|beside/i, rel: 'next_to' },
    { re: /в центре|внутри|inside|in the (?:middle|center)/i, rel: 'inside' },
    { re: /над|выше|above|over/i, rel: 'above' },
    { re: /под|ниже|below|under/i, rel: 'below' },
    { re: /напротив|opposite/i, rel: 'opposite' },
    { re: /соедин|шёл|шла|шло|вёл|вела|вело|переход|connected|led to/i, rel: 'connected_to' }
  ];

  /** Pull longer phrases around domain keywords */
  function extractPhrases(text) {
    const t = String(text);
    const found = [];
    const patterns = [
      /(?:огромн\S*\s+)?(?:пуст\S*\s+)?(?:здани\S*)/gi,
      /(?:кругл\S*\s+)?(?:зал\S*)/gi,
      /(?:длинн\S*\s+)?(?:коридор\S*)/gi,
      /(?:высок\S*\s+)?(?:фигур\S*)(?:\s+без лица)?/gi,
      /лестниц\S*/gi,
      /(?:тёмн\S*\s+|темн\S*\s+)?(?:комнат\S*|улиц\S*|лес\S*|дом\S*)/gi,
      /двер\S*|окн\S*|стол\S*|стул\S*|кроват\S*/gi
    ];
    patterns.forEach((re) => {
      let m;
      const r = new RegExp(re.source, 'gi');
      while ((m = r.exec(t))) {
        const p = norm(m[0]);
        if (p.length > 2) found.push(p);
      }
    });
    return [...new Set(found)];
  }

  function classify(phrase) {
    const p = phrase.toLowerCase();
    if (/фигур|человек|незнаком|существ|тень|мужчин|женщин|мальчик|девочк/.test(p)) return 'character';
    if (CHAR_RE.test(p) && !LOC_RE.test(p)) return 'character';
    if (LOC_RE.test(p)) return 'location';
    if (OBJ_RE.test(p)) return 'object';
    return 'object';
  }

  function niceName(phrase, kind) {
    let p = norm(phrase);
    // expand truncated stems to readable labels
    if (/^здани/i.test(p)) p = p.length < 7 ? 'здание' : p;
    if (/^фигур/i.test(p) && !/без лица/i.test(p)) p = /высок/i.test(phrase) ? 'высокая фигура' : 'фигура';
    if (/фигур.*без лица|без лица/i.test(phrase)) p = 'высокая фигура без лица';
    if (/^зал/i.test(p) && /кругл/i.test(phrase)) p = 'круглый зал';
    if (/^зал/i.test(p) && p.length <= 4) p = 'зал';
    if (/^коридор/i.test(p)) p = /длинн/i.test(phrase) ? 'длинный коридор' : 'коридор';
    if (/^лестниц/i.test(p)) p = 'лестница';
    return p;
  }

  function roomShape(text) {
    if (/кругл/i.test(text)) return 'circular';
    if (/квадрат|прямоугол/i.test(text)) return 'rectangular';
    if (/коридор/i.test(text)) return 'corridor';
    return null;
  }

  function analyzeDream(dream, options = {}) {
    const text = norm(
      [
        dream?.title,
        dream?.description || dream?.plot,
        dream?.notes,
        Array.isArray(dream?.characters) ? 'Персонажи: ' + dream.characters.join(', ') : '',
        Array.isArray(dream?.locations) ? 'Локации: ' + dream.locations.join(', ') : '',
        Array.isArray(dream?.objects) ? 'Объекты: ' + dream.objects.join(', ') : ''
      ]
        .filter(Boolean)
        .join('. ')
    );

    const sentences = splitSentences(text);
    const characters = [];
    const locations = [];
    const objects = [];
    const spatialRelations = [];
    const unknowns = [];
    const userFacts = [];
    const inferences = [];

    const addChar = (name, conf, source, extra = {}) => {
      const n = niceName(name, 'character');
      if (characters.some((c) => c.name.toLowerCase() === n.toLowerCase())) return;
      characters.push({
        name: n,
        appearance: extra.appearance || null,
        clothing: null,
        clothingColor: null,
        skinTone: null,
        hair: null,
        height: extra.height || null,
        position: [null, null, null],
        actions: [],
        confidence: conf,
        source
      });
    };
    const addLoc = (name, conf, source, extra = {}) => {
      const n = niceName(name, 'location');
      if (locations.some((l) => l.name.toLowerCase() === n.toLowerCase())) return;
      locations.push({
        name: n,
        dimensions: [null, null, null],
        architecture: extra.architecture || roomShape(name + ' ' + text),
        layout: null,
        materials: [],
        floorMaterial: null,
        wallColor: null,
        lighting: extra.lighting || null,
        confidence: conf,
        source
      });
    };
    const addObj = (name, conf, source) => {
      const n = niceName(name, 'object');
      if (objects.some((o) => o.name.toLowerCase() === n.toLowerCase())) return;
      let shape = 'box';
      if (/двер/i.test(n)) shape = 'door';
      if (/лестниц/i.test(n)) shape = 'stairs';
      if (/шар|сфер/i.test(n)) shape = 'sphere';
      objects.push({
        name: n,
        shape,
        dimensions: [null, null, null],
        material: null,
        color: null,
        position: [null, null, null],
        confidence: conf,
        source
      });
    };

    (dream?.characters || []).forEach((n) => {
      if (norm(n)) {
        addChar(n, 1, 'user');
        userFacts.push('character:' + n);
      }
    });
    [].concat(dream?.locations || dream?.location || []).forEach((n) => {
      if (norm(n)) {
        addLoc(n, 1, 'user');
        userFacts.push('location:' + n);
      }
    });
    (dream?.objects || []).forEach((n) => {
      if (norm(n)) {
        addObj(n, 1, 'user');
        userFacts.push('object:' + n);
      }
    });

    extractPhrases(text).forEach((phrase) => {
      const kind = classify(phrase);
      if (kind === 'location') {
        addLoc(phrase, 0.75, 'ai-inference');
        inferences.push('location:' + phrase);
      } else if (kind === 'character') {
        const appearance = /без лица/i.test(phrase) || /без лица/i.test(text) ? 'faceless silhouette' : null;
        const height = /высок/i.test(phrase) ? 1.9 : null;
        addChar(phrase, 0.7, 'ai-inference', { appearance, height });
        inferences.push('character:' + phrase);
      } else {
        // stairs as object if not already location connection
        if (/лестниц/i.test(phrase) && !locations.some((l) => /лестниц/i.test(l.name))) {
          addObj(phrase, 0.65, 'ai-inference');
        } else if (!/лестниц|коридор|зал|здани/i.test(phrase)) {
          addObj(phrase, 0.55, 'ai-inference');
        }
        inferences.push('object:' + phrase);
      }
    });

    // Faceless figure special case from whole text
    if (/фигур\S*.{0,20}без лица|без лица.{0,20}фигур/i.test(text) && !characters.some((c) => /фигур|без лица/i.test(c.name))) {
      addChar('высокая фигура без лица', 0.85, 'ai-inference', {
        appearance: 'faceless silhouette',
        height: 1.9
      });
    }

    const nameList = () => [
      ...characters.map((c) => c.name),
      ...locations.map((l) => l.name),
      ...objects.map((o) => o.name)
    ];

    sentences.forEach((sentence) => {
      SPATIAL.forEach(({ re, rel }) => {
        if (!re.test(sentence)) return;
        const mentioned = nameList().filter((n) => {
          const token = n.toLowerCase().split(/\s+/)[0].slice(0, 5);
          return token && sentence.toLowerCase().includes(token);
        });
        if (mentioned.length >= 2) {
          spatialRelations.push({
            from: mentioned[0],
            relation: rel,
            to: mentioned[1],
            source: 'inferred',
            confidence: 0.55
          });
        } else if (mentioned.length === 1 && rel === 'left_of') {
          spatialRelations.push({
            from: mentioned[0],
            relation: rel,
            to: locations[0]?.name || 'зал',
            source: 'inferred',
            confidence: 0.5
          });
        }
      });
    });

    // Dedupe overlapping location names (keep longer phrase)
    for (let i = locations.length - 1; i >= 0; i--) {
      for (let j = 0; j < locations.length; j++) {
        if (i === j) continue;
        const a = locations[i].name.toLowerCase();
        const b = locations[j].name.toLowerCase();
        if (a !== b && b.includes(a) && a.length < b.length) {
          locations.splice(i, 1);
          break;
        }
      }
    }
    // Prefer not treating whole title as location if more specific rooms exist
    if (locations.length > 1) {
      const rooms = locations.filter((l) => /зал|коридор|комнат|лестниц/i.test(l.name));
      if (rooms.length) {
        const rest = locations.filter((l) => !rooms.includes(l) && !/здани|здание/i.test(l.name));
        const building = locations.filter((l) => /здани|здание/i.test(l.name));
        locations.length = 0;
        locations.push(...(building.length ? building.slice(0, 1) : []), ...rooms, ...rest);
      }
    }

    if (!locations.length) {
      addLoc('неопределённое пространство', 0.3, 'ai-inference');
      unknowns.push('Тип основного пространства не задан явно');
    }
    if (!characters.length) {
      unknowns.push('Персонажи не извлечены — можно указать вручную в дневнике');
    }

    const known = new Set([
      ...characters.map((c) => c.name),
      ...locations.map((l) => l.name),
      ...objects.map((o) => o.name)
    ]);
    for (let i = spatialRelations.length - 1; i >= 0; i--) {
      const r = spatialRelations[i];
      if (!known.has(r.from) || !known.has(r.to)) spatialRelations.splice(i, 1);
    }

    // Prefer building > rooms as hierarchy: use each location as scene
    const sceneLocations = locations.length ? locations : [];

    const scenes = sceneLocations.map((loc, order) => {
      const charPlacements = characters.map((ch) => {
        let x = null;
        const rel = spatialRelations.find((r) => r.from === ch.name || r.to === ch.name);
        if (rel?.relation === 'left_of') x = -2;
        if (rel?.relation === 'right_of') x = 2;
        if (rel?.relation === 'inside') x = 0;
        return { name: ch.name, position: [x, null, null], action: null };
      });
      const objectPlacements = objects.map((ob) => ({
        name: ob.name,
        shape: ob.shape || 'box',
        dimensions: [null, null, null],
        color: null,
        material: null,
        position: [null, null, null],
        source: ob.source || 'ai-inference',
        confidence: ob.confidence ?? 0.5
      }));
      return {
        id: 'scene_' + (order + 1),
        order,
        title: loc.name,
        description: sentences[order] || sentences[0] || text.slice(0, 400),
        location: loc.name,
        dimensions: [null, null, null],
        lighting: loc.lighting,
        weather: null,
        timeOfDay: /ночь|night/i.test(text) ? 'night' : null,
        actions: [],
        characters: characters.map((c) => c.name),
        characterPlacements: charPlacements,
        objects: objects.map((o) => o.name),
        objectPlacements,
        spatialRelations: spatialRelations.slice(),
        transition: order < sceneLocations.length - 1 ? 'connected_to' : null,
        camera: { position: [0, 1.6, 8], target: [0, 1, 0] }
      };
    });

    return {
      scenes,
      locations: sceneLocations,
      characters,
      objects,
      events: sentences.slice(0, 8).map((s, i) => ({
        order: i,
        description: s,
        actor: characters[0]?.name || null,
        location: sceneLocations[Math.min(i, sceneLocations.length - 1)]?.name || null
      })),
      unknowns,
      provenance: {
        userFacts,
        inferences,
        sourceDreamIds: dream?.id ? [dream.id] : [],
        engine: 'dreamscape-embedded-ai',
        version: '1.1.0'
      },
      worldStyle: {
        mood: /страх|ужас|тревог/i.test(text) ? 'anxious' : null,
        palette: [],
        lighting: null,
        visualNotes: ['embedded local analyzer — no neural network, fully offline']
      }
    };
  }

  async function generate({ prompt, system, dream, mode, json = true } = {}) {
    let d = dream;
    if (!d && typeof prompt === 'string') {
      try {
        const parsed = JSON.parse(prompt);
        d = parsed.dream || parsed;
      } catch (_) {
        d = { description: prompt, title: '', characters: [], locations: [], objects: [] };
      }
    }
    if (!d) d = { description: String(prompt || ''), characters: [], locations: [], objects: [] };
    const result = analyzeDream(d, { mode: mode || 'faithful', system });
    return json ? JSON.stringify(result) : result;
  }

  function capability() {
    return {
      engine: 'embedded-js',
      offline: true,
      requiresWebGPU: false,
      requiresWeights: false,
      network: false,
      loaded: true,
      label: 'Встроенный локальный анализатор (без нейросети)'
    };
  }

  S.dreamscape.embeddedAI = { analyzeDream, generate, capability, name: 'embedded-js-v1.1' };
  window.DREAMSCAPE_EMBEDDED_AI = S.dreamscape.embeddedAI;
})();
