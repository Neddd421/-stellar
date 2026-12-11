window.S = window.S || {};
S.modules = S.modules || {};
S.modules.entities = (() => {
  function render(el) {
    const { esc } = S.utils;
    const ents = S.graph.engine.collectEntities(S.store.data().dreams || []);
    const block = (title, arr, cls) => `
      <div class="card"><div class="card-h">${title} · ${arr.length}</div>
      ${arr.slice(0, 30).map(e => `
        <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:.88rem">
          <span>${esc(e.name)}</span><span class="tag ${cls}">${e.count}</span>
        </div>`).join('') || '<p class="view-sub">Пусто</p>'}</div>`;
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Сущности</div>
        <div class="view-sub">Индекс персонажей, локаций, тегов, объектов и эмоций из дневника.</div>
      </div></div>
      <div class="grid-2">
        ${block('Персонажи', ents.characters, 'tag-cyan')}
        ${block('Локации', ents.locations, 'tag-mint')}
        ${block('Теги', ents.tags, 'tag-amber')}
        ${block('Эмоции', ents.emotions, 'tag-rose')}
      </div>`;
  }
  return { render };
})();
