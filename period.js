/** Global period filter UI widget helpers */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.period = (() => {
  function barHtml(reloadView) {
    const p = S.store.period();
    const { esc } = S.utils;
    return `<div class="card" style="margin-bottom:12px;padding:10px 12px">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end">
        <div class="form-row" style="margin:0"><label>Период с</label>
          <input type="date" id="perFrom" value="${esc(p.from||'')}"></div>
        <div class="form-row" style="margin:0"><label>по</label>
          <input type="date" id="perTo" value="${esc(p.to||'')}"></div>
        <button class="btn btn-sm btn-primary" type="button" onclick="S.modules.period.apply('${reloadView||''}')">Применить</button>
        <button class="btn btn-sm" type="button" onclick="S.modules.period.clear('${reloadView||''}')">Сбросить</button>
        <span class="view-sub">${p.from||p.to ? 'фильтр активен' : 'весь архив'}</span>
      </div>
    </div>`;
  }
  function apply(view) {
    const from = document.getElementById('perFrom')?.value || '';
    const to = document.getElementById('perTo')?.value || '';
    S.store.setPeriod(from, to);
    if (view) S.router.navigate(view);
  }
  function clear(view) {
    S.store.setPeriod('', '');
    if (view) S.router.navigate(view);
  }
  return { barHtml, apply, clear };
})();
