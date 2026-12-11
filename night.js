/** Unified night episode: sleep + dreams + metrics + experiments by date */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.night = (() => {
  function episode(date) {
    const data = S.store.data();
    const dreams = (data.dreams || []).filter(d => d.date === date);
    const sleep = (data.sleepLogs || []).find(s => s.date === date) || null;
    const logs = (data.experimentLogs || []).filter(l => l.date === date);
    const exIds = new Set(logs.map(l => l.experimentId));
    const experiments = (data.experiments || []).filter(e => exIds.has(e.id));
    return { date, sleep, dreams, experimentLogs: logs, experiments };
  }

  function allDates() {
    const set = new Set();
    (S.store.data().dreams || []).forEach(d => d.date && set.add(d.date));
    (S.store.data().sleepLogs || []).forEach(s => s.date && set.add(s.date));
    (S.store.data().experimentLogs || []).forEach(l => l.date && set.add(l.date));
    return [...set].filter(S.utils.inPeriod).sort().reverse();
  }

  function render(el) {
    const { esc } = S.utils;
    const dates = allDates();
    const sel = (document.getElementById('nightDate') || {}).value || dates[0] || S.utils.today();
    const ep = episode(sel);
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Эпизод ночи</div>
        <div class="view-sub">Сон + записи снов + логи экспериментов за одну дату — сквозная единица исследования.</div>
      </div></div>
      ${S.modules.period.barHtml('night')}
      <div class="card" style="margin-bottom:12px">
        <label>Дата</label>
        <select id="nightDate" onchange="S.router.navigate('night')">
          ${dates.map(d => `<option value="${d}" ${d===sel?'selected':''}>${d}</option>`).join('') || `<option value="${S.utils.today()}">${S.utils.today()}</option>`}
        </select>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Сон</div>
        ${ep.sleep ? `<p>постель ${esc(ep.sleep.bedTime||'—')} · заснул ${esc(ep.sleep.onset||'—')} · подъём ${esc(ep.sleep.wakeTime||'—')}</p>
          <p>длительность ${esc(ep.sleep.durationLabel||'—')} · качество ${ep.sleep.quality??'—'}/10 · энергия ${ep.sleep.energy??'—'}/10</p>
          <p class="view-sub">${esc(ep.sleep.notes||'')}</p>` : '<p class="view-sub">Нет записи сна — добавь во вкладке «Сон»</p>'}
        <button class="btn btn-sm" onclick="S.router.navigate('sleep')">К журналу сна</button>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Сны · ${ep.dreams.length}</div>
        ${ep.dreams.map(d => `
          <div class="list-item" onclick="S.modules.journal.edit('${d.id}')">
            <h3>${esc(d.title||'без названия')}</h3>
            <p>${esc((d.description||'').slice(0,180))}</p>
            <div>${(d.characters||[]).slice(0,4).map(c=>`<span class="tag tag-cyan">${esc(c)}</span>`).join('')}
            ${(d.locations||[]).slice(0,3).map(l=>`<span class="tag tag-mint">${esc(l)}</span>`).join('')}</div>
            <button class="btn btn-sm" onclick="event.stopPropagation();S.modules.stella.askAboutDream('${d.id}')">Stella об этом сне</button>
          </div>`).join('') || '<p class="view-sub">Нет записей снов</p>'}
      </div>
      <div class="card">
        <div class="card-h">Эксперименты в этот день · ${ep.experimentLogs.length}</div>
        ${ep.experimentLogs.map(l => {
          const ex = ep.experiments.find(e => e.id === l.experimentId);
          return `<div class="list-item" style="cursor:default">
            <h3>${esc(ex?.title || l.experimentId)}</h3>
            <p>оценка ${l.score}/10 · практика: ${l.didPractice ? 'да' : 'нет'}</p>
            <p class="view-sub">${esc(l.note||'')}</p>
          </div>`;
        }).join('') || '<p class="view-sub">Нет логов экспериментов</p>'}
      </div>`;
  }
  return { render, episode, allDates };
})();
