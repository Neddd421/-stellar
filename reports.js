window.S = window.S || {};
S.modules = S.modules || {};
S.modules.reports = (() => {
  function buildMarkdown() {
    const data = S.store.data();
    const dreams = data.dreams || [];
    const ents = S.graph.engine.collectEntities(dreams);
    const exps = data.experiments || [];
    const lines = [];
    lines.push('# STELLAR отчёт');
    lines.push('');
    lines.push('Дата: ' + new Date().toISOString());
    lines.push('');
    lines.push('## Сводка');
    lines.push(`- Снов: ${dreams.length}`);
    lines.push(`- Записей сна: ${(data.sleepLogs||[]).length}`);
    lines.push(`- Экспериментов: ${exps.length}`);
    lines.push(`- Персонажей: ${ents.characters.length}`);
    lines.push(`- Локаций: ${ents.locations.length}`);
    lines.push('');
    lines.push('## Топ тегов');
    ents.tags.slice(0,15).forEach(t => lines.push(`- ${t.name}: ${t.count}`));
    lines.push('');
    lines.push('## Топ персонажей');
    ents.characters.slice(0,15).forEach(t => lines.push(`- ${t.name}: ${t.count}`));
    lines.push('');
    lines.push('## Эксперименты');
    exps.forEach(e => {
      lines.push(`### ${e.title}`);
      lines.push(`- статус: ${e.status}`);
      lines.push(`- гипотеза: ${e.hypothesis||'—'}`);
      lines.push(`- baseline: ${e.baseline??'—'}`);
      lines.push('');
    });
    lines.push('## Последние сны');
    [...dreams].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,20).forEach(d => {
      lines.push(`### ${d.date||''} — ${d.title||'без названия'}`);
      lines.push((d.description||'').slice(0,500));
      lines.push('');
    });
    lines.push('---');
    lines.push('_Описательный отчёт STELLAR. Не является медицинским заключением._');
    return lines.join('\n');
  }
  function render(el) {
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Отчёты</div>
        <div class="view-sub">Сводка архива в Markdown для сохранения или печати.</div>
      </div></div>
      <div class="card">
        <button class="btn btn-primary" onclick="S.modules.reports.download()">Скачать Markdown</button>
        <button class="btn" onclick="S.modules.reports.preview()">Обновить превью</button>
        <pre id="repPrev" class="mono" style="margin-top:14px;white-space:pre-wrap;max-height:480px;overflow:auto;font-size:.78rem;color:var(--muted)"></pre>
      </div>`;
    preview();
  }
  function preview() {
    const el = document.getElementById('repPrev');
    if (el) el.textContent = buildMarkdown();
  }
  function download() {
    const md = buildMarkdown();
    const blob = new Blob([md], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'stellar-report-' + S.utils.today() + '.md';
    a.click();
    S.store.updateData(data => {
      data.backupMeta = data.backupMeta || {};
      data.backupMeta.lastExportAt = new Date().toISOString();
    });
    S.utils.toast('Отчёт скачан');
  }
  return { render, preview, download };
})();
