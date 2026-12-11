/** Architecture observability: persistence, engine registry, event history and integrity. */
window.S=window.S||{};S.modules=S.modules||{};
S.modules.architecture=(()=>{
 async function render(el){
  const esc=S.utils.esc,db=await S.infrastructure.idb.status(),events=S.core.events.history().slice(-12).reverse();
  const engines=S.analytics.versions.list();
  const data=S.store.data()||{},dreams=(data.dreams||[]).length,researchCounts=['evidenceClaims','experiments','experimentLogs','multimodalEntries','lifeEvents','knowledgeEntries','savedResearchQueries'].reduce((o,k)=>(o[k]=(data[k]||[]).length,o),{});
  el.innerHTML=`<div class="view-head"><div><div class="view-title">Архитектура STELLAR 3.0</div><div class="view-sub">Состояние инфраструктуры, исследовательских модулей, версий аналитики и событийной шины.</div></div></div>
  <div class="grid-2">
   <div class="card"><div class="card-h">IndexedDB</div><h2>${db.available?'Доступна':'Недоступна'}</h2><p class="view-sub">${esc(db.available?'БД '+db.name+' · версия '+db.version:db.error||'Используется localStorage fallback')}</p></div>
   <div class="card"><div class="card-h">Архив</div><h2>${dreams}</h2><p class="view-sub">Записей снов · схема ${esc(data.schemaVersion||'—')}</p></div>
   <div class="card"><div class="card-h">Аналитические движки</div><h2>${engines.length}</h2><p class="view-sub">Версионированный реестр</p></div>
   <div class="card"><div class="card-h">События в памяти</div><h2>${S.core.events.history().length}</h2><p class="view-sub">Последние 300 событий</p></div>
  </div>
  <div class="card"><div class="card-h">STELLAR Research 3.0</div><div class="grid-3">${Object.entries(researchCounts).map(([k,v])=>`<div class="kpi"><strong>${v}</strong><span>${esc(k)}</span></div>`).join('')}</div></div>
  <div class="card"><div class="card-h">Реестр движков</div>${engines.map(x=>`<div class="list-item"><b>${esc(x.name)} @ ${esc(x.version)}</b><p>${esc(x.meta?.description||'')}</p></div>`).join('')||'<p class="view-sub">Движки ещё не зарегистрированы</p>'}</div>
  <div class="card"><div class="card-h">Последние события</div>${events.map(e=>`<div class="list-item"><b>${esc(e.type)}</b><p>${esc(e.at)} · ${esc(JSON.stringify(e.detail||{}).slice(0,240))}</p></div>`).join('')||'<p class="view-sub">Событий пока нет</p>'}</div>
  <div class="card"><div class="card-h">Действия</div><button class="btn" onclick="S.modules.architecture.verify()">Проверить целостность архива</button> <button class="btn" onclick="S.modules.architecture.persist()">Синхронизировать IndexedDB</button><div id="archResult" class="view-sub" style="margin-top:10px"></div></div>`;
 }
 async function verify(){const r=S.security.validateArchive(S.store.data());const hash=await S.security.digest(S.store.data());const el=document.getElementById('archResult');if(el)el.textContent=(r.valid?'Структура корректна':'Ошибки: '+r.errors.join('; '))+' · SHA-256: '+(hash||'недоступен');}
 async function persist(){const el=document.getElementById('archResult');try{if(S.vault?.enabled())await S.vault.persist(S.store.data());else await S.infrastructure.idb.persist(S.store.data());if(el)el.textContent=S.vault?.enabled()?'Зашифрованный снимок Private Vault синхронизирован.':'Снимок и коллекции IndexedDB синхронизированы.'}catch(e){if(el)el.textContent='Ошибка: '+e.message}}
 return {render,verify,persist};
})();
