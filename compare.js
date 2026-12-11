window.S = window.S || {};
S.modules = S.modules || {};
S.modules.compare = (() => {
  function render(el) {
    const { esc } = S.utils;
    const dreams = [...(S.store.data().dreams||[])].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const aId = (document.getElementById('cmpA')||{}).value || (dreams[0]&&dreams[0].id);
    const bId = (document.getElementById('cmpB')||{}).value || (dreams[1]&&dreams[1].id) || aId;
    const A = dreams.find(d=>d.id===aId), B = dreams.find(d=>d.id===bId);
    const opts = dreams.map(d=>`<option value="${d.id}">${esc((d.date||'')+' · '+(d.title||'').slice(0,40))}</option>`).join('');
    let body = '<p class="view-sub">Выбери две записи</p>';
    if (A && B) {
      const set = (arr) => new Set((arr||[]).map(x=>x.toLowerCase()));
      const inter = (a,b) => [...set(a)].filter(x=>set(b).has(x));
      const sharedTags = inter(A.tags,B.tags), sharedChars = inter(A.characters,B.characters), sharedLocs = inter(A.locations,B.locations);
      const score = S.utils.cosine(
        S.utils.vectorize([A.title,A.description,(A.tags||[]).join(' ')].join(' ')),
        S.utils.vectorize([B.title,B.description,(B.tags||[]).join(' ')].join(' '))
      );
      body = `
        <div class="grid-2">
          <div class="card"><div class="card-h">${esc(A.title||'')}</div><p class="view-sub">${esc(A.date||'')}</p><p>${esc((A.description||'').slice(0,400))}</p>
            <div>${(A.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div></div>
          <div class="card"><div class="card-h">${esc(B.title||'')}</div><p class="view-sub">${esc(B.date||'')}</p><p>${esc((B.description||'').slice(0,400))}</p>
            <div>${(B.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div></div>
        </div>
        <div class="card" style="margin-top:12px">
          <div class="card-h">Общее</div>
          <p>Текстовое сходство: <b>${(score*100).toFixed(0)}%</b></p>
          <p>Общие теги: ${sharedTags.length?sharedTags.map(t=>`<span class="tag tag-amber">${esc(t)}</span>`).join(''):'—'}</p>
          <p>Общие персонажи: ${sharedChars.length?sharedChars.map(t=>`<span class="tag tag-cyan">${esc(t)}</span>`).join(''):'—'}</p>
          <p>Общие локации: ${sharedLocs.length?sharedLocs.map(t=>`<span class="tag tag-mint">${esc(t)}</span>`).join(''):'—'}</p>
        </div>`;
    }
    el.innerHTML = `
      <div class="view-head"><div><div class="view-title">Сравнение снов</div>
      <div class="view-sub">Текст, сущности и cosine-сходство рядом.</div></div></div>
      <div class="card" style="margin-bottom:12px">
        <div class="form-grid">
          <div class="form-row"><label>Сон A</label><select id="cmpA" onchange="S.router.navigate('compare')">${opts}</select></div>
          <div class="form-row"><label>Сон B</label><select id="cmpB" onchange="S.router.navigate('compare')">${opts}</select></div>
        </div>
      </div>${body}`;
    if (document.getElementById('cmpA') && aId) document.getElementById('cmpA').value = aId;
    if (document.getElementById('cmpB') && bId) document.getElementById('cmpB').value = bId;
  }
  return { render };
})();
