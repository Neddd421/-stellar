(function boot() {
  function registerRoutes() {
    const R = S.router;
    const simple = (name, mod) => R.register(name, {
      render: (el, p) => S.modules[mod].render(el, p)
    });
    simple('dashboard', 'dashboard');
    simple('nexus', 'nexus');
    simple('profile', 'profile');
    simple('analytics', 'analyticsHub');
    simple('digest', 'digest');
    simple('session', 'session');
    simple('night', 'night');
    simple('journal', 'journal');
    simple('sleep', 'sleep');
    simple('insights', 'insights');
    simple('search', 'search');
    R.register('mindcorpus', {
      render: (el) => S.modules.mindcorpus.render(el),
      enter: () => S.modules.mindcorpus.enter(),
      leave: () => S.modules.mindcorpus.leave()
    });
    R.register('dreamsim', {
      render: (el) => S.modules.dreamsim.render(el),
      enter: () => S.modules.dreamsim.enter(),
      leave: () => S.modules.dreamsim.leave()
    });
    simple('chains', 'chains');
    simple('radar', 'radar');
    simple('compare', 'compare');
    simple('periodCompare', 'periodCompare');
    simple('heatmap', 'heatmap');
    simple('patterns', 'patterns');
    simple('entities', 'entities');
    simple('entity', 'entityProfile');
    simple('timeline', 'entityTimeline');
    simple('lab', 'lab');
    simple('courses', 'courses');
    simple('hypotheses', 'hypotheses');
    simple('stella', 'stella');
    simple('reports', 'reports');
    simple('media', 'media');
    simple('changelog', 'changelog');
    simple('integrity', 'integrity');
    simple('settings', 'settings');
    simple('architecture', 'architecture');
    simple('research', 'research');
    simple('experiments', 'experiments3');
    simple('multimedia', 'multimedia3');
    simple('patternLab', 'patternLab');
    simple('lifeTimeline', 'lifeTimeline');
    simple('knowledge', 'knowledge');
    simple('dataQuality', 'dataQuality');
    simple('researchStudio', 'researchStudio');
  }
  function bindShell() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => S.router.navigate(btn.dataset.view));
    });
    document.getElementById('btnSidebar')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.toggle('open');
      document.getElementById('sidebarBackdrop')?.classList.toggle('open');
    });
    document.getElementById('sidebarBackdrop')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebarBackdrop')?.classList.remove('open');
    });
    document.getElementById('btnExport')?.addEventListener('click', () => {
      if(S.vault?.enabled()){S.router.navigate('nexus');S.nexus?.tab('vault');S.utils.toast('Включён Private Vault: используйте зашифрованный экспорт.');return;}
      if (S.modules.integrity?.exportFull) S.modules.integrity.exportFull();
      else S.db.exportJSON(S.store.data());
    });
  }
  async function init() {
    let data;
    if(S.vault?.enabled()){
      data=await S.vault.unlock();
    }else{
      data=S.db.load();
      try {
        const persisted = await S.infrastructure.idb.hydrate();
        const localStamp=Date.parse(data._updatedAt||0)||0;
        const idbStamp=Date.parse(persisted?._idbUpdatedAt||0)||0;
        if (persisted && Array.isArray(persisted.dreams) && (!localStamp || idbStamp>localStamp)) data=S.db.migrate(persisted);
        else await S.infrastructure.idb.persist(data);
      } catch (error) {
        console.warn('IndexedDB unavailable; using legacy localStorage safely', error);
      }
    }
    S.store.set({ data });
    registerRoutes();
    bindShell();
    S.router.bootFromHash();
    S.core.events.emit('data:migrated',{schemaVersion:data.schemaVersion,architectureVersion:data.architectureVersion});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
