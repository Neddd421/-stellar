window.S = window.S || {};
S.modules = S.modules || {};
S.modules.search = (() => {
  function run(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return [];
    const data = S.store.data();
    const hits = [];
    (data.dreams || []).forEach(d => {
      const blob = [d.title, d.description, (d.tags||[]).join(' '), (d.characters||[]).join(' '), (d.locations||[]).join(' ')].join(' ').toLowerCase();
      if (blob.includes(q)) hits.push({ kind: 'dream', id: d.id, title: d.title || 'без названия', sub: d.date || '', go: () => S.modules.journal.edit(d.id) });
    });
    (data.experiments || []).forEach(e => {
      const blob = [e.title, e.hypothesis, e.metric, e.practice].join(' ').toLowerCase();
      if (blob.includes(q)) hits.push({ kind: 'experiment', id: e.id, title: e.title, sub: e.status, go: () => S.router.navigate('lab') });
    });
    (data.hypotheses || []).forEach(h => {
      if ((h.text || '').toLowerCase().includes(q)) hits.push({ kind: 'hypothesis', id: h.id, title: (h.text||'').slice(0,80), sub: 'гипотеза', go: () => S.router.navigate('hypotheses') });
    });
    try {
      const corpusHits=S.memory?.corpus?.search?.(q,{limit:30})||[];
      corpusHits.filter(r=>!['dream','experiment','hypothesis'].includes(r.sourceType)).forEach(r=>hits.push({kind:r.source||r.sourceType,id:r.id,title:r.title||'Запись MindCorpus',sub:(r.date||'')+' · '+(r.content||'').slice(0,100),go:()=>{S.router.navigate('mindcorpus');setTimeout(()=>{const input=document.querySelector('#view-mindcorpus #mcSearch');if(input){input.value=q;input.dispatchEvent(new Event('input'));document.querySelector('#view-mindcorpus [data-tab="records"]')?.click();}},60);}}));
    } catch (_) {}
    try {
      const ents = S.graph.engine.collectEntities(data.dreams || []);
      ents.characters.forEach(c => {
        if (c.name.toLowerCase().includes(q)) hits.push({ kind: 'character', id: c.name, title: c.name, sub: 'персонаж · ' + c.count, go: () => S.modules.entityProfile.open('character', c.name) });
      });
      ents.locations.forEach(c => {
        if (c.name.toLowerCase().includes(q)) hits.push({ kind: 'location', id: c.name, title: c.name, sub: 'локация · ' + c.count, go: () => S.modules.entityProfile.open('location', c.name) });
      });
      ents.tags.forEach(c => {
        if (c.name.toLowerCase().includes(q)) hits.push({ kind: 'tag', id: c.name, title: c.name, sub: 'тег · ' + c.count, go: () => S.modules.entityProfile.open('tag', c.name) });
      });
    } catch (_) {}
    return hits.slice(0, 40);
  }

  function render(el) {
    const q = (document.getElementById('gSearch') || {}).value || (S.store.get().searchQ || '');
    const { esc } = S.utils;
    const hits = run(q);
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Поиск</div>
        <div class="view-sub">Единый поиск по MindCorpus, снам, знаниям, исследованиям, экспериментам и сущностям.</div>
      </div></div>
      <div class="card">
        <input id="gSearch" value="${esc(q)}" placeholder="Анна, мост, тревога…" onkeydown="if(event.key==='Enter')S.modules.search.submit()">
        <button class="btn btn-primary" style="margin-top:8px" onclick="S.modules.search.submit()">Искать</button>
        <div style="margin-top:14px">
          ${hits.map((h,i) => `
            <div class="list-item" onclick="S.modules.search.openHit(${i})">
              <span class="tag">${esc(h.kind)}</span>
              <h3 style="display:inline;margin-left:6px">${esc(h.title)}</h3>
              <p class="view-sub">${esc(h.sub)}</p>
            </div>`).join('') || (q ? '<p class="view-sub">Ничего не найдено</p>' : '<p class="view-sub">Введи запрос</p>')}
        </div>
      </div>`;
    S.modules.search._hits = hits;
  }
  function submit() {
    const q = document.getElementById('gSearch')?.value || '';
    S.store.set({ searchQ: q });
    S.router.navigate('search');
  }
  function openHit(i) {
    const h = (S.modules.search._hits || [])[i];
    if (h && h.go) h.go();
  }
  function fromHeader() {
    const q = document.getElementById('hdrSearch')?.value || '';
    S.store.set({ searchQ: q });
    S.router.navigate('search');
  }
  return { render, run, submit, openHit, fromHeader, _hits: [] };
})();
