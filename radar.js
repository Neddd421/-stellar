window.S = window.S || {};
S.modules = S.modules || {};
S.modules.radar = (() => {
  // Aggregate metric groups into 6 axes
  const AXES = [
    { key: 'visual', label: 'Визуал', ids: ['m1','m4','m5','m6','m23','m29'] },
    { key: 'memory', label: 'Память', ids: ['m2','m20','m40','m41'] },
    { key: 'body', label: 'Тело/сенсорика', ids: ['m9','m10','m8','m21'] },
    { key: 'emotion', label: 'Эмоции', ids: ['m11'] },
    { key: 'lucidity', label: 'Осознанность', ids: ['m12','m13','m14','m15'] },
    { key: 'immersion', label: 'Погружение', ids: ['m16','m3','m18'] }
  ];

  function axisValue(dream, ids) {
    const m = dream.metrics || {};
    const vals = ids.map(id => m[id]).filter(x => x && !x.na && x.val != null).map(x => Number(x.val));
    if (!vals.length) return null;
    return vals.reduce((a,b)=>a+b,0)/vals.length;
  }

  function radarSVG(values) {
    const N = values.length, cx=160, cy=160, R=120;
    let grid='', labels='', poly=[];
    for (let ring=1; ring<=4; ring++) {
      const pts=[];
      for (let i=0;i<N;i++){
        const a = -Math.PI/2 + i*2*Math.PI/N;
        const r = R*ring/4;
        pts.push(`${cx+Math.cos(a)*r},${cy+Math.sin(a)*r}`);
      }
      grid += `<polygon points="${pts.join(' ')}" fill="none" stroke="rgba(148,163,255,.15)" stroke-width="1"/>`;
    }
    values.forEach((v,i) => {
      const a = -Math.PI/2 + i*2*Math.PI/N;
      const r = R * ((v.value==null?0:v.value)/10);
      poly.push(`${cx+Math.cos(a)*r},${cy+Math.sin(a)*r}`);
      const lx = cx+Math.cos(a)*(R+18), ly = cy+Math.sin(a)*(R+18);
      labels += `<text x="${lx}" y="${ly}" fill="#c4b5fd" font-size="11" text-anchor="middle">${v.label}</text>`;
      labels += `<text x="${lx}" y="${ly+12}" fill="#94a3b8" font-size="10" text-anchor="middle">${v.value==null?'—':v.value.toFixed(1)}</text>`;
    });
    return `<svg viewBox="0 0 320 320" style="width:100%;max-width:360px;height:auto">${grid}
      <polygon points="${poly.join(' ')}" fill="rgba(167,139,250,.25)" stroke="#a78bfa" stroke-width="2"/>
      ${labels}</svg>`;
  }

  function render(el) {
    const { esc } = S.utils;
    const dreams = [...(S.store.data().dreams||[])].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const sel = (document.getElementById('radarSel')||{}).value || (dreams[0]&&dreams[0].id) || '';
    const dream = dreams.find(d=>d.id===sel) || dreams[0];
    const axes = AXES.map(ax => ({ label: ax.label, value: dream ? axisValue(dream, ax.ids) : null }));
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Radar профиля</div>
        <div class="view-sub">6 осей из заполненных шкал записи. Пустые шкалы не считаются нулями.</div>
      </div></div>
      <div class="card">
        <label>Запись</label>
        <select id="radarSel" onchange="S.router.navigate('radar')">
          ${dreams.map(d=>`<option value="${d.id}" ${dream&&d.id===dream.id?'selected':''}>${esc((d.date||'')+' · '+(d.title||''))}</option>`).join('')||'<option>Нет записей</option>'}
        </select>
        <div style="display:flex;justify-content:center;margin-top:16px">${dream?radarSVG(axes):'<p class="view-sub">Нет данных</p>'}</div>
        <div class="grid-3" style="margin-top:12px">
          ${axes.map(a=>`<div class="kpi"><b>${a.value==null?'—':a.value.toFixed(1)}</b><span>${esc(a.label)}</span></div>`).join('')}
        </div>
      </div>`;
  }
  return { render };
})();
