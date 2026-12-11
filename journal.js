window.S = window.S || {};
S.modules = S.modules || {};
S.modules.journal = (() => {
  let editingId = null;
  let query = '';
  let metricMode = 'quick';
  let journalStep = 1;
  const DRAFT_KEY = 'stellar_journal_draft_v1';
  function readDraft(){ if(S.vault?.enabled())return null;try{return JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');}catch(_){return null;} }
  function clearDraft(){ try{localStorage.removeItem(DRAFT_KEY);}catch(_){} S.utils.toast('Черновик удалён'); S.router.navigate('journal'); }

  function scoreResult(dream) { return S.analytics.score.dream(dream || {}); }
  function scoreDream(dream) { return scoreResult(dream).score; }
  function scoreLabel(score) { return S.analytics.score.label(score); }

  function scoreBadge(dream) {
    const result = scoreResult(dream); const score = result.score;
    return score == null ? '<span class="score-pill score-na">— / 100</span>' :
      `<span class="score-pill"><b>${score}</b> / 100</span>`;
  }

  function metricsHtml(formState) {
    const metrics = (S.data && S.data.METRICS) || [];
    if (!metrics.length) return '<p class="view-sub">Каталог шкал не загружен</p>';
    const vals = (formState && formState.metrics) || {};
    const groups = {};
    metrics.forEach(m => {
      const g = m.group || 'other';
      (groups[g] = groups[g] || []).push(m);
    });
    const titles = { base: 'Базовые (1–16)', extra: 'Дополнительные STELLAR', pro: 'Профессиональные', advanced: 'Расширенные', research: 'Исследовательские', other: 'Прочие' };
    let html = '';
    Object.keys(groups).forEach(g => {
      html += `<details class="card metric-group metric-group-${g}" style="margin-top:10px;padding:12px"><summary style="cursor:pointer;color:#e9d5ff;font-weight:650">${titles[g] || g} · ${groups[g].length}</summary><div style="margin-top:10px">`;
      groups[g].forEach(m => {
        const cur = vals[m.id];
        const v = cur && cur.na ? '' : (cur && cur.val != null ? cur.val : '');
        const na = cur && cur.na ? 'checked' : '';
        html += `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border)">
          <label>${S.utils.esc(m.name)}</label>
          <p class="view-sub" style="margin:2px 0 6px">${S.utils.esc(m.desc || '')}</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <input type="range" min="1" max="10" step="1" id="met_${m.id}" value="${v || 5}" data-initial="${cur && cur.val != null && !cur.na ? '1' : '0'}" data-touched="0" style="flex:1;min-width:120px" ${na ? 'disabled' : ''}>
            <span id="metv_${m.id}" style="width:2rem;text-align:center">${v || '—'}</span>
            <label style="display:flex;gap:4px;align-items:center;font-size:.75rem;color:var(--muted)"><input type="checkbox" id="metna_${m.id}" ${na} onchange="S.modules.journal.toggleNA('${m.id}')"> н/д</label>
          </div>
        </div>`;
      });
      html += '</div></details>';
    });
    return html;
  }

  function bindMetricSliders() {
    const metrics = (S.data && S.data.METRICS) || [];
    metrics.forEach(m => {
      const el = document.getElementById('met_' + m.id);
      const lab = document.getElementById('metv_' + m.id);
      if (el && lab) {
        el.addEventListener('input', () => { el.dataset.touched='1'; lab.textContent = el.value; updateLiveScore(); saveDraft(); });
        if (!document.getElementById('metna_' + m.id)?.checked) lab.textContent = (el.dataset.initial==='1'||el.dataset.touched==='1') ? el.value : '—';
      }
    });
  }

  function toggleNA(id) {
    const na = document.getElementById('metna_' + id);
    const el = document.getElementById('met_' + id);
    const lab = document.getElementById('metv_' + id);
    if (!na || !el) return;
    el.disabled = na.checked;
    if (lab) lab.textContent = na.checked ? '—' : el.value;
    updateLiveScore();
    saveDraft();
  }

  function updateLiveScore() {
    const box = document.getElementById('liveDreamScore');
    if (!box) return;
    const metrics = {};
    ((S.data && S.data.METRICS) || []).forEach(m => { const na=document.getElementById('metna_'+m.id)?.checked; const input=document.getElementById('met_'+m.id); const rated=input&&(input.dataset.initial==='1'||input.dataset.touched==='1'); metrics[m.id]=na?{na:true,val:null}:{na:false,val:rated?Number(input.value):null,unrated:!rated}; });
    const result = scoreResult({metrics});
    box.innerHTML = `${result.score==null?'—':result.score}<small>/100</small>`;
    const coverage=document.getElementById('liveDreamCoverage');
    if(coverage) coverage.textContent=`${result.availableAxes}/7 направлений · ${result.filled}/${result.possible} шкал`;
    const breakdown=document.getElementById('liveDreamBreakdown');
    if(breakdown) breakdown.innerHTML=result.axes.map(a=>`<div class="mini-axis"><span>${S.utils.esc(a.short)}</span><b>${a.score==null?'—':a.score}</b></div>`).join('');
  }

  function collectMetrics() {
    const metrics = (S.data && S.data.METRICS) || [];
    const out = {};
    metrics.forEach(m => {
      const na = document.getElementById('metna_' + m.id)?.checked;
      const el = document.getElementById('met_' + m.id);
      const rated=el&&(el.dataset.initial==='1'||el.dataset.touched==='1');
      out[m.id] = na ? { val: null, na: true } : rated ? { val: Number(el.value), na: false } : { val: null, na: false, unrated: true };
    });
    return out;
  }

  function render(el, params) {
    if (params && params.edit) editingId = params.edit;
    const { esc, today } = S.utils;
    const dreams = [...(S.store.data().dreams || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const filtered = query
      ? dreams.filter(d => [d.title, d.description, (d.tags || []).join(' '), (d.characters || []).join(' ')].join(' ').toLowerCase().includes(query.toLowerCase()))
      : dreams;
    const editing = editingId ? dreams.find(d => d.id === editingId) : null;
    const draft = !editing ? readDraft() : null;
    const formState = editing || draft;
    const mcount = (S.data && S.data.METRICS || []).length;

    el.innerHTML = `
      <div class="view-head">
        <div>
          <div class="view-title">Дневник сновидений</div>
          <div class="view-sub">Сначала зафиксируй воспоминание, затем при желании оцени шкалы. Неоценённые поля и «н/д» не участвуют в расчёте индекса.</div>
        </div>
        <button class="btn btn-primary" onclick="S.modules.journal.newDream()">+ Новая</button>
      </div>
      <div class="card" style="margin-bottom:14px">
        <form onsubmit="return S.modules.journal.save(event)">
          <div class="card-h">${editing ? 'Редактирование записи' : draft ? 'Продолжить черновик' : 'Новая запись'}</div><p id="draftStatus" class="view-sub">${draft?'Черновик автоматически сохранён на этом устройстве.':'Черновик будет автоматически сохраняться по мере заполнения.'}</p>
          <div class="journal-stepper"><button type="button" data-jstep="1" onclick="S.modules.journal.setStep(1)"><i>01</i><span>Воспоминание</span></button><button type="button" data-jstep="2" onclick="S.modules.journal.setStep(2)"><i>02</i><span>Детали</span></button><button type="button" data-jstep="3" onclick="S.modules.journal.setStep(3)"><i>03</i><span>Оценка</span></button></div>
          <section class="journal-step" id="journalStep1"><div class="form-row"><label>Название</label><input id="jTitle" value="${esc(formState?.title||'')}" maxlength="200"></div>
          <div class="form-row"><label>Описание</label><textarea id="jDesc" rows="5">${esc(formState?.description||'')}</textarea></div>
          <div class="form-row"><label>Дата</label><input type="date" id="jDate" value="${esc(formState?.date || today())}"></div>
          <div class="journal-step-actions"><span>Шаг 1 из 3 · зафиксируй то, что помнишь</span><button class="btn btn-primary" type="button" onclick="S.modules.journal.setStep(2)">Далее: детали →</button></div></section>
          <section class="journal-step" id="journalStep2"><div class="form-row"><label>Теги</label><input id="jTags" value="${esc((formState?.tags||[]).join(', '))}"></div>
          <div class="form-grid">
            <div class="form-row"><label>Персонажи</label><input id="jChars" value="${esc((formState?.characters||[]).join(', '))}"></div>
            <div class="form-row"><label>Локации</label><input id="jLocs" value="${esc((formState?.locations||[]).join(', '))}"></div>
          </div>
          <div class="form-grid">
            <div class="form-row"><label>Эмоции</label><input id="jEmo" value="${esc((formState?.emotions||[]).join(', '))}"></div>
            <div class="form-row"><label>Объекты</label><input id="jObj" value="${esc((formState?.objects||[]).join(', '))}"></div>
          </div>
          <div class="dream-detail-editor" id="dreamDetailEditors"></div>
          <div class="card-h" style="margin-top:14px">Последовательность сцен и действий</div>
          <div id="sceneEditor"></div>
          <button class="btn btn-sm" type="button" onclick="S.modules.journal.addScene()">+ Добавить сцену</button>
          <p class="view-sub">Опиши не только место, но и что происходило: кто где находился, что делал, как менялась сцена и куда перемещались персонажи. Эти сведения используются при построении 3D-реконструкции.</p>
          <div class="journal-step-actions"><button class="btn" type="button" onclick="S.modules.journal.setStep(1)">← Назад</button><span>Шаг 2 из 3 · добавь связи и сущности</span><button class="btn btn-primary" type="button" onclick="S.modules.journal.setStep(3)">Далее: оценка →</button></div></section>
          <section class="journal-step" id="journalStep3"><div class="score-explainer">
            <div><strong>Многомерный индекс STELLAR</strong><p>0–100 · равновесное среднее доступных направлений: визуал, сенсорика, осознанность, контроль, память, эмоции и погружение. Для общего индекса нужны минимум 3 направления; пустые и «н/д» шкалы исключаются.</p><div id="liveDreamCoverage" class="score-coverage">${formState?`${scoreResult(formState).availableAxes}/7 направлений · ${scoreResult(formState).filled}/${scoreResult(formState).possible} шкал`:'0/7 направлений · 0 шкал'}</div><div id="liveDreamBreakdown" class="score-breakdown">${(formState?scoreResult(formState).axes: S.analytics.score.AXES.map(a=>({...a,score:null}))).map(a=>`<div class="mini-axis"><span>${esc(a.short)}</span><b>${a.score==null?'—':a.score}</b></div>`).join('')}</div></div>
            <div id="liveDreamScore" class="score-live">${formState ? (scoreDream(formState) ?? '—') : '—'}<small>/100</small></div>
          </div>
          <div class="metric-mode-row"><div><b>Глубина заполнения</b><p class="view-sub">Быстрый режим показывает основные шкалы. Полный режим открывает все 101 метрику.</p></div><div><button class="btn btn-sm ${metricMode==='quick'?'btn-primary':''}" type="button" onclick="S.modules.journal.setMetricMode('quick')">Быстрый</button> <button class="btn btn-sm ${metricMode==='full'?'btn-primary':''}" type="button" onclick="S.modules.journal.setMetricMode('full')">Полный</button></div></div>
          <div class="card-h" style="margin-top:12px">Шкалы оценки · ${mcount}</div>
          ${metricsHtml(formState)}
          <div class="journal-step-actions"><button class="btn" type="button" onclick="S.modules.journal.setStep(2)">← Назад</button><span>Шаг 3 из 3 · шкалы необязательны</span></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
            <button class="btn btn-primary" type="submit">Сохранить запись</button>
            ${!editing && draft ? '<button class="btn btn-sm" type="button" onclick="S.modules.journal.clearDraft()">Удалить черновик</button>' : ''}
            ${editing ? `<button class="btn" type="button" onclick="S.modules.journal.newDream()">Отмена</button>
            <button class="btn btn-danger" type="button" onclick="S.modules.journal.remove('${editing.id}')">Удалить</button>` : ''}
          </div></section>
        </form>
      </div>
      <input placeholder="Поиск…" value="${esc(query)}" oninput="S.modules.journal.search(this.value)" style="margin-bottom:10px">
      <div class="card">
        <div class="card-h">Архив · ${filtered.length}</div>
        ${filtered.map(d => `
          <div class="list-item" onclick="S.modules.journal.edit('${d.id}')">
            <div style="display:flex;justify-content:space-between"><h3>${esc(d.title||'Без названия')}</h3>
            <span style="font-size:.72rem;color:var(--dim)">${esc(d.date||'')}</span></div>
            <p>${esc((d.description||'').slice(0,150))}</p>
            <div class="archive-score">${scoreBadge(d)} <small>${scoreLabel(scoreDream(d))} · ${scoreResult(d).availableAxes}/7 направлений</small></div>
            <div>${(d.tags||[]).slice(0,5).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}
            ${(d.characters||[]).slice(0,3).map(c=>`<span class="tag tag-cyan">${esc(c)}</span>`).join('')}</div>
          </div>`).join('') || '<div class="empty">Пусто</div>'}
      </div>`;
    requestAnimationFrame(() => { bindMetricSliders(); applyMetricMode(); applyStep(); updateLiveScore(); renderStructuredEditors(formState); renderSceneEditor(formState); bindDraftFields(); });
  }

  function bindDraftFields(){
    const bind=el=>{if(el&&!el.dataset.draftBound){el.dataset.draftBound='1';el.addEventListener('input',saveDraft);}};
    ['jTitle','jDesc','jDate','jTags','jChars','jLocs','jEmo','jObj'].forEach(id=>bind(document.getElementById(id)));
    document.querySelectorAll('#dreamDetailEditors input,#dreamDetailEditors textarea,#sceneEditor input,#sceneEditor textarea').forEach(bind);
  }
  function saveDraft(){
    if(editingId||S.vault?.enabled())return;
    try{
      const val=id=>document.getElementById(id)?.value||'';
      const draft={title:val('jTitle'),description:val('jDesc'),date:val('jDate'),tags:S.utils.splitList(val('jTags')),characters:S.utils.splitList(val('jChars')),locations:S.utils.splitList(val('jLocs')),emotions:S.utils.splitList(val('jEmo')),objects:S.utils.splitList(val('jObj')),characterDetails:collectStructuredItems('character'),locationDetails:collectStructuredItems('location'),objectDetails:collectStructuredItems('object'),scenes:collectSceneItems(),metrics:collectMetrics(),savedAt:new Date().toISOString()};
      if(!draft.title&&!draft.description&&!draft.tags.length&&!draft.characters.length&&!draft.locations.length&&!draft.emotions.length&&!draft.objects.length&&!Object.values(draft.metrics).some(m=>m.val!=null||m.na))return;
      localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));
      const status=document.getElementById('draftStatus');if(status)status.textContent='Черновик сохранён локально · '+new Date().toLocaleTimeString();
    }catch(_){/* local draft is optional; main save remains available */}
  }

  function applyStep(){ document.querySelectorAll('.journal-step').forEach(section=>section.classList.toggle('active',Number(section.id.replace('journalStep',''))===journalStep)); document.querySelectorAll('.journal-stepper [data-jstep]').forEach(btn=>{const n=Number(btn.dataset.jstep);btn.classList.toggle('active',n===journalStep);btn.classList.toggle('complete',n<journalStep);}); }
  function setStep(n){ journalStep=Math.max(1,Math.min(3,Number(n)||1)); saveDraft(); applyStep(); document.getElementById('journalStep'+journalStep)?.scrollIntoView({behavior:'smooth',block:'start'}); }
  function applyMetricMode(){ document.querySelectorAll('.metric-group').forEach(group=>{ group.style.display=(metricMode==='quick' && !group.classList.contains('metric-group-base'))?'none':''; }); }
  function setMetricMode(mode){ metricMode=mode==='full'?'full':'quick'; journalStep=3; S.router.navigate('journal', editingId?{edit:editingId}:undefined); }
  function newDream() { editingId = null; journalStep=1; S.router.navigate('journal'); }
  function edit(id) { editingId = id; journalStep=1; S.router.navigate('journal'); }
  function search(q) { query = q; S.router.navigate('journal'); }

  function save(e) {
    e.preventDefault();
    const { splitList, uid, today, toast, $ } = S.utils;
    const payload = {
      id: editingId || uid(),
      title: $('jTitle').value.trim(),
      description: $('jDesc').value.trim(),
      date: $('jDate').value || today(),
      tags: splitList($('jTags').value),
      characters: [...new Set([...splitList($('jChars').value), ...collectStructuredItems('character').map(x=>x.name)])],
      locations: [...new Set([...splitList($('jLocs').value), ...collectStructuredItems('location').map(x=>x.name)])],
      emotions: splitList($('jEmo').value),
      objects: [...new Set([...splitList($('jObj').value), ...collectStructuredItems('object').map(x=>x.name)])],
      characterDetails: collectStructuredItems('character'),
      locationDetails: collectStructuredItems('location'),
      objectDetails: collectStructuredItems('object'),
      scenes: collectSceneItems(),
      metrics: collectMetrics(),
      ratingVersion: '1.7',
      notes: '',
      updatedAt: new Date().toISOString()
    };
    if (!payload.title && !payload.description) { toast('Добавь текст'); return false; }
    // data quality: suggest merges for near-duplicate entity names
    try {
      const ents = S.graph.engine.collectEntities(S.store.data().dreams || []);
      const warnings = [];
      const check = (list, pool) => {
        (list || []).forEach(name => {
          const n = S.utils.normalizeTag(name);
          pool.forEach(p => {
            const pn = S.utils.normalizeTag(p.name);
            if (pn !== n && (pn.includes(n) || n.includes(pn)) && Math.abs(pn.length - n.length) <= 3) {
              warnings.push('«' + name + '» похоже на «' + p.name + '»');
            }
          });
        });
      };
      check(payload.characters, ents.characters);
      check(payload.locations, ents.locations);
      check(payload.tags, ents.tags);
      if (warnings.length) {
        const msg = warnings.slice(0, 4).join('\n') + '\n\nСохранить как есть?';
        if (!confirm(msg)) return false;
      }
    } catch (_) {}
    S.store.updateData(data => {
      if (editingId) {
        const i = data.dreams.findIndex(d => d.id === editingId);
        if (i >= 0) data.dreams[i] = { ...data.dreams[i], ...payload };
      } else {
        payload.createdAt = new Date().toISOString();
        payload.createdAt = payload.createdAt || new Date().toISOString();
        data.dreams.unshift(payload);
      }
    });
    editingId = null; journalStep=1;
    try{localStorage.removeItem(DRAFT_KEY);}catch(_){}
    toast('Сохранено');
    S.router.navigate('journal');
    return false;
  }

  function remove(id) {
    if (!confirm('Удалить запись?')) return;
    S.store.updateData(data => { data.dreams = data.dreams.filter(d => d.id !== id); });
    editingId = null;
    S.router.navigate('journal');
  }

  
  const DETAIL_FIELDS = {
    character: [
      ['description','Краткое описание'],['age','Возраст / примерный возраст'],['height','Рост и телосложение'],['appearance','Внешность и отличительные черты'],['face','Лицо и мимика'],['hair','Волосы'],['eyes','Глаза'],['clothing','Одежда и аксессуары'],['clothingColor','Цвет одежды'],['skinTone','Тон кожи (если помнишь)'],['voice','Голос и манера речи'],['movement','Походка и движения'],['behavior','Поведение'],['relationship','Кем приходится тебе / связь'],['emotionalTone','Как ты воспринимал(а) персонажа'],['role','Роль в сюжете'],['firstAppearance','Как появился в сне'],['position','Где находился в сцене']
    ],
    location: [
      ['description','Подробное описание места'],['architecture','Тип архитектуры / стиль'],['dimensions','Размеры (ширина, длина, высота)'],['layout','Планировка и расположение помещений'],['materials','Материалы поверхностей'],['colors','Цвета'],['floorMaterial','Пол'],['wallColor','Стены'],['lighting','Освещение и источники света'],['weather','Погода / время суток'],['sounds','Звуки и акустика'],['smells','Запахи'],['atmosphere','Атмосфера и ощущение пространства'],['entrances','Входы и двери'],['exits','Выходы и переходы'],['landmarks','Ориентиры и заметные детали'],['floorplanNotes','План здания / схема помещений'],['position','Положение в общей сцене']
    ],
    object: [
      ['description','Подробное описание'],['shape','Форма'],['dimensions','Размеры'],['material','Материал'],['color','Цвет'],['texture','Фактура'],['state','Состояние / повреждения'],['function','Назначение'],['position','Где находился'],['interaction','Что с ним происходило']
    ]
  };
  function detailsList(state,type){
    const key=type==='character'?'characterDetails':type==='location'?'locationDetails':'objectDetails';
    const legacy=type==='character'?'characters':type==='location'?'locations':'objects';
    const existing=Array.isArray(state?.[key])?state[key]:[];
    return existing.length?existing:(state?.[legacy]||[]).map(x=>typeof x==='string'?{name:x}:x);
  }
  function editorCard(type,item,index){
    const title=type==='character'?'Персонаж':type==='location'?'Локация':'Объект';
    const fields=DETAIL_FIELDS[type];
    return `<div class="dream-entity-card" data-entity-card="${type}"><div class="dream-entity-card-head"><b>${title} ${index+1}</b><button type="button" class="btn btn-sm btn-danger" onclick="this.closest('[data-entity-card]').remove();S.modules.journal.saveDraft()">Удалить</button></div><div class="form-row"><label>Название / идентификатор *</label><input data-field="name" value="${S.utils.esc(item?.name||'')}" placeholder="Уникальное имя" maxlength="120"></div><div class="dream-detail-grid">${fields.map(([key,label])=>`<div class="form-row"><label>${label}</label><textarea rows="2" data-field="${key}" placeholder="${label}">${S.utils.esc(item?.[key]||'')}</textarea></div>`).join('')}</div></div>`;
  }
  function renderStructuredEditors(state){
    const box=document.getElementById('dreamDetailEditors');if(!box)return;
    box.innerHTML=`<div class="card-h">Подробные карточки сущностей для 3D-реконструкции</div><p class="view-sub">Создавай отдельную карточку для каждого важного персонажа, места и объекта. Чем точнее описание, тем меньше модель будет вынуждена предполагать.</p>
      <div class="dream-entity-section"><div class="dream-entity-section-head"><b>Персонажи</b><button class="btn btn-sm" type="button" onclick="S.modules.journal.addStructuredItem('character')">+ Персонаж</button></div><div id="characterCards">${detailsList(state,'character').map((x,i)=>editorCard('character',x,i)).join('')}</div></div>
      <div class="dream-entity-section"><div class="dream-entity-section-head"><b>Локации</b><button class="btn btn-sm" type="button" onclick="S.modules.journal.addStructuredItem('location')">+ Локация</button></div><div id="locationCards">${detailsList(state,'location').map((x,i)=>editorCard('location',x,i)).join('')}</div></div>
      <div class="dream-entity-section"><div class="dream-entity-section-head"><b>Объекты</b><button class="btn btn-sm" type="button" onclick="S.modules.journal.addStructuredItem('object')">+ Объект</button></div><div id="objectCards">${detailsList(state,'object').map((x,i)=>editorCard('object',x,i)).join('')}</div></div>`;
  }
  function addStructuredItem(type){const box=document.getElementById(type+'Cards');if(!box)return;box.insertAdjacentHTML('beforeend',editorCard(type,{},box.querySelectorAll('[data-entity-card]').length));box.lastElementChild?.querySelector('[data-field="name"]')?.focus();bindDraftFields();}
  function collectStructuredItems(type){const box=document.getElementById(type+'Cards');if(!box)return[];return [...box.querySelectorAll('[data-entity-card]')].map(card=>{const out={};card.querySelectorAll('[data-field]').forEach(el=>{out[el.dataset.field]=el.value.trim();});return out;}).filter(x=>x.name);}
  const SCENE_FIELDS=[['title','Название сцены'],['description','Что происходило в этой сцене'],['location','Локация'],['timeOfDay','Время суток'],['lighting','Освещение'],['weather','Погода'],['charactersText','Персонажи в этой сцене'],['characterPositions','Точное положение каждого персонажа / координаты (если помнишь)'],['actions','Действия по порядку'],['objectsText','Важные объекты в этой сцене'],['objectPositions','Где именно находились объекты / координаты'],['transition','Как сцена началась / закончилась'],['cameraPosition','Точка обзора / откуда ты видел(а)'],['cameraMovement','Как перемещалась точка зрения'],['sound','Звуки и речь'],['emotion','Эмоциональная атмосфера']];
  function sceneCard(scene,i){return `<div class="dream-entity-card" data-scene-card><div class="dream-entity-card-head"><b>Сцена ${i+1}</b><button type="button" class="btn btn-sm btn-danger" onclick="this.closest('[data-scene-card]').remove();S.modules.journal.saveDraft()">Удалить</button></div><div class="dream-detail-grid">${SCENE_FIELDS.map(([key,label])=>`<div class="form-row"><label>${label}${key==='title'?' *':''}</label><textarea rows="2" data-field="${key}" placeholder="${label}">${S.utils.esc(scene?.[key]|| (key==='charactersText'?(scene?.characters||[]).join(', '):key==='objectsText'?(scene?.objects||[]).join(', '):''))}</textarea></div>`).join('')}</div></div>`;}
  function renderSceneEditor(state){const box=document.getElementById('sceneEditor');if(!box)return;box.innerHTML=(state?.scenes||[]).map((x,i)=>sceneCard(x,i)).join('')||'<p class="view-sub">Сцены пока не описаны. Добавь их по порядку сюжета.</p>';}
  function addScene(){const box=document.getElementById('sceneEditor');if(!box)return;const count=box.querySelectorAll('[data-scene-card]').length;if(count===0)box.innerHTML='';box.insertAdjacentHTML('beforeend',sceneCard({},count));bindDraftFields();}
  function collectSceneItems(){const box=document.getElementById('sceneEditor');if(!box)return[];return [...box.querySelectorAll('[data-scene-card]')].map((card,i)=>{const o={id:'scene_'+(i+1),order:i};card.querySelectorAll('[data-field]').forEach(el=>o[el.dataset.field]=el.value.trim());o.characters=S.utils.splitList(o.charactersText||'');o.objects=S.utils.splitList(o.objectsText||'');delete o.charactersText;delete o.objectsText;return o;}).filter(x=>x.title||x.description||x.location||x.actions);}
  function renderScenesBox(){renderSceneEditor((S.store.data().dreams||[]).find(d=>d.id===editingId));}
  function delScene(sid){const box=document.getElementById('sceneEditor');const item=box?.querySelector(`[data-scene-card][data-id="${sid}"]`);item?.remove();}
  return { render, newDream, edit, search, save, remove, toggleNA, renderScenesBox, addScene, delScene, addStructuredItem, scoreDream, setMetricMode, saveDraft, clearDraft, setStep };

})();
