/** Temporal pulse charts for entities */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.entityTimeline = (() => {
  function monthlySeries(type, name) {
    const key = name.toLowerCase();
    const dreams = S.utils.filterByPeriod(S.store.data().dreams || []);
    const months = {};
    const emoByMonth = {};
    dreams.forEach(d => {
      if (!d.date) return;
      const arr = type === 'character' ? d.characters : type === 'location' ? d.locations : d.tags;
      if (!(arr || []).some(x => String(x).toLowerCase() === key)) return;
      const m = d.date.slice(0, 7);
      months[m] = (months[m] || 0) + 1;
      (d.emotions || []).forEach(e => {
        emoByMonth[m] = emoByMonth[m] || {};
        emoByMonth[m][e] = (emoByMonth[m][e] || 0) + 1;
      });
    });
    const keys = Object.keys(months).sort();
    return { keys, months, emoByMonth };
  }

  function barChart(keys, months) {
    if (!keys.length) return '<p class="view-sub">Нет точек</p>';
    const max = Math.max(1, ...keys.map(k => months[k]));
    const w = Math.max(320, keys.length * 36);
    const h = 140;
    let bars = '';
    keys.forEach((k, i) => {
      const v = months[k];
      const bh = (v / max) * 100;
      const x = 30 + i * 36;
      bars += `<rect x="${x}" y="${110 - bh}" width="24" height="${bh}" rx="3" fill="rgba(167,139,250,.75)"/>`;
      bars += `<text x="${x + 12}" y="128" fill="#94a3b8" font-size="9" text-anchor="middle">${k.slice(2)}</text>`;
      bars += `<text x="${x + 12}" y="${104 - bh}" fill="#e9d5ff" font-size="10" text-anchor="middle">${v}</text>`;
    });
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:100%;height:auto;background:rgba(0,0,0,.15);border-radius:12px">${bars}</svg>`;
  }

  function render(el) {
    const { esc } = S.utils;
    const ents = S.graph.engine.collectEntities(S.utils.filterByPeriod(S.store.data().dreams || []));
    const type = (document.getElementById('tlType') || {}).value || 'character';
    const list = type === 'location' ? ents.locations : type === 'tag' ? ents.tags : ents.characters;
    const name = (document.getElementById('tlName') || {}).value || (list[0] && list[0].name) || '';
    const series = name ? monthlySeries(type, name) : { keys: [], months: {}, emoByMonth: {} };

    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Таймлайн сущности</div>
        <div class="view-sub">Пульс появлений по месяцам и эмоции рядом.</div>
      </div></div>
      ${S.modules.period.barHtml('timeline')}
      <div class="card" style="margin-bottom:12px">
        <div class="form-grid">
          <div class="form-row"><label>Тип</label>
            <select id="tlType" onchange="S.router.navigate('timeline')">
              <option value="character" ${type==='character'?'selected':''}>Персонаж</option>
              <option value="location" ${type==='location'?'selected':''}>Локация</option>
              <option value="tag" ${type==='tag'?'selected':''}>Тег</option>
            </select>
          </div>
          <div class="form-row"><label>Имя</label>
            <select id="tlName" onchange="S.router.navigate('timeline')">
              ${list.map(x => `<option value="${esc(x.name)}" ${x.name===name?'selected':''}>${esc(x.name)} · ${x.count}</option>`).join('') || '<option value="">—</option>'}
            </select>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-h">${esc(name || '—')}</div>
        ${barChart(series.keys, series.months)}
        <div class="card-h" style="margin-top:14px">Эмоции по месяцам</div>
        ${series.keys.map(k => {
          const emos = Object.entries(series.emoByMonth[k] || {}).sort((a,b)=>b[1]-a[1]).slice(0,5);
          return `<div style="padding:6px 0;border-bottom:1px solid var(--border);font-size:.86rem">
            <b>${k}</b> · появлений ${series.months[k]} · ${emos.map(([e,c])=>esc(e)+'('+c+')').join(', ') || '—'}</div>`;
        }).join('') || '<p class="view-sub">Нет данных</p>'}
        ${name ? `<button class="btn btn-sm" style="margin-top:10px" onclick="S.modules.entityProfile.open('${type}','${esc(name).replace(/'/g,"\\'")}')">Открыть досье</button>` : ''}
      </div>`;
  }
  return { render, monthlySeries };
})();
