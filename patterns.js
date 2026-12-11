window.S = window.S || {};
S.modules = S.modules || {};
S.modules.patterns = (() => {
  function render(el) {
    const { esc, vectorize, cosine } = S.utils;
    const dreams = S.store.data().dreams || [];
    const months = {};
    dreams.forEach(d => { const m = (d.date || '').slice(0, 7); if (m) months[m] = (months[m] || 0) + 1; });
    const monthEntries = Object.entries(months).sort((a, b) => a[0].localeCompare(b[0]));
    const maxM = Math.max(1, ...monthEntries.map(x => x[1]));
    const cooc = {};
    dreams.forEach(d => {
      const tags = (d.tags || []).map(t => t.toLowerCase());
      for (let i = 0; i < tags.length; i++)
        for (let j = i + 1; j < tags.length; j++) {
          const key = [tags[i], tags[j]].sort().join(' × ');
          cooc[key] = (cooc[key] || 0) + 1;
        }
    });
    const topCooc = Object.entries(cooc).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const vecs = dreams.map(d => ({ id: d.id, title: d.title, v: vectorize([d.title, d.description, (d.tags || []).join(' ')].join(' ')) }));
    const pairs = [];
    for (let i = 0; i < Math.min(vecs.length, 45); i++)
      for (let j = i + 1; j < Math.min(vecs.length, 45); j++) {
        const s = cosine(vecs[i].v, vecs[j].v);
        if (s > 0.22) pairs.push({ a: vecs[i], b: vecs[j], s });
      }
    pairs.sort((a, b) => b.s - a.s);

    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Паттерны</div>
        <div class="view-sub">Описательная аналитика частот и сходства. Не прогноз будущего.</div>
      </div></div>
      <div class="card">
        <div class="card-h">По месяцам</div>
        <div style="display:flex;align-items:flex-end;gap:5px;height:110px">
          ${monthEntries.map(([m, c]) => `
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px" title="${m}: ${c}">
              <div style="width:100%;background:linear-gradient(180deg,#a78bfa,#38bdf8);border-radius:5px 5px 2px 2px;height:${(c / maxM) * 100}%"></div>
              <span style="font-size:.62rem;color:var(--dim)">${m.slice(5)}</span>
            </div>`).join('') || '<p class="view-sub">Нет дат</p>'}
        </div>
      </div>
      <div class="grid-2" style="margin-top:12px">
        <div class="card">
          <div class="card-h">Co-occurrence тегов</div>
          ${topCooc.map(([k, v]) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:.84rem"><span>${esc(k)}</span><span style="color:var(--accent)">${v}</span></div>`).join('') || '<p class="view-sub">Мало тегов</p>'}
        </div>
        <div class="card">
          <div class="card-h">Текстовое сходство</div>
          ${pairs.slice(0, 10).map(p => `
            <div style="padding:7px 0;border-bottom:1px solid var(--border);font-size:.82rem">
              <div style="display:flex;justify-content:space-between"><span>${esc((p.a.title || '').slice(0, 28))}</span><span style="color:var(--cyan)">${(p.s * 100).toFixed(0)}%</span></div>
              <div style="color:var(--muted)">${esc((p.b.title || '').slice(0, 36))}</div>
            </div>`).join('') || '<p class="view-sub">Недостаточно текста</p>'}
        </div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="card-h">Dreamscape</div>
        <div id="dreamscapeHost"></div>
      </div>`;
    S.viz.dreamscape.render(document.getElementById('dreamscapeHost'), dreams);
  }
  return { render };
})();
