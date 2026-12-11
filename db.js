/** Data layer + migration */
window.S = window.S || {};
S.db = (() => {
  const KEY = 'stellar_dream_journal_v2';

  function defaultData() {
    return {
      schemaVersion: 41,
      architectureVersion: '4.6.0',
      dreams: [],
      mindCorpusEntries: [],
      mindCorpusAnnotations: [],
      nexusMemorySnapshots: [],
      nexusIdeas: [],
      nexusProjects: [],
      nexusAgentReports: [],
      nexusBriefings: [],
      nexusScenarios: [],
      sleepLogs: [],
      researchNotes: [],
      evidenceClaims: [],
      knowledgeEntries: [],
      lifeEvents: [],
      multimodalEntries: [],
      savedResearchQueries: [],
      hypotheses: [],
      experiments: [],
      experimentLogs: [],
      chains: [],
      media: [],
      myCourses: [],
      stellaChats: [],
      scenes: [],
      memoryDecisions: [],
      backupMeta: { lastExportAt: null, remindEveryDays: 7 },
      changelog: [],
      researchSession: { focus: [], experimentId: null, note: '' },
      settings: { stellaEndpoint: '', stellaModel: '', stellaProvider: 'auto', embeddingsEndpoint: '', dreamscapeAIProvider: 'embedded', dreamscapeAllowRemoteRuntime: false, dreamscapeAIEndpoint: '', dreamscapeAIModel: 'Qwen3-1.7B-q4f16_1-MLC', dreamscapeAISystemPrompt: '' },
      days: null,
      legacyDays: null
    };
  }

  function dayHasContent(day) {
    if (!day || typeof day !== 'object') return false;
    const text = [day.plot, day.lastScene, day.remembered, day.characters, day.location, day.memorablePlaces, day.notes, day.title, day.description].join(' ');
    if (String(text).trim().length > 2) return true;
    if ((day.tags || []).length) return true;
    if ((day.scenes || []).length) return true;
    return false;
  }

  function normalizeDream(d) {
    const { uid, splitList } = S.utils;
    if (!d.id) d.id = uid();
    d.tags = splitList(d.tags);
    d.characters = splitList(d.characters);
    d.locations = splitList(d.locations || d.location);
    d.objects = splitList(d.objects);
    d.emotions = splitList(d.emotions);
    if (!Array.isArray(d.scenes)) d.scenes = [];
    ['characterDetails','locationDetails','objectDetails'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[];});
    if (d.generatedSceneGraph && typeof d.generatedSceneGraph !== 'object') d.generatedSceneGraph = null;
    return d;
  }

  function migrateLegacyDays(data) {
    if (!data.days || typeof data.days !== 'object') return;
    data.legacyDays = data.days;
    const { uid, splitList } = S.utils;
    const migrated = [];
    Object.keys(data.days).forEach(key => {
      const day = data.days[key];
      if (!dayHasContent(day)) return;
      const legacyId = 'legacy:' + key;
      if ((data.dreams || []).some(d => d.legacyDay === String(key) || d.id === legacyId)) return;
      const title = String(day.title || day.plot || day.lastScene || ('День ' + key)).slice(0, 120);
      const description = [day.plot, day.lastScene, day.remembered, day.notes].filter(Boolean).join('\n\n').trim()
        || [day.characters, day.location].filter(Boolean).join(' · ');
      migrated.push(normalizeDream({
        id: legacyId,
        legacyDay: String(key),
        title: title || ('День ' + key),
        description: description || '',
        date: day.date || '',
        tags: Array.isArray(day.tags) ? day.tags : splitList(day.tags),
        characters: splitList(day.characters),
        locations: splitList(day.location || day.locations || day.memorablePlaces),
        objects: splitList(day.objects),
        emotions: splitList(day.emotions || day.mood),
        notes: day.notes || '',
        scenes: Array.isArray(day.scenes) ? day.scenes : [],
        createdAt: day.date ? day.date + 'T00:00:00.000Z' : new Date().toISOString(),
        migratedFrom: 'days'
      }));
    });
    if (migrated.length) data.dreams = [...migrated, ...(data.dreams || [])];
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaultData();
      const parsed = JSON.parse(raw);
      const d = { ...defaultData(), ...parsed };
      ['dreams', 'mindCorpusEntries', 'mindCorpusAnnotations', 'nexusMemorySnapshots', 'nexusIdeas', 'nexusProjects', 'nexusAgentReports', 'nexusBriefings', 'nexusScenarios', 'scenes', 'entities', 'relationships', 'aiHistory', 'research', 'sleepLogs', 'researchNotes', 'evidenceClaims', 'knowledgeEntries', 'lifeEvents', 'multimodalEntries', 'savedResearchQueries', 'hypotheses', 'experiments', 'experimentLogs', 'chains', 'media', 'myCourses', 'stellaChats', 'changelog'].forEach(k => {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      const savedSettings = d.settings && typeof d.settings === 'object' ? d.settings : {};
      d.settings = { ...defaultData().settings, ...savedSettings };
      // Preserve the pre-v4.5 behaviour for existing profiles that never selected a provider.
      if (!Object.hasOwn(savedSettings, 'dreamscapeAIProvider')) d.settings.dreamscapeAIProvider = 'embedded';
      if (!Object.hasOwn(savedSettings, 'stellaProvider')) d.settings.stellaProvider = savedSettings.stellaEndpoint ? 'legacy-endpoint' : 'webllm';
      migrateLegacyDays(d);
      d.dreams = d.dreams.map(normalizeDream);
      d.schemaVersion = Math.max(41, Number(d.schemaVersion)||0);
      d.architectureVersion = '4.6.0';
      if (!d.settings.dreamscapeAIProvider || d.settings.dreamscapeAIProvider === 'ollama') d.settings.dreamscapeAIProvider = 'embedded';
      if (!d.settings.dreamscapeAIModel || d.settings.dreamscapeAIModel === 'qwen3:8b') d.settings.dreamscapeAIModel = 'Qwen3-1.7B-q4f16_1-MLC';
      return d;
    } catch (e) {
      console.error('DB load failed', e);
      return defaultData();
    }
  }

  function save(data) {
    try {
      data._updatedAt = new Date().toISOString();
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      S.utils.toast('Ошибка сохранения: ' + e.message);
    }
  }

  function exportJSON(data) {
    if(S.vault?.enabled()){S.utils.toast('Обычный JSON-экспорт отключён в режиме Private Vault. Используйте зашифрованную резервную копию в NEXUS.');S.router?.navigate?.('nexus');S.nexus?.tab?.('vault');return;}
    const safeData = S.security?.sanitizeForExport(data) || data;
    const blob = new Blob([JSON.stringify(safeData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'stellar-backup-' + S.utils.today() + '.json';
    a.click();
  }

  function importJSON(file) {
    return new Promise((resolve, reject) => {
      if (file?.size > (S.security?.MAX_IMPORT || 104857600)) { reject(new Error('Файл превышает лимит 100 МБ')); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || typeof parsed !== 'object') throw new Error('Неверный формат');
          const validation = S.security?.validateArchive(parsed);
          if (validation && !validation.valid) throw new Error(validation.errors.join('; '));
          const d = migrate(parsed);
          resolve(d);
        } catch (e) { reject(e); }
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  
  function logChange(data, message, kind = 'info') {
    data.changelog = data.changelog || [];
    data.changelog.unshift({
      id: 'cl_' + Date.now().toString(36),
      at: new Date().toISOString(),
      kind,
      message
    });
    data.changelog = data.changelog.slice(0, 200);
  }
  function migrate(data) {
    const source=data||{},d={...defaultData(),...source};
    const savedSettings=source.settings&&typeof source.settings==='object'?source.settings:{};
    d.settings={...defaultData().settings,...savedSettings};
    if(!Object.hasOwn(savedSettings,'dreamscapeAIProvider'))d.settings.dreamscapeAIProvider='embedded';
    if(!Object.hasOwn(savedSettings,'stellaProvider'))d.settings.stellaProvider=savedSettings.stellaEndpoint?'legacy-endpoint':'webllm';
    if(!d.settings.dreamscapeAIProvider||d.settings.dreamscapeAIProvider==='ollama')d.settings.dreamscapeAIProvider='embedded';
    ['dreams','mindCorpusEntries','mindCorpusAnnotations','nexusMemorySnapshots','nexusIdeas','nexusProjects','nexusAgentReports','nexusBriefings','nexusScenarios','sleepLogs','researchNotes','evidenceClaims','knowledgeEntries','lifeEvents','multimodalEntries','savedResearchQueries','hypotheses','experiments','experimentLogs','chains','media','myCourses','stellaChats','scenes','entities','relationships','aiHistory','research','changelog'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});
    migrateLegacyDays(d); d.dreams=d.dreams.map(normalizeDream);
    d.schemaVersion=41; d.architectureVersion='4.6.0';
    return d;
  }
  return { KEY, defaultData, load, save, exportJSON, importJSON, normalizeDream, logChange, migrate };

})();
