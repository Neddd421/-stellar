/** Archive integrity + tag dedupe + richer export note */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.integrity = (() => {
  function scan() {
    const data = S.store.data();
    const issues = [];
    const dreams = data.dreams || [];
    const ids = new Set();
    dreams.forEach(d => {
      if (!d.id) issues.push({ level: 'error', text: 'Сон без id: ' + (d.title || '?') });
      else if (ids.has(d.id)) issues.push({ level: 'error', text: 'Дубликат id: ' + d.id });
      else ids.add(d.id);
      if (!d.date) issues.push({ level: 'warn', text: 'Нет даты: ' + (d.title || d.id) });
      (d.tags || []).forEach(t => {
        if (String(t) !== String(t).trim() || String(t).toLowerCase() !== S.utils.normalizeTag(t) && String(t).trim().toLowerCase() !== S.utils.normalizeTag(t)) {
          /* soft */
        }
        if (String(t) !== String(t).trim()) {
          issues.push({ level: 'info', text: 'Тег с пробелами в «' + (d.title || d.id) + '»: «' + t + '»' });
        }
      });
    });
    const exIds = new Set((data.experiments || []).map(e => e.id));
    (data.experimentLogs || []).forEach(l => {
      if (!exIds.has(l.experimentId)) issues.push({ level: 'warn', text: 'Лог без эксперимента: ' + l.id });
    });
    if ((data.media || []).length) {
      issues.push({ level: 'info', text: 'Медиа-метаданных: ' + data.media.length + '. Blob в IndexedDB, в JSON-экспорт не входят.' });
    }
    if (!issues.length) issues.push({ level: 'ok', text: 'Критических проблем не найдено.' });
    return issues;
  }

  function dedupeAllTags() {
    let n = 0;
    S.store.updateData(data => {
      (data.dreams || []).forEach(d => {
        const before = (d.tags || []).length + (d.characters || []).length;
        d.tags = S.utils.dedupeTags(d.tags || []);
        d.characters = S.utils.dedupeTags(d.characters || []);
        d.locations = S.utils.dedupeTags(d.locations || []);
        d.emotions = S.utils.dedupeTags(d.emotions || []);
        const after = d.tags.length + d.characters.length;
        n += Math.max(0, before - after);
      });
    });
    S.db.logChange(S.store.data(), 'Дедуп тегов/сущностей (~' + n + ')', 'maintenance');
    // persist already via updateData inside dedupe
    return n;
  }

  function exportFull() {
    if(S.vault?.enabled()){S.utils.toast('Обычный JSON-экспорт отключён в режиме Private Vault. Откройте NEXUS → Защищённый архив.');S.router?.navigate?.('nexus');S.nexus?.tab?.('vault');return;}
    const data = S.store.data();
    const safeData = S.security?.sanitizeForExport(data) || data;
    const payload = {
      ...safeData,
      _exportMeta: {
        product: 'STELLAR DREAMSPACE AI',
        dreamspaceVersion: '4.6.1-dreamspace',
        app: 'STELLAR',
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        note: 'media[] — только метаданные. Бинарники в IndexedDB stellar_v1_media.',
        counts: {
          dreams: (data.dreams || []).length,
          sleepLogs: (data.sleepLogs || []).length,
          experiments: (data.experiments || []).length,
          mediaMeta: (data.media || []).length
        }
      }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dreamspace-full-' + S.utils.today() + '.json';
    a.click();
    S.store.updateData(d => {
      d.backupMeta = d.backupMeta || {};
      d.backupMeta.lastExportAt = new Date().toISOString();
      S.db.logChange(d, 'Экспорт полного JSON', 'export');
    });
  }

  function render(el) {
    const { esc } = S.utils;
    const issues = scan();
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Целостность данных</div>
        <div class="view-sub">Проверка архива, дедуп тегов, расширенный экспорт.</div>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <button class="btn btn-primary" onclick="S.modules.integrity.refresh()">Пересканировать</button>
        <button class="btn" onclick="S.modules.integrity.runDedupe()">Дедуп тегов/сущностей</button>
        <button class="btn" onclick="S.modules.integrity.exportFull()">Экспорт JSON + meta</button>
      </div>
      <div class="card">
        ${issues.map(i => {
          const c = i.level === 'error' ? 'var(--danger)' : i.level === 'warn' ? '#fbbf24' : 'var(--muted)';
          return `<div class="list-item" style="cursor:default;border-left:3px solid ${c}"><p>${esc(i.text)}</p></div>`;
        }).join('')}
      </div>`;
  }
  function refresh() { S.router.navigate('integrity'); }
  function runDedupe() {
    const n = dedupeAllTags();
    S.utils.toast(n ? ('Убрано дублей: ~' + n) : 'Дублей почти не было');
    S.router.navigate('integrity');
  }
  return { render, scan, dedupeAllTags, exportFull, refresh, runDedupe };
})();
