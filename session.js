window.S = window.S || {};
S.modules = S.modules || {};
S.modules.session = (() => {
  function get() {
    const s = S.store.data().researchSession || { focus: [], experimentId: null, note: '' };
    return s;
  }
  function save(patch) {
    S.store.updateData(data => {
      data.researchSession = { ...get(), ...patch };
    });
  }
  function addFocus(type, name) {
    const s = get();
    const focus = s.focus || [];
    if (!focus.some(f => f.type === type && f.name.toLowerCase() === name.toLowerCase())) {
      focus.push({ type, name });
    }
    save({ focus: focus.slice(0, 8) });
    S.utils.toast('В фокусе сессии: ' + name);
  }
  function render(el) {
    const { esc } = S.utils;
    const s = get();
    const p = S.store.period();
    const exps = S.store.data().experiments || [];
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Research Session</div>
        <div class="view-sub">Сохранённый рабочий набор: период, фокус сущностей, эксперимент, заметка.</div>
      </div></div>
      ${S.modules.period.barHtml('session')}
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Период в сессии</div>
        <p>${p.from || p.to ? esc((p.from||'…') + ' → ' + (p.to||'…')) : 'весь архив'}</p>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Фокус · ${(s.focus||[]).length}</div>
        ${(s.focus||[]).map((f,i)=>`<div class="list-item" style="cursor:default">
          <span class="tag">${esc(f.type)}</span> ${esc(f.name)}
          <button class="btn btn-sm btn-danger" onclick="S.modules.session.removeFocus(${i})">✕</button>
          <button class="btn btn-sm" onclick="S.modules.entityProfile.open('${f.type}','${esc(f.name).replace(/'/g,"\\'")}')">Досье</button>
        </div>`).join('') || '<p class="view-sub">Добавь с карты или досье</p>'}
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="form-row"><label>Активный эксперимент</label>
          <select id="sessExp" onchange="S.modules.session.setExp(this.value)">
            <option value="">—</option>
            ${exps.map(e=>`<option value="${e.id}" ${s.experimentId===e.id?'selected':''}>${esc(e.title)}</option>`).join('')}
          </select>
        </div>
        <div class="form-row"><label>Заметка сессии</label>
          <textarea id="sessNote" rows="3">${esc(s.note||'')}</textarea></div>
        <button class="btn btn-primary" onclick="S.modules.session.saveNote()">Сохранить заметку</button>
      </div>
      <div class="card">
        <button class="btn" onclick="S.router.navigate('dashboard')">К столу</button>
        <button class="btn" onclick="S.router.navigate('mindcorpus')">MindCorpus</button>
        <button class="btn" onclick="S.router.navigate('lab')">Lab</button>
      </div>`;
  }
  function removeFocus(i) {
    const focus = [...(get().focus || [])];
    focus.splice(i, 1);
    save({ focus });
    S.router.navigate('session');
  }
  function setExp(id) { save({ experimentId: id || null }); }
  function saveNote() {
    save({ note: document.getElementById('sessNote').value });
    S.utils.toast('Сессия сохранена');
  }
  return { render, addFocus, removeFocus, setExp, saveNote, get };
})();
