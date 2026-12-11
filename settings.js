window.S = window.S || {};
S.modules = S.modules || {};
S.modules.settings = (() => {
  function render(el) {
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Настройки</div>
        <div class="view-sub">Резервные копии, демо-данные, очистка. Ключ хранилища: ${S.db.KEY}</div>
      </div></div>
      <div class="card">
        <div class="card-h">Данные</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="S.db.exportJSON(S.store.data())">Экспорт JSON</button>
          <button class="btn" onclick="document.getElementById('imp').click()">Импорт</button>
          <input type="file" id="imp" accept=".json,application/json" hidden onchange="S.modules.settings.importFile(event)">
          <button class="btn" onclick="S.modules.settings.loadDemo()">Демо-данные</button>
          <button class="btn btn-danger" onclick="S.modules.settings.clearDreamArchive()">Очистить архив снов</button><button class="btn btn-danger" onclick="S.modules.settings.clearAllData()">Очистить все данные</button>
        </div>
      </div>
      <div class="card">
        <div class="card-h">3D Neural Reconstruction v3.1</div>
        <p class="view-sub">Mind Map: единый граф всех снов с нейронной раскладкой и provenance. Dream Scene: сцены из описаний, сущностей, 3D-файлов и AI JSON-реконструкции.</p>
        <p class="view-sub">Управление 3D: вращение, панорама, масштабирование, выбор узлов, переход к исходным записям и временная последовательность сцен.</p>
      </div>`;
  }
  async function importFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const data = await S.db.importJSON(f);
      S.db.logChange(data, 'Импорт архива', 'import');
      S.store.set({ data });
      if(S.vault?.enabled()) await S.vault.persist(data);
      else { S.db.save(data); await S.infrastructure.idb.persist(data).catch(err=>console.warn('IndexedDB import persistence failed',err)); }
      S.core.events.emit('data:imported',{dreams:(data.dreams||[]).length});
      S.utils.toast('Импорт OK');
      S.router.navigate('dashboard');
    } catch (err) {
      S.utils.toast('Ошибка: ' + err.message);
    }
  }


  async function clearAllData(){
    if(S.vault?.enabled()){S.utils.toast('Перед очисткой отключите Private Vault после создания зашифрованной резервной копии.');return;}
    if(!confirm('Удалить абсолютно все данные STELLAR из localStorage и IndexedDB? Сначала будет скачана резервная копия.'))return;
    S.db.exportJSON(S.store.data());
    try{await S.infrastructure.idb.clearAll();}catch(e){console.warn('IndexedDB clear failed',e);}
    localStorage.removeItem(S.db.KEY);
    location.reload();
  }
  async function clearDreamArchive() {
    if(S.vault?.enabled()){S.utils.toast('Перед очисткой архива создайте зашифрованную копию в NEXUS. Для продолжения временно отключите Private Vault.');return;}
    const data=S.store.data(),count=(data.dreams||[]).length;
    if(!count&&!data.days){S.utils.toast('Архив снов уже пуст');return;}
    if(!confirm(`Удалить ${count} записей снов и старые legacy-записи? Перед удалением будет создана резервная копия. Это нельзя отменить без импорта копии.`))return;
    S.db.exportJSON(data);
    const linked=(data.media||[]).filter(m=>m.dreamId);
    for(const m of linked){try{await S.infrastructure.idb.deleteMediaBlob(m.id);}catch(e){console.warn('Media cleanup failed',m.id,e);}}
    S.store.updateData(d=>{d.dreams=[];d.days=null;d.legacyDays=null;d.media=(d.media||[]).filter(m=>!m.dreamId);S.db.logChange(d,'Архив снов очищен пользователем','delete');});
    S.utils.toast('Архив снов очищен. Резервная копия скачана.');
    S.router.navigate('dashboard');
  }
  function loadDemo() {
    if ((S.store.data().dreams || []).length && !confirm('Добавить демо к существующим?')) return;
    const { uid } = S.utils;
    const demo = [
      { title: 'Город за туманной рекой', description: 'Набережная незнакомого города. Рядом Анна. Мост дрожал, вода светилась.', date: '2026-11-02', tags: ['город', 'вода', 'туман'], characters: ['Анна'], locations: ['набережная', 'мост'], emotions: ['тревога', 'интерес'], objects: ['фонарь'] },
      { title: 'Полёт над лесом', description: 'Свободный полёт. Внизу тёмный лес. Проводник в плаще.', date: '2026-11-05', tags: ['полёт', 'лес'], characters: ['Проводник'], locations: ['лес', 'небо'], emotions: ['свобода'], objects: ['плащ'] },
      { title: 'Снова Анна у моста', description: 'Тот же мост ночью. Анна молчала. Из воды свет.', date: '2026-11-12', tags: ['мост', 'вода', 'повторяющийся'], characters: ['Анна'], locations: ['мост', 'река'], emotions: ['тревога'], objects: [] },
      { title: 'Библиотека без пола', description: 'Книги парили. Библиотекарь указал на дверь в лес.', date: '2026-11-18', tags: ['книги', 'лес'], characters: ['Библиотекарь', 'Проводник'], locations: ['библиотека', 'лес'], emotions: ['любопытство'], objects: ['книга'] },
      { title: 'Набережная после дождя', description: 'Пустая набережная. Фонарь. Кто-то похожий на Анну у воды.', date: '2026-11-24', tags: ['город', 'вода'], characters: ['Анна'], locations: ['набережная'], emotions: ['тоска'], objects: ['фонарь'] },
      { title: 'Лес и проводник', description: 'Тропа во мху. Проводник снова. За деревьями — мост.', date: '2026-11-28', tags: ['лес', 'повторяющийся'], characters: ['Проводник'], locations: ['лес', 'мост'], emotions: ['интерес'], objects: [] }
    ];
    S.store.updateData(data => {
      demo.forEach(d => data.dreams.unshift({ id: uid(), ...d, notes: '', scenes: [], createdAt: new Date().toISOString() }));
      S.db.logChange(data, 'Загружены демо-данные (' + demo.length + ' снов)', 'demo');
    });
    S.utils.toast('Демо добавлено');
    S.router.navigate('mindcorpus');
  }
  return { render, importFile, loadDemo, clearDreamArchive, clearAllData };
})();
