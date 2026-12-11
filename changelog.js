window.S = window.S || {};
S.modules = S.modules || {};
S.modules.changelog = (() => {
  function push(message, kind) {
    S.store.updateData(data => {
      S.db.logChange(data, message, kind || 'info');
    });
  }
  function render(el) {
    const { esc } = S.utils;
    const list = S.store.data().changelog || [];
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">История изменений</div>
        <div class="view-sub">Импорты, дедуп, массовые операции и важные действия.</div>
      </div></div>
      <div class="card">
        ${list.length ? list.map(c => `
          <div class="list-item" style="cursor:default">
            <p>${esc(c.message)}</p>
            <p class="view-sub">${esc(c.at || '')} · ${esc(c.kind || '')}</p>
          </div>`).join('') : '<p class="view-sub">Пока пусто — появится после импорта, дедупа, демо-данных и т.п.</p>'}
      </div>`;
  }
  return { render, push };
})();

// STELLAR 2.0 architecture layer is documented in README_RU.md and QA_STELLAR_v2.0.md.
