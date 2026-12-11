/** Reactive application store */
window.S = window.S || {};
S.store = (() => {
  const listeners = new Set();
  const state = {
    data: null,
    view: 'dashboard',
    ui: { sidebarOpen: false, saveLabel: 'локально' },
    selection: null,
    period: { from: '', to: '' }
  };
  const get = () => state;
  const data = () => state.data;
  const period = () => state.period || { from: '', to: '' };
  const set = (patch) => {
    Object.assign(state, patch);
    listeners.forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
  };
  const setPeriod = (from, to) => {
    state.period = { from: from || '', to: to || '' };
    listeners.forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
  };
  const updateData = (mutator) => {
    const beforeDreams=new Map(((state.data?.dreams)||[]).map(d=>[String(d.id),JSON.stringify(d)]));
    mutator(state.data);
    const afterDreams=new Map(((state.data?.dreams)||[]).map(d=>[String(d.id),JSON.stringify(d)]));
    if(S.core?.events){
      afterDreams.forEach((value,id)=>{if(!beforeDreams.has(id))S.core.events.emit('dream:created',{id});else if(beforeDreams.get(id)!==value)S.core.events.emit('dream:updated',{id})});
      beforeDreams.forEach((_,id)=>{if(!afterDreams.has(id))S.core.events.emit('dream:deleted',{id})});
    }
    state.ui.saveLabel = 'сохранение…';
    const el = document.getElementById('saveStatus');
    if (el) el.textContent = 'сохранение…';
    const commit = S.vault?.enabled?.()
      ? S.vault.persist(state.data)
      : (S.db.save(state.data), S.infrastructure?.idb ? S.infrastructure.idb.persist(state.data) : Promise.resolve());
    Promise.resolve(commit).then(() => {
      state.ui.saveLabel = 'сохранено';
      if (el) el.textContent = 'сохранено';
      setTimeout(() => { state.ui.saveLabel = 'локально'; if (el) el.textContent = 'локально'; }, 1400);
    }).catch(err => {
      console.error('Persistence failed', err);
      state.ui.saveLabel = 'ошибка сохранения';
      if (el) el.textContent = 'ошибка сохранения';
      S.utils?.toast?.('Ошибка сохранения: ' + err.message);
    });
    S.core?.events?.emit('analytics:invalidated',{reason:'store:update'});

    listeners.forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
  };
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  return { get, data, period, set, setPeriod, updateData, subscribe };
})();
