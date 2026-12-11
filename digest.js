window.S = window.S || {};
S.modules = S.modules || {};
S.modules.digest = (() => {
  function render(el) {
    const { esc, today } = S.utils;
    const dates = S.modules.night.allDates();
    const last = dates[0];
    const ep = last ? S.modules.night.episode(last) : null;
    const insights = S.modules.insights.compute().slice(0, 3);
    const active = (S.store.data().experiments || []).filter(e => e.status === 'active');
    const dreams = S.store.data().dreams || [];
    const lastDream = [...dreams].sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
    let gap = null;
    if (lastDream?.date) gap = Math.floor((Date.now() - new Date(lastDream.date).getTime()) / 86400000);

    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Ночной дайджест</div>
        <div class="view-sub">Офлайн-сводка: последний эпизод, инсайты, эксперименты, пауза в записях.</div>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Последний эпизод · ${esc(last || '—')}</div>
        ${ep ? `<p>Сон: ${ep.sleep ? esc(ep.sleep.durationLabel||'записан') : 'нет sleep-log'} · сновидений: ${ep.dreams.length}</p>
          ${ep.dreams.slice(0,3).map(d=>`<div class="list-item" onclick="S.modules.journal.edit('${d.id}')"><h3>${esc(d.title||'')}</h3></div>`).join('')}
          <button class="btn btn-sm" onclick="S.router.navigate('night')">Открыть эпизод</button>` : '<p class="view-sub">Нет данных</p>'}
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Инсайты</div>
        ${insights.map(i=>`<p style="font-size:.9rem;margin:6px 0">${esc(i.text)}</p>`).join('')}
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Эксперименты</div>
        ${active.map(e=>`<p>${esc(e.title)} · ${esc(e.status)}</p>`).join('') || '<p class="view-sub">Нет активных</p>'}
      </div>
      <div class="card">
        <p>${gap != null ? (gap >= 2 ? `Пауза в записях: ${gap} дн.` : 'Запись свежая') : 'Архив пуст'}</p>
        <button class="btn btn-primary" onclick="S.router.navigate('journal')">Записать сон</button>
      </div>`;
  }
  return { render };
})();
