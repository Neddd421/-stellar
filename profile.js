window.S = window.S || {};
S.modules = S.modules || {};
S.modules.profile = (() => {
  let range = 30;
  const esc = s => S.utils.esc(String(s ?? ''));
  function sparkline(rows, width=680, height=150) {
    const pts = rows.filter(x=>x.result.score!=null);
    if (!pts.length) return '<div class="empty">Пока недостаточно оценённых снов для динамики.</div>';
    const pad=18, min=0, max=100, step=(width-pad*2)/Math.max(1,pts.length-1);
    const coords=pts.map((x,i)=>({x:pad+i*step,y:height-pad-(x.result.score-min)/(max-min)*(height-pad*2)}));
    const line=coords.map(p=>`${p.x},${p.y}`).join(' ');
    const area=`${pad},${height-pad} ${line} ${coords[coords.length-1].x},${height-pad}`;
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Динамика индекса сновидений" style="width:100%;height:auto;display:block"><defs><linearGradient id="profileFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a78bfa" stop-opacity=".32"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></linearGradient></defs>${[0,25,50,75,100].map(v=>{const y=height-pad-v/100*(height-pad*2);return `<line x1="${pad}" x2="${width-pad}" y1="${y}" y2="${y}" stroke="rgba(148,163,184,.16)"/><text x="3" y="${y+4}" fill="#8190aa" font-size="10">${v}</text>`}).join('')}<polygon points="${area}" fill="url(#profileFill)"/><polyline points="${line}" fill="none" stroke="#a78bfa" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${coords.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#d8ccff"><title>${esc(pts[i].dream.date)} · ${pts[i].result.score}/100</title></circle>`).join('')}</svg>`;
  }
  function render(el) {
    const all=(S.store.data().dreams||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
    const cutoff=new Date(); cutoff.setDate(cutoff.getDate()-range);
    const dreams=range===0?all:all.filter(d=>!d.date||new Date(d.date+'T23:59:59')>=cutoff);
    const agg=S.analytics.score.aggregate(dreams);
    const scored=agg.rows;
    const scores=scored.map(x=>x.result.score);
    const variance=scores.length>1?Math.sqrt(scores.reduce((s,v)=>s+Math.pow(v-agg.mean,2),0)/scores.length):null;
    const best=agg.best, low=agg.lowest;
    const strongest=agg.axes.filter(a=>a.score!=null).slice().sort((a,b)=>b.score-a.score).slice(0,2);
    const weakest=agg.axes.filter(a=>a.score!=null).slice().sort((a,b)=>a.score-b.score).slice(0,2);
    el.innerHTML=`<div class="view-head"><div><div class="view-title">Профиль сновидений</div><div class="view-sub">Персональная динамика характеристик сна. Сравнение периодов, сильные стороны и зоны с недостатком наблюдений.</div></div><div class="segmented"><button class="btn btn-sm ${range===7?'btn-primary':''}" onclick="S.modules.profile.setRange(7)">7 дней</button><button class="btn btn-sm ${range===30?'btn-primary':''}" onclick="S.modules.profile.setRange(30)">30 дней</button><button class="btn btn-sm ${range===90?'btn-primary':''}" onclick="S.modules.profile.setRange(90)">90 дней</button><button class="btn btn-sm ${range===0?'btn-primary':''}" onclick="S.modules.profile.setRange(0)">Всё время</button></div></div>
      <div class="grid-4 profile-kpis"><div class="kpi"><b>${agg.mean==null?'—':agg.mean+' / 100'}</b><span>Средний индекс</span></div><div class="kpi"><b>${dreams.length}</b><span>Записей в периоде</span></div><div class="kpi"><b>${scored.length}</b><span>Записей с индексом</span></div><div class="kpi"><b>${variance==null?'—':variance.toFixed(1)}</b><span>Разброс значений · σ</span></div></div>
      <div class="grid-2" style="margin-top:12px"><section class="card"><div class="card-h">Профиль по направлениям</div>${agg.axes.map(a=>`<div class="axis-row"><div class="axis-label"><span>${a.icon} ${esc(a.label)}</span><b>${a.score==null?'—':a.score+'/100'}</b></div><div class="axis-track"><i style="width:${a.score??0}%"></i></div><small>${a.count} ${a.count===1?'сон':'снов'} с данными</small></div>`).join('')}</section><section class="card"><div class="card-h">Что выделяется</div><div class="profile-insight"><b>Сильные направления</b><p>${strongest.length?strongest.map(a=>`${esc(a.short)} (${a.score}/100)`).join(' · '):'Пока нет данных'}</p></div><div class="profile-insight"><b>Направления с низкими значениями</b><p>${weakest.length?weakest.map(a=>`${esc(a.short)} (${a.score}/100)`).join(' · '):'Пока нет данных'}</p></div><div class="profile-insight"><b>Личный максимум</b><p>${best?`${esc(best.dream.title||'Без названия')} · ${best.result.score}/100 · ${esc(best.dream.date||'')}`:'Нет оценённых снов'}</p></div><div class="profile-insight"><b>Минимум периода</b><p>${low?`${esc(low.dream.title||'Без названия')} · ${low.result.score}/100 · ${esc(low.dream.date||'')}`:'Нет оценённых снов'}</p></div></section></div>
      <section class="card" style="margin-top:12px"><div class="card-h">Динамика индекса</div>${sparkline(scored)}<p class="view-sub">Каждая точка — отдельная запись. Индекс отражает заполненные характеристики, а не «хорошесть» или медицинское качество сна.</p></section>
      <section class="card" style="margin-top:12px"><div class="card-h">Последние оценки</div>${scored.slice().reverse().slice(0,12).map(x=>`<div class="list-item" onclick="S.modules.journal.edit('${esc(x.dream.id)}')"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(x.dream.title||'Без названия')}</b><span class="score-pill"><b>${x.result.score}</b>/100</span></div><p>${esc(x.dream.date||'')} · заполнено ${x.result.filled}/${x.result.possible} метрик · ${x.result.availableAxes}/7 направлений</p></div>`).join('')||'<div class="empty">Добавь сны с оценками, чтобы сформировать профиль.</div>'}</section>
      <p class="view-sub" style="margin-top:12px">Методика: каждая шкала 1–10 переводится в 0–100; внутри направления считается среднее доступных шкал, затем равновесное среднее доступных направлений. Для общего индекса нужны минимум 3 направления. «Н/д» исключается. Это описательная исследовательская метрика, не медицинская оценка.</p>`;
  }
  function setRange(n){range=n;S.router.navigate('profile');}
  return {render,setRange};
})();
