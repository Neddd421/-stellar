window.S = window.S || {};
S.modules = S.modules || {};
S.modules.analyticsHub = (() => {
  let filter='all';
  function render(el){
    const dreams=(S.store.data().dreams||[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const now=new Date(); const cut=new Date(); cut.setDate(cut.getDate()-30);
    const recent=dreams.filter(d=>d.date&&new Date(d.date+'T23:59:59')>=cut);
    const pool=filter==='30'?recent:filter==='rated'?dreams.filter(d=>S.analytics.score.dream(d).score!=null):dreams;
    const agg=S.analytics.score.aggregate(pool);
    const scored=agg.rows;
    const byMonth={}; pool.forEach(d=>{const k=(d.date||'').slice(0,7);if(k)byMonth[k]=(byMonth[k]||0)+1;});
    const months=Object.entries(byMonth).sort((a,b)=>a[0].localeCompare(b[0])).slice(-12); const max=Math.max(1,...months.map(x=>x[1]));
    const topTags={};pool.forEach(d=>(d.tags||[]).forEach(t=>topTags[t]=(topTags[t]||0)+1));
    const tags=Object.entries(topTags).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const topChars={};pool.forEach(d=>(d.characters||[]).forEach(t=>topChars[t]=(topChars[t]||0)+1));
    const chars=Object.entries(topChars).sort((a,b)=>b[1]-a[1]).slice(0,8);
    const axes=agg.axes.filter(a=>a.score!=null).sort((a,b)=>b.score-a.score);
    el.innerHTML=`<div class="view-head"><div><div class="view-title">Аналитический центр</div><div class="view-sub">Сводная панель частот, оценок, повторяющихся сущностей и направлений. Все показатели вычисляются из локального архива.</div></div><div class="segmented"><button class="btn btn-sm ${filter==='all'?'btn-primary':''}" onclick="S.modules.analyticsHub.setFilter('all')">Весь архив</button><button class="btn btn-sm ${filter==='30'?'btn-primary':''}" onclick="S.modules.analyticsHub.setFilter('30')">30 дней</button><button class="btn btn-sm ${filter==='rated'?'btn-primary':''}" onclick="S.modules.analyticsHub.setFilter('rated')">С оценкой</button></div></div>
      <div class="grid-4"><div class="kpi"><b>${pool.length}</b><span>Снов в выборке</span></div><div class="kpi"><b>${agg.mean==null?'—':agg.mean}</b><span>Средний индекс / 100</span></div><div class="kpi"><b>${axes.length}/7</b><span>Направлений с данными</span></div><div class="kpi"><b>${new Set(pool.flatMap(d=>d.characters||[])).size}</b><span>Уникальных персонажей</span></div></div>
      <div class="grid-2" style="margin-top:12px"><section class="card"><div class="card-h">Активность по месяцам</div><div class="month-bars">${months.map(([m,n])=>`<div class="month-bar"><b>${n}</b><i style="height:${Math.max(3,n/max*100)}%"></i><small>${m.slice(5)}</small></div>`).join('')||'<p class="view-sub">Нет дат</p>'}</div></section><section class="card"><div class="card-h">Средние индексы направлений</div>${agg.axes.map(a=>`<div class="axis-row"><div class="axis-label"><span>${a.short}</span><b>${a.score==null?'—':a.score}</b></div><div class="axis-track"><i style="width:${a.score??0}%"></i></div></div>`).join('')}</section></div>
      <div class="grid-2" style="margin-top:12px"><section class="card"><div class="card-h">Повторяющиеся теги</div>${tags.map(([t,n])=>`<div class="rank-row"><span>${S.utils.esc(t)}</span><b>${n}</b></div>`).join('')||'<p class="view-sub">Добавляй теги к записям, чтобы видеть повторяющиеся мотивы.</p>'}</section><section class="card"><div class="card-h">Персонажи в архиве</div>${chars.map(([t,n])=>`<div class="rank-row"><span>${S.utils.esc(t)}</span><b>${n}</b></div>`).join('')||'<p class="view-sub">Персонажи появятся здесь после заполнения дневника.</p>'}</section></div>
      <section class="card" style="margin-top:12px"><div class="card-h">Исследовательские инструменты</div><div class="tool-launch-grid"><button class="tool-launch" onclick="S.router.navigate('patterns')"><b>Паттерны</b><span>Частоты, совместные теги и текстовое сходство</span></button><button class="tool-launch" onclick="S.router.navigate('compare')"><b>Сравнение снов</b><span>Сопоставление отдельных записей</span></button><button class="tool-launch" onclick="S.router.navigate('periodCompare')"><b>Сравнение периодов</b><span>Изменения метрик во времени</span></button><button class="tool-launch" onclick="S.router.navigate('heatmap')"><b>Календарь</b><span>Плотность записей по датам</span></button><button class="tool-launch" onclick="S.router.navigate('radar')"><b>Радар метрик</b><span>Многомерный профиль</span></button><button class="tool-launch" onclick="S.router.navigate('chains')"><b>Цепочки и мотивы</b><span>Пути и повторяющиеся комбинации</span></button></div></section>
      <p class="view-sub" style="margin-top:12px">Аналитические связи и совпадения — описательные сигналы для исследования. Они сами по себе не доказывают причинность или скрытый смысл.</p>`;
  }
  function setFilter(v){filter=v;S.router.navigate('analytics');}
  return {render,setFilter};
})();
