window.S = window.S || {};
S.modules = S.modules || {};
S.modules.media = (() => {
  async function putBlob(rec) { return S.infrastructure.idb.putMediaBlob(rec); }
  async function getBlob(id) { return S.infrastructure.idb.getMediaBlob(id); }
  async function delBlob(id) { return S.infrastructure.idb.deleteMediaBlob(id); }

  function render(el) {
    const { esc } = S.utils;
    const media = S.store.data().media || [];
    const dreams = S.store.data().dreams || [];
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Медиа</div>
        <div class="view-sub">Оригиналы, аудио, изображения, PDF и 3D-референсы хранятся раздельно в IndexedDB. Файлы можно привязывать к конкретному сну.</div>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <div class="form-row"><label>Файл</label><input type="file" id="medFile" accept="image/*,audio/*,.glb,.gltf,.obj,.stl,.json,.bin,.pdf,.svg"></div>
        <div class="form-row"><label>Привязка к сну</label>
          <select id="medDream"><option value="">—</option>${dreams.map(d=>`<option value="${d.id}">${esc((d.title||'').slice(0,40))}</option>`).join('')}</select>
        </div>
        <div class="form-row"><label>Заметка</label><input id="medNote" placeholder="описание"></div>
        <button class="btn btn-primary" onclick="S.modules.media.upload()">Сохранить</button>
      </div>
      <div class="card">
        <div class="card-h">Каталог · ${media.length}</div>
        ${media.map(m => `
          <div class="list-item" style="cursor:default">
            <h3>${esc(m.name)}</h3>
            <p class="view-sub">${esc(m.type)} · ${m.size?Math.round(m.size/1024)+' KB':''} · ${esc(m.date||'')}</p>
            <p>${esc(m.note||'')}</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
              <button class="btn btn-sm" onclick="S.modules.media.open('${m.id}')">Открыть</button>
              <button class="btn btn-sm btn-danger" onclick="S.modules.media.remove('${m.id}')">Удалить</button>
            </div>
          </div>`).join('') || '<div class="empty">Нет файлов</div>'}
      </div>`;
  }

  async function upload() {
    const f = document.getElementById('medFile').files?.[0];
    if (!f) { S.utils.toast('Выбери файл'); return; }
    const id = 'med_' + Date.now().toString(36);
    try {
      await putBlob({ id, blob: f, name: f.name, type: f.type, size: f.size });
      S.store.updateData(data => {
        data.media.unshift({
          id, name: f.name, type: f.type, size: f.size,
          note: document.getElementById('medNote').value.trim(),
          dreamId: document.getElementById('medDream').value || null,
          date: S.utils.today()
        });
      });
      S.utils.toast('Сохранено в IndexedDB');
      S.router.navigate('media');
    } catch (e) {
      S.utils.toast('Ошибка: ' + e.message);
    }
  }

  async function open(id) {
    try {
      const rec = await getBlob(id);
      if (!rec) throw new Error('Не найден');
      const url = URL.createObjectURL(rec.blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { S.utils.toast(e.message); }
  }

  async function remove(id) {
    if (!confirm('Удалить файл и запись?')) return;
    await delBlob(id);
    S.store.updateData(data => { data.media = data.media.filter(m => m.id !== id); });
    S.router.navigate('media');
  }

  return { render, upload, open, remove };
})();
