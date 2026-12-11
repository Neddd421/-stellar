window.S = window.S || {};
S.modules = S.modules || {};
S.modules.periodCompare = (() => {
  function stats(dreams) {
    const tags = {}, chars = {}, locs = {};
    const metrics = {};
    dreams.forEach(d => {
      (d.tags || []).forEach(t => tags[t] = (tags[t] || 0) + 1);
      (d.characters || []).forEach(t => chars[t] = (chars[t] || 0) + 1);
      (d.locations || []).forEach(t => locs[t] = (locs[t] || 0) + 1);
      Object.entries(d.metrics || {}).forEach(([id, m]) => {
        if (m && !m.na && m.val != null) {
          metrics[id] = metrics[id] || [];
          metrics[id].push(Number(m.val));
        }
      });
    });
    const avg = {};
    Object.entries(metrics).forEach(([id, arr]) => {
      avg[id] = arr.reduce((a, b) => a + b, 0) / arr.length;
    });
    return { n: dreams.length, tags, chars, locs, avg };
  }
  function inRange(d, from, to) {
    if (!d.date) return false;
    if (from && d.date < from) return false;
    if (to && d.date > to) return false;
    return true;
  }
  function top(obj, n = 6) {
    return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  function render(el) {
    const { esc, today } = S.utils;
    const aFrom = (document.getElementById('pcA0') || {}).value || '';
    const aTo = (document.getElementById('pcA1') || {}).value || '';
    const bFrom = (document.getElementById('pcB0') || {}).value || '';
    const bTo = (document.getElementById('pcB1') || {}).value || '';
    const all = S.store.data().dreams || [];
    const A = stats(all.filter(d => inRange(d, aFrom, aTo)));
    const B = stats(all.filter(d => inRange(d, bFrom, bTo)));
    const metricIds = new Set([...Object.keys(A.avg), ...Object.keys(B.avg)]);
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Сравнение периодов</div>
        <div class="view-sub">Два отрезка времени: объём, теги, персонажи, средние шкалы.</div>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <div class="form-grid">
          <div class="form-row"><label>Период A с</label><input type="date" id="pcA0" value="${esc(aFrom)}"></div>
          <div class="form-row"><label>по</label><input type="date" id="pcA1" value="${esc(aTo)}"></div>
          <div class="form-row"><label>Период B с</label><input type="date" id="pcB0" value="${esc(bFrom)}"></div>
          <div class="form-row"><label>по</label><input type="date" id="pcB1" value="${esc(bTo)}"></div>
        </div>
        <button class="btn btn-primary" style="margin-top:8px" onclick="S.router.navigate('periodCompare')">Сравнить</button>
      </div>
      <div class="grid-2">
        <div class="card"><div class="card-h">A · ${A.n} снов</div>
          <p>Топ теги: ${top(A.tags).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
          <p>Персонажи: ${top(A.chars).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
          <p>Локации: ${top(A.locs).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
        </div>
        <div class="card"><div class="card-h">B · ${B.n} снов</div>
          <p>Топ теги: ${top(B.tags).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
          <p>Персонажи: ${top(B.chars).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
          <p>Локации: ${top(B.locs).map(([t,c])=>esc(t)+'('+c+')').join(', ')||'—'}</p>
        </div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="card-h">Шкалы (среднее)</div>
        ${[...metricIds].slice(0, 12).map(id => {
          const av = A.avg[id], bv = B.avg[id];
          const delta = (av != null && bv != null) ? (bv - av) : null;
          return `<div style="display:flex;justify-content:space-between;font-size:.86rem;padding:4px 0;border-bottom:1px solid var(--border)">
            <span>${id}</span>
            <span>${av!=null?av.toFixed(1):'—'} → ${bv!=null?bv.toFixed(1):'—'}
            ${delta!=null?`(<b style="color:${delta>=0?'#34d399':'#f87171'}">${delta>=0?'+':''}${delta.toFixed(1)}</b>)`:''}</span>
          </div>`;
        }).join('') || '<p class="view-sub">Нет метрик в выбранных периодах</p>'}
      </div>`;
  }
  return { render };
})();
