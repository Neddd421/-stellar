window.S = window.S || {};
S.modules = S.modules || {};
S.modules.courses = (() => {
  function recommend() {
    const catalog = (S.data && S.data.COURSE_CATALOG) || [];
    const dreams = S.store.data().dreams || [];
    const sums = {}, counts = {};
    dreams.forEach(d => {
      const m = d.metrics || {};
      Object.keys(m).forEach(id => {
        if (m[id] && !m[id].na && m[id].val != null) {
          sums[id] = (sums[id] || 0) + Number(m[id].val);
          counts[id] = (counts[id] || 0) + 1;
        }
      });
    });
    return catalog.map(c => {
      let score = 0, hits = 0;
      (c.targets || []).forEach(id => {
        if (counts[id] >= 2) {
          const avg = sums[id] / counts[id];
          if (avg <= 5) { score += (5 - avg); hits++; }
        }
      });
      return { c, score, hits };
    }).filter(x => x.hits > 0).sort((a, b) => b.score - a.score).slice(0, 4);
  }

  function render(el) {
    const { esc } = S.utils;
    const catalog = (S.data && S.data.COURSE_CATALOG) || [];
    const mine = S.store.data().myCourses || [];
    const rec = recommend();
    let recHtml = '';
    if (rec.length) {
      recHtml = `<div class="card" style="margin-bottom:12px"><div class="card-h">Рекомендации по твоим шкалам</div>` +
        rec.map(({ c, score }) => `<div class="list-item" style="cursor:default">
          <h3>${esc(c.title)}</h3>
          <p class="view-sub">Низкие оценки по целям курса · score ${score.toFixed(1)}</p>
          ${mine.includes(c.id) ? '<span class="tag tag-mint">уже в моих</span>' :
            `<button class="btn btn-sm btn-primary" onclick="S.modules.courses.add('${c.id}')">Добавить</button>`}
        </div>`).join('') + `</div>`;
    }
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Курсы и практики</div>
        <div class="view-sub">Каталог STELLAR + рекомендации по низким шкалам. Не медицина и не гарантия.</div>
      </div></div>
      ${recHtml}
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Мои курсы · ${mine.length}</div>
        ${mine.length ? mine.map(id => {
          const c = catalog.find(x => x.id === id);
          if (!c) return '';
          return `<div class="list-item" style="cursor:default">
            <h3>${esc(c.title)}</h3>
            <p class="view-sub">${esc(c.level)} · ${c.days} дней</p>
            <ol style="margin:8px 0 8px 18px;color:var(--muted);font-size:.84rem">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
            ${c.modules?.length ? `<details style="margin:8px 0"><summary>Полная программа · ${c.modules.length} модулей</summary>${c.modules.map((m,i)=>`<div style="padding:8px 0;border-bottom:1px solid var(--border)"><b>${i+1}. ${esc(m.title)}</b><p class="view-sub">${esc(m.lesson)}</p><p style="font-size:.82rem">${esc(m.practice)}</p></div>`).join('')}</details>` : ''}
            ${c.learningOutcomes?.length ? `<p class="view-sub"><b>Результаты обучения:</b> ${c.learningOutcomes.map(esc).join(' · ')}</p>` : ''}
            ${c.assessment?.length ? `<p class="view-sub"><b>Проверка освоения:</b> ${c.assessment.map(esc).join(' · ')}</p>` : ''}
            ${c.evidenceNote ? `<p class="view-sub"><b>Методологическая оговорка:</b> ${esc(c.evidenceNote)}</p>` : ''}
            ${c.safetyNote ? `<p class="view-sub"><b>Безопасность:</b> ${esc(c.safetyNote)}</p>` : ''}
            <button class="btn btn-sm btn-danger" onclick="S.modules.courses.drop('${c.id}')">Убрать</button>
          </div>`;
        }).join('') : '<p class="view-sub">Пока ничего не добавлено</p>'}
      </div>
      <div class="card">
        <div class="card-h">Каталог · ${catalog.length} курсов <span class="tag">+40 новых</span></div>
        ${catalog.map(c => `
          <div class="list-item" style="cursor:default">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <h3>${esc(c.title)}</h3><span class="tag">${esc(c.level)}</span>
            </div>
            <p class="view-sub">${c.days} дней · цели: ${(c.targets || []).slice(0, 6).join(', ')}</p>
            <ol style="margin:8px 0 8px 18px;color:var(--muted);font-size:.84rem">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
            ${mine.includes(c.id) ? '<span class="tag tag-mint">в моих</span>' :
              `<button class="btn btn-sm btn-primary" onclick="S.modules.courses.add('${c.id}')">Добавить</button>`}
          </div>`).join('') || '<p class="view-sub">Каталог не загружен</p>'}
      </div>`;
  }
  function add(id) {
    S.store.updateData(data => {
      data.myCourses = data.myCourses || [];
      if (!data.myCourses.includes(id)) data.myCourses.push(id);
    });
    S.router.navigate('courses');
  }
  function drop(id) {
    S.store.updateData(data => {
      data.myCourses = (data.myCourses || []).filter(x => x !== id);
    });
    S.router.navigate('courses');
  }
  return { render, add, drop };
})();
