/**
 * Laboratory — system suggests experiments from archive + courses
 */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.lab = (() => {
  function suggestFromArchive() {
    const dreams = S.store.data().dreams || [];
    const catalog = (S.data && S.data.COURSE_CATALOG) || [];
    const metrics = (S.data && S.data.METRICS) || [];
    const suggestions = [];

    // 1) From low metric averages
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
    const lows = Object.keys(counts)
      .map(id => ({ id, avg: sums[id] / counts[id], n: counts[id] }))
      .filter(x => x.n >= 2 && x.avg <= 4.5)
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 5);

    lows.forEach(low => {
      const meta = metrics.find(m => m.id === low.id);
      const course = catalog.find(c => (c.targets || []).includes(low.id));
      suggestions.push({
        source: 'metrics',
        title: 'Подтянуть: ' + (meta?.name || low.id),
        hypothesis: `Если мягко практиковать внимание к «${meta?.name || low.id}», средний балл по дневнику может измениться (сейчас ~${low.avg.toFixed(1)}/10 по ${low.n} оценкам).`,
        metric: meta?.name || low.id,
        metricId: low.id,
        practice: course ? course.steps[0] : 'Перед сном сформулируй спокойное намерение заметить этот аспект; утром оцени по шкале.',
        courseId: course?.id || null,
        durationDays: course?.days || 14
      });
    });

    // 2) From recurring entities without course yet
    const ents = S.graph.engine.collectEntities(dreams);
    const topChar = ents.characters[0];
    if (topChar && topChar.count >= 2) {
      suggestions.push({
        source: 'entities',
        title: 'Персонаж-якорь: ' + topChar.name,
        hypothesis: `Персонаж «${topChar.name}» повторяется в ${topChar.count} снах. Если перед сном задавать ему открытый вопрос, диалоги и самостоятельность персонажей могут стать заметнее.`,
        metric: 'Самостоятельность персонажей',
        practice: 'Перед сном: «Позволь персонажу удивить меня». Во сне задай открытый вопрос. Утром запиши ответ дословно.',
        courseId: 'characters',
        durationDays: 21
      });
    }
    const topLoc = ents.locations[0];
    if (topLoc && topLoc.count >= 2) {
      suggestions.push({
        source: 'entities',
        title: 'Локация-якорь: ' + topLoc.name,
        hypothesis: `Локация «${topLoc.name}» повторяется. Намерение исследовать её ориентиры может усилить пространственную стабильность.`,
        metric: 'Пространственная стабильность',
        practice: 'Перед сном вспомни ориентиры места. Утром зарисуй или опиши маршрут.',
        courseId: 'space',
        durationDays: 14
      });
    }

    // 3) Default starters if empty archive
    if (!suggestions.length) {
      catalog.slice(0, 4).forEach(c => {
        suggestions.push({
          source: 'catalog',
          title: c.title,
          hypothesis: 'Базовая практика из каталога STELLAR для накопления данных.',
          metric: c.targets?.[0] || 'ясность',
          practice: c.steps[0],
          courseId: c.id,
          durationDays: c.days
        });
      });
    }

    return suggestions.slice(0, 8);
  }

  function render(el) {
    const { esc, today } = S.utils;
    const data = S.store.data();
    const experiments = data.experiments || [];
    const logs = data.experimentLogs || [];
    const suggestions = suggestFromArchive();

    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Лаборатория</div>
        <div class="view-sub">Система предлагает эксперименты по твоим шкалам и повторяющимся сущностям. Ты только подтверждаешь. Это самонаблюдение, не медицина и не доказательство причинности.</div>
      </div></div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-h">Предложения для тебя</div>
        ${suggestions.map((s, i) => `
          <div class="exp-card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <h3 style="font-size:.98rem">${esc(s.title)}</h3>
              <span class="tag">${esc(s.source)}</span>
            </div>
            <p style="font-size:.84rem;color:var(--muted);margin:6px 0">${esc(s.hypothesis)}</p>
            <p style="font-size:.78rem;color:var(--dim)">Практика: ${esc(s.practice)}</p>
            <p style="font-size:.78rem;color:var(--dim)">Метрика: ${esc(s.metric)} · ${s.durationDays} дней</p>
            <button class="btn btn-sm btn-primary" style="margin-top:8px" onclick="S.modules.lab.acceptSuggestion(${i})">Запустить этот эксперимент</button>
          </div>
        `).join('')}
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-h">Библиотека научных протоколов · ${(window.STELLAR_EXPERIMENT_CATALOG || []).length}</div>
        <p class="view-sub">30 новых протоколов самонаблюдения. Каждый содержит гипотезу, дизайн, измерение, анализ и ограничения. Это не медицинские эксперименты и не доказательство причинности.</p>
        ${(window.STELLAR_EXPERIMENT_CATALOG || []).map((ex, i) => `
          <details class="exp-card">
            <summary><b>${esc(ex.title)}</b> <span class="tag">${esc(ex.category)}</span> · ${ex.durationDays} дней</summary>
            <p class="view-sub"><b>Вопрос:</b> ${esc(ex.hypothesis)}</p>
            <p class="view-sub"><b>Дизайн:</b> ${esc(ex.design)}</p>
            <p class="view-sub"><b>Метрика:</b> ${esc(ex.metric)}</p>
            <p class="view-sub"><b>Анализ:</b> ${esc(ex.analysis)}</p>
            <ol style="margin:8px 0 8px 18px;color:var(--muted);font-size:.84rem">${ex.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
            <p class="view-sub"><b>Ограничения:</b> ${ex.limitations.map(esc).join(' · ')}</p>
            <p class="view-sub"><b>Безопасность:</b> ${esc(ex.safety)}</p>
            <button class="btn btn-sm btn-primary" onclick="S.modules.lab.startCatalogExperiment(${i})">Запустить протокол</button>
          </details>
        `).join('')}
      </div>

      ${experiments.length ? experiments.map(ex => {
        const exLogs = logs.filter(l => l.experimentId === ex.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
        const values = exLogs.map(l => Number(l.score)).filter(n => !Number.isNaN(n));
        const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
        const baseline = ex.baseline != null ? Number(ex.baseline) : null;
        const delta = mean != null && baseline != null ? mean - baseline : null;
        const pct = Math.min(100, Math.round((exLogs.length / Math.max(1, ex.durationDays)) * 100));
        const statusClass = ex.status === 'active' ? 'live' : ex.status === 'paused' ? 'pause' : 'done';
        return `
          <div class="exp-card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
              <h3 style="font-size:1.02rem">${esc(ex.title)}</h3>
              <span class="exp-status ${statusClass}">${esc(ex.status)}</span>
            </div>
            <p style="font-size:.84rem;color:var(--muted);margin:6px 0">${esc(ex.hypothesis || '')}</p>
            ${ex.design ? `<p class="view-sub"><b>Дизайн:</b> ${esc(ex.design)}</p>` : ''}
            <p style="font-size:.78rem;color:var(--dim)">Практика: ${esc(ex.practice || '—')} · Метрика: ${esc(ex.metric)}</p>
            ${ex.protocolSteps?.length ? `<details><summary>Протокол выполнения и ограничения</summary><ol>${ex.protocolSteps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="view-sub">${(ex.limitations||[]).map(esc).join(' · ')}</p><p class="view-sub">${esc(ex.safety||'')}</p></details>` : ''}
            <div class="progress"><i style="width:${pct}%"></i></div>
            <div class="grid-4" style="margin:10px 0">
              <div class="kpi"><b>${baseline != null ? baseline : '—'}</b><span>Baseline</span></div>
              <div class="kpi"><b>${mean != null ? mean.toFixed(1) : '—'}</b><span>Среднее</span></div>
              <div class="kpi"><b>${delta != null ? ((delta > 0 ? '+' : '') + delta.toFixed(1)) : '—'}</b><span>Δ</span></div>
              <div class="kpi"><b>${exLogs.length}/${ex.durationDays}</b><span>Логов</span></div>
            </div>
            ${ex.catalogExperiment && exLogs.some(l => l.measurementValue) ? `<div class="view-sub"><b>Записи метрики:</b> ${exLogs.filter(l=>l.measurementValue).slice(-5).reverse().map(l=>`${esc(l.date)} — ${esc(l.measurementValue)}`).join(' · ')}</div>` : ''}
            ${ex.status === 'active' ? `
              <div class="form-grid" style="align-items:end">
                <div class="form-row"><label>Дата</label><input type="date" id="logDate_${ex.id}" value="${today()}"></div>
                <div class="form-row"><label>Самооценка 1–10</label><input type="number" id="logScore_${ex.id}" min="1" max="10" value="5"></div>
                ${ex.catalogExperiment ? `<div class="form-row"><label>Значение метрики (${esc(ex.metric)})</label><input type="text" id="logMetric_${ex.id}" placeholder="число, категория или краткое наблюдение"></div>` : ''}
                <div class="form-row"><label>Практика?</label>
                  <select id="logDid_${ex.id}"><option value="yes">да</option><option value="no">нет</option></select></div>
                <div class="form-row"><label>Заметка</label><input id="logNote_${ex.id}" placeholder="кратко"></div>
              </div>
              <button class="btn btn-primary btn-sm" onclick="S.modules.lab.log('${ex.id}')">Записать день</button>
            ` : ''}
            <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
              ${ex.status === 'active' ? `<button class="btn btn-sm" onclick="S.modules.lab.setStatus('${ex.id}','paused')">Пауза</button>` : ''}
              ${ex.status === 'paused' ? `<button class="btn btn-sm" onclick="S.modules.lab.setStatus('${ex.id}','active')">Продолжить</button>` : ''}
              ${ex.status !== 'completed' ? `<button class="btn btn-sm" onclick="S.modules.lab.setStatus('${ex.id}','completed')">Завершить</button>` : ''}
              <button class="btn btn-sm btn-danger" onclick="S.modules.stella.askAboutExperiment('${ex.id}')">Stella</button>
              <button class="btn btn-sm btn-danger" onclick="S.modules.lab.remove('${ex.id}')">Удалить</button>
            </div>
          </div>`;
      }).join('') : '<div class="card empty"><div class="ico">⊕</div>Активных экспериментов нет — выбери предложение выше.</div>'}
    `;
    // stash suggestions for acceptSuggestion
    S.modules.lab._suggestions = suggestions;
  }

  function acceptSuggestion(i) {
    const s = (S.modules.lab._suggestions || [])[i];
    if (!s) return;
    const { uid, toast } = S.utils;
    S.store.updateData(data => {
      data.experiments.unshift({
        id: uid(),
        title: s.title,
        hypothesis: s.hypothesis,
        metric: s.metric,
        metricId: s.metricId || null,
        practice: s.practice,
        courseId: s.courseId || null,
        durationDays: s.durationDays || 14,
        baseline: null,
        status: 'active',
        createdAt: new Date().toISOString(),
        suggested: true
      });
      if (s.courseId) {
        data.myCourses = data.myCourses || [];
        if (!data.myCourses.includes(s.courseId)) data.myCourses.push(s.courseId);
      }
    });
    toast('Эксперимент запущен');
    S.router.navigate('lab');
  }

  function startCatalogExperiment(index) {
    const ex = (window.STELLAR_EXPERIMENT_CATALOG || [])[index];
    if (!ex) return;
    const { uid, toast } = S.utils;
    const existing = (S.store.data().experiments || []).find(x => x.catalogId === ex.id && x.status !== 'completed');
    if (existing) { toast('Этот протокол уже запущен'); return; }
    S.store.updateData(data => {
      data.experiments = data.experiments || [];
      data.experiments.unshift({
        id: uid(), catalogId: ex.id, title: ex.title, hypothesis: ex.hypothesis,
        design: ex.design, metric: ex.metric, analysis: ex.analysis,
        protocolSteps: ex.steps.slice(), limitations: ex.limitations.slice(),
        safety: ex.safety, durationDays: ex.durationDays, baseline: null,
        status: 'active', createdAt: new Date().toISOString(), catalogExperiment: true
      });
    });
    toast('Протокол добавлен в активные эксперименты');
    S.router.navigate('lab');
  }

  function log(id) {
    const { uid, toast } = S.utils;
    let score = Number(document.getElementById('logScore_' + id).value);
    const date = document.getElementById('logDate_' + id).value;
    const did = document.getElementById('logDid_' + id).value === 'yes';
    const note = document.getElementById('logNote_' + id).value.trim();
    const metricInput = document.getElementById('logMetric_' + id);
    const measurementValue = metricInput ? metricInput.value.trim() : null;
    // Auto-link: if experiment has metricId, try pull from same-day dream metrics
    const data0 = S.store.data();
    const ex0 = (data0.experiments || []).find(x => x.id === id);
    if (ex0 && ex0.metricId) {
      const dayDreams = (data0.dreams || []).filter(d => d.date === date);
      for (const d of dayDreams) {
        const m = d.metrics && d.metrics[ex0.metricId];
        if (m && !m.na && m.val != null) {
          score = Number(m.val);
          break;
        }
      }
    }
    S.store.updateData(data => {
      data.experimentLogs.push({
        id: uid(), experimentId: id, date, score, didPractice: did, note,
        measurementValue: measurementValue || null,
        autoFromDream: !!(ex0 && ex0.metricId),
        createdAt: new Date().toISOString()
      });
      const ex = data.experiments.find(x => x.id === id);
      if (ex && ex.baseline == null) ex.baseline = score;
    });
    toast(ex0 && ex0.metricId ? ('День записан (оценка ' + score + ', связь со шкалой)') : 'День записан');
    S.router.navigate('lab');
  }

  function setStatus(id, status) {
    S.store.updateData(data => {
      const ex = data.experiments.find(x => x.id === id);
      if (ex) ex.status = status;
    });
    S.router.navigate('lab');
  }

  function remove(id) {
    if (!confirm('Удалить эксперимент и логи?')) return;
    S.store.updateData(data => {
      data.experiments = data.experiments.filter(x => x.id !== id);
      data.experimentLogs = data.experimentLogs.filter(l => l.experimentId !== id);
    });
    S.router.navigate('lab');
  }

  return { render, acceptSuggestion, startCatalogExperiment, log, setStatus, remove, _suggestions: [] };
})();
