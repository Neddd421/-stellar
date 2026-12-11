window.S = window.S || {};
S.modules = S.modules || {};
S.modules.hypotheses = (() => {
  function autoChecks() {
    const dreams = S.store.data().dreams || [];
    const results = [];
    // Character + emotion co-occurrence
    const pair = {};
    dreams.forEach(d => {
      (d.characters||[]).forEach(c => (d.emotions||[]).forEach(e => {
        const k = c.toLowerCase()+'|'+e.toLowerCase();
        pair[k] = pair[k]||{c,e,n:0}; pair[k].n++;
      }));
    });
    Object.values(pair).filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,8).forEach(x => {
      results.push({ type:'cooccur', text:`«${x.c}» встречается с эмоцией «${x.e}» в ${x.n} снах`, support:x.n });
    });
    // Tag pairs
    const tags = {};
    dreams.forEach(d => {
      const t=(d.tags||[]).map(x=>x.toLowerCase());
      for(let i=0;i<t.length;i++) for(let j=i+1;j<t.length;j++){
        const k=[t[i],t[j]].sort().join('|'); tags[k]=(tags[k]||0)+1;
      }
    });
    Object.entries(tags).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,6).forEach(([k,n]) => {
      const [a,b]=k.split('|');
      results.push({ type:'tags', text:`Теги «${a}» и «${b}» вместе в ${n} снах`, support:n });
    });
    return results;
  }

  function render(el) {
    const { esc } = S.utils;
    const list = S.store.data().hypotheses || [];
    const checks = autoChecks();
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Гипотезы</div>
        <div class="view-sub">Свои формулировки + автопроверка простых закономерностей по архиву (подсчёт, не причинность).</div>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <form onsubmit="return S.modules.hypotheses.save(event)">
          <div class="form-row"><label>Гипотеза</label><textarea id="hypText" rows="2" placeholder="Если появляется Анна, чаще есть тревога…"></textarea></div>
          <button class="btn btn-primary" type="submit">Сохранить</button>
        </form>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Автопроверка архива</div>
        ${checks.length?checks.map(c=>`<div class="list-item" style="cursor:default"><p>${esc(c.text)}</p><span class="tag">support ${c.support}</span></div>`).join(''):'<p class="view-sub">Недостаточно повторов</p>'}
      </div>
      <div class="card">
        <div class="card-h">Мои гипотезы · ${list.length}</div>
        ${list.map(h=>`<div class="list-item" style="cursor:default"><p>${esc(h.text)}</p>
          <button class="btn btn-sm btn-danger" onclick="S.modules.hypotheses.remove('${h.id}')">Удалить</button></div>`).join('')||'<p class="view-sub">Пусто</p>'}
      </div>`;
  }
  function save(e) {
    e.preventDefault();
    const t = document.getElementById('hypText').value.trim();
    if (!t) return false;
    S.store.updateData(data => {
      data.hypotheses.unshift({ id: S.utils.uid(), text: t, createdAt: new Date().toISOString() });
    });
    S.router.navigate('hypotheses');
    return false;
  }
  function remove(id) {
    S.store.updateData(data => { data.hypotheses = data.hypotheses.filter(h => h.id !== id); });
    S.router.navigate('hypotheses');
  }
  return { render, save, remove };
})();
