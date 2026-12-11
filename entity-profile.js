/** Entity dossier pages */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.entityProfile = (() => {
  let current = { type: 'character', name: '' };

  function build(type, name) {
    const key = name.toLowerCase();
    const dreams = (S.store.data().dreams || []).filter(S.utils.inPeriod).filter(d => {
      const arr = type === 'character' ? d.characters : type === 'location' ? d.locations : type === 'tag' ? d.tags : d.emotions;
      return (arr || []).some(x => String(x).toLowerCase() === key);
    }).sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const emo = {}, loc = {}, chr = {}, tags = {};
    dreams.forEach(d => {
      (d.emotions || []).forEach(e => emo[e] = (emo[e] || 0) + 1);
      (d.locations || []).forEach(e => loc[e] = (loc[e] || 0) + 1);
      (d.characters || []).forEach(e => chr[e] = (chr[e] || 0) + 1);
      (d.tags || []).forEach(e => tags[e] = (tags[e] || 0) + 1);
    });
    const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const months = {};
    dreams.forEach(d => {
      if (!d.date) return;
      const m = d.date.slice(0, 7);
      months[m] = (months[m] || 0) + 1;
    });

    return { dreams, emo: top(emo), loc: top(loc), chr: top(chr), tags: top(tags), months };
  }

  function render(el, params) {
    if (params && params.type && params.name) current = { type: params.type, name: params.name };
    const { esc } = S.utils;
    const data = S.store.data();
    // picker if no current
    if (!current.name) {
      const ents = S.graph.engine.collectEntities(S.utils.filterByPeriod(data.dreams || []));
      el.innerHTML = `
        <div class="view-head"><div>
          <div class="view-title">Досье сущности</div>
          <div class="view-sub">Выбери персонажа, локацию или тег.</div>
        </div></div>
        ${S.modules.period.barHtml('entity')}
        <div class="grid-2">
          <div class="card"><div class="card-h">Персонажи</div>
            ${ents.characters.slice(0,20).map(c=>`<button class="btn btn-sm" style="margin:3px" onclick="S.modules.entityProfile.open('character','${esc(c.name).replace(/'/g,"\\'")}')">${esc(c.name)} · ${c.count}</button>`).join('')||'<p class="view-sub">—</p>'}
          </div>
          <div class="card"><div class="card-h">Локации</div>
            ${ents.locations.slice(0,20).map(c=>`<button class="btn btn-sm" style="margin:3px" onclick="S.modules.entityProfile.open('location','${esc(c.name).replace(/'/g,"\\'")}')">${esc(c.name)} · ${c.count}</button>`).join('')||'<p class="view-sub">—</p>'}
          </div>
        </div>`;
      return;
    }
    const info = build(current.type, current.name);
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">${esc(current.name)}</div>
        <div class="view-sub">Тип: ${esc(current.type)} · появлений в периоде: ${info.dreams.length}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm" onclick="S.modules.entityProfile.open('','')">← К списку</button>
        <button class="btn btn-sm btn-primary" onclick="S.modules.stella.askAboutEntity('${current.type}','${esc(current.name).replace(/'/g,"\\'")}')">Stella об этом</button>
      </div></div>
      ${S.modules.period.barHtml('entity')}
      <div class="grid-3">
        <div class="card"><div class="card-h">Эмоции рядом</div>${info.emo.map(([n,c])=>`<div>${esc(n)} · ${c}</div>`).join('')||'—'}</div>
        <div class="card"><div class="card-h">Локации</div>${info.loc.map(([n,c])=>`<div>${esc(n)} · ${c}</div>`).join('')||'—'}</div>
        <div class="card"><div class="card-h">По месяцам</div>${Object.entries(info.months).map(([m,c])=>`<div>${m}: ${c}</div>`).join('')||'—'}</div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="card-h">Появления</div>
        ${info.dreams.map(d=>`<div class="list-item" onclick="S.modules.journal.edit('${d.id}')">
          <h3>${esc(d.date||'')} · ${esc(d.title||'')}</h3>
          <p>${esc((d.description||'').slice(0,160))}</p>
        </div>`).join('')||'<p class="view-sub">Нет</p>'}
      </div>`;
  }

  function open(type, name) {
    current = name ? { type, name } : { type: 'character', name: '' };
    S.router.navigate('entity');
  }
  return { render, open, build };
})();
