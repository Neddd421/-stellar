window.S = window.S || {};
S.modules = S.modules || {};
S.modules.heatmap = (() => {
  function render(el) {
    const { esc } = S.utils;
    const dreams = S.store.data().dreams || [];
    const sleep = S.store.data().sleepLogs || [];
    const byDay = {};
    dreams.forEach(d => { if (!d.date) return; byDay[d.date] = byDay[d.date] || { dreams:0, sleep:null, tags:[] }; byDay[d.date].dreams++; (d.tags||[]).forEach(t=>byDay[d.date].tags.push(t)); });
    sleep.forEach(s => { if (!s.date) return; byDay[s.date] = byDay[s.date] || { dreams:0, sleep:null, tags:[] }; byDay[s.date].sleep = s.quality; });
    const days = Object.keys(byDay).sort();
    const maxD = Math.max(1, ...Object.values(byDay).map(x=>x.dreams));
    // last 12 weeks grid ending today
    const today = new Date();
    const cells = [];
    for (let i = 83; i >= 0; i--) {
      const dt = new Date(today); dt.setDate(dt.getDate()-i);
      const key = dt.toISOString().slice(0,10);
      const info = byDay[key];
      const intensity = info ? info.dreams/maxD : 0;
      const bg = info ? `rgba(167,139,250,${0.15+intensity*0.75})` : 'rgba(255,255,255,.04)';
      cells.push(`<div title="${key}${info?': снов '+info.dreams:''}" style="width:12px;height:12px;border-radius:3px;background:${bg}"></div>`);
    }
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Календарь активности</div>
        <div class="view-sub">Тепловая карта записей за ~12 недель. Ярче = больше снов в день.</div>
      </div></div>
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;gap:4px;max-width:420px">${cells.join('')}</div>
        <div class="card-h" style="margin-top:16px">Дни с записями · ${days.length}</div>
        ${days.slice(-30).reverse().map(d => {
          const info = byDay[d];
          return `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:.86rem">
            <span>${esc(d)}</span>
            <span style="color:var(--muted)">снов ${info.dreams}${info.sleep!=null?' · сон '+info.sleep+'/10':''}</span>
          </div>`;
        }).join('') || '<p class="view-sub">Пусто</p>'}
      </div>`;
  }
  return { render };
})();
