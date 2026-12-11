window.S = window.S || {};
S.modules = S.modules || {};
S.modules.entities = (() => {
  function render(el) {
    const { esc } = S.utils;
    const dreams = S.store.data().dreams || [];
    const ents = S.graph.engine.collectEntities(dreams);
    const mem = S.dreamscape?.memory;
    const characters = mem?.collectCharacters?.(dreams) || [];
    const locations = mem?.collectLocations?.(dreams) || [];

    // Build match proposals between top characters (pairwise soft suggestions)
    const proposals = [];
    if (mem && characters.length > 1) {
      for (let i = 0; i < Math.min(characters.length, 12); i++) {
        for (let j = i + 1; j < Math.min(characters.length, 12); j++) {
          const a = characters[i], b = characters[j];
          const score = mem.jaccard(a.name, b.name);
          if (score >= 0.28 && score < 0.999) {
            proposals.push({ type: 'character', a, b, score });
          }
        }
      }
      proposals.sort((x, y) => y.score - x.score);
    }

    const decisions = (S.store.data().memoryDecisions || []).slice(0, 8);

    const block = (title, arr, cls) => `
      <div class="card"><div class="card-h">${title} · ${arr.length}</div>
      ${arr.slice(0, 30).map(e => `
        <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:.88rem">
          <span>${esc(e.name)}</span><span class="tag ${cls}">${e.count ?? e.dreamIds?.length ?? 0}</span>
        </div>`).join('') || '<p class="view-sub">Пусто</p>'}</div>`;

    const proposalHtml = proposals.length ? `
      <div class="card" style="margin-top:12px;border:1px solid var(--accent,#8b7cf6)">
        <div class="card-h">Возможные совпадения персонажей · DREAMSPACE Memory</div>
        <p class="view-sub">Автоматического слияния нет. Подтвердите или отклоните вручную.</p>
        ${proposals.slice(0, 6).map((p, i) => `
          <div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:.88rem">
            <b>${esc(p.a.name)}</b> ↔ <b>${esc(p.b.name)}</b>
            <span class="tag tag-amber">${(p.score * 100).toFixed(0)}%</span>
            <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm btn-primary" data-mem-act="confirm" data-i="${i}">Подтвердить совпадение</button>
              <button class="btn btn-sm" data-mem-act="reject" data-i="${i}">Отклонить</button>
            </div>
          </div>`).join('')}
      </div>` : `
      <div class="card" style="margin-top:12px">
        <div class="card-h">Совпадения персонажей</div>
        <p class="view-sub">Пока нет достаточно похожих имён (порог Jaccard ≥ 0.28). Добавьте повторяющихся персонажей в разные сны.</p>
      </div>`;

    const decisionsHtml = decisions.length ? `
      <div class="card" style="margin-top:12px">
        <div class="card-h">Решения памяти · ${decisions.length}</div>
        ${decisions.map(d => `<div class="view-sub">${esc(d.at || '')} · ${esc(d.action)} · ${esc(d.from || '')} → ${esc(d.to || '')}</div>`).join('')}
      </div>` : '';

    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Сущности · Character / Location Memory</div>
        <div class="view-sub">Индекс из дневника. Совпадения предлагаются, но не склеиваются без вашего решения.</div>
      </div></div>
      <div class="grid-2">
        ${block('Персонажи', ents.characters, 'tag-cyan')}
        ${block('Локации', ents.locations, 'tag-mint')}
        ${block('Теги', ents.tags, 'tag-amber')}
        ${block('Эмоции', ents.emotions, 'tag-rose')}
      </div>
      ${proposalHtml}
      ${decisionsHtml}`;

    el.querySelectorAll('[data-mem-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        const p = proposals[i];
        if (!p) return;
        const action = btn.dataset.memAct;
        mem.recordDecision(S.store.updateData, {
          type: 'character',
          action,
          from: p.a.name,
          to: p.b.name,
          score: p.score
        });
        S.utils.toast(action === 'confirm' ? 'Совпадение подтверждено' : 'Совпадение отклонено');
        render(el);
      });
    });
  }
  return { render };
})();
