/** Soft offline insights — no AI */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.insights = (() => {
  function compute() {
    const dreams = S.utils.filterByPeriod(S.store.data().dreams || [])
      .slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const out = [];
    if (!dreams.length) return [{ level: 'info', text: 'Архив пуст — инсайтов пока нет.' }];

    // missing tags 30d
    const now = new Date();
    const cutoff = new Date(now); cutoff.setDate(cutoff.getDate() - 30);
    const cut = cutoff.toISOString().slice(0, 10);
    const recent = dreams.filter(d => d.date && d.date >= cut);
    const older = dreams.filter(d => d.date && d.date < cut);
    const recentTags = new Set();
    recent.forEach(d => (d.tags || []).forEach(t => recentTags.add(S.utils.normalizeTag(t))));
    const oldTags = {};
    older.forEach(d => (d.tags || []).forEach(t => {
      const n = S.utils.normalizeTag(t);
      oldTags[n] = (oldTags[n] || 0) + 1;
    }));
    Object.entries(oldTags).filter(([t, n]) => n >= 2 && !recentTags.has(t)).slice(0, 5)
      .forEach(([t, n]) => out.push({ level: 'warn', text: `Тег «${t}» не встречался 30 дней (раньше ${n} раз).` }));

    // characters disappeared
    const recentChars = new Set();
    recent.forEach(d => (d.characters || []).forEach(c => recentChars.add(c.toLowerCase())));
    const oldChars = {};
    older.forEach(d => (d.characters || []).forEach(c => {
      const n = c.toLowerCase();
      oldChars[n] = oldChars[n] || { name: c, n: 0 };
      oldChars[n].n++;
    }));
    Object.values(oldChars).filter(x => x.n >= 2 && !recentChars.has(x.name.toLowerCase())).slice(0, 5)
      .forEach(x => out.push({ level: 'warn', text: `Персонаж «${x.name}» не появлялся 30 дней (раньше ${x.n}).` }));

    // lucidity streak low
    const last3 = dreams.filter(d => d.metrics && d.metrics.m12 && !d.metrics.m12.na).slice(-3);
    if (last3.length === 3) {
      const vals = last3.map(d => Number(d.metrics.m12.val));
      const avgAll = dreams.map(d => d.metrics?.m12).filter(x => x && !x.na).map(x => Number(x.val));
      if (avgAll.length >= 5) {
        const mean = avgAll.reduce((a, b) => a + b, 0) / avgAll.length;
        if (vals.every(v => v < mean - 0.5)) {
          out.push({ level: 'alert', text: `Осознанность (m12) ниже обычного три записи подряд (сейчас ${vals.join(', ')}, среднее архива ${mean.toFixed(1)}).` });
        }
      }
    }

    // writing gap
    const last = dreams[dreams.length - 1];
    if (last?.date) {
      const days = (Date.now() - new Date(last.date).getTime()) / 86400000;
      if (days >= 7) out.push({ level: 'info', text: `Последняя запись сна ${Math.floor(days)} дн. назад (${last.date}).` });
    }

    // high emotion repeat
    const emo = {};
    recent.forEach(d => (d.emotions || []).forEach(e => emo[e.toLowerCase()] = (emo[e.toLowerCase()] || 0) + 1));
    Object.entries(emo).filter(([, n]) => n >= 3).forEach(([e, n]) =>
      out.push({ level: 'info', text: `Эмоция «${e}» в ${n} недавних снах.` }));

    if (!out.length) out.push({ level: 'info', text: 'Явных аномалий по правилам не найдено — архив выглядит ровным.' });
    return out;
  }

  function render(el) {
    const { esc } = S.utils;
    const list = compute();
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Инсайты</div>
        <div class="view-sub">Локальные правила без ИИ. Не диагноз и не предсказание.</div>
      </div></div>
      ${S.modules.period.barHtml('insights')}
      <div class="card">
        ${list.map(i => {
          const color = i.level === 'alert' ? 'var(--danger)' : i.level === 'warn' ? 'var(--amber,#fbbf24)' : 'var(--muted)';
          return `<div class="list-item" style="cursor:default;border-left:3px solid ${color}">
            <p>${esc(i.text)}</p>
          </div>`;
        }).join('')}
      </div>`;
  }
  return { render, compute };
})();
