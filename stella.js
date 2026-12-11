window.S = window.S || {};
S.modules = S.modules || {};
S.modules.stella = (() => {
  const PRESETS = [
    'Какие мотивы повторяются чаще всего?',
    'Какие персонажи связаны с тревогой?',
    'Есть ли эволюция локаций со временем?',
    'Суммируй последние 5 снов кратко',
    'Какие теги чаще всего встречаются вместе?',
    'Сравни выбранные сны: общие мотивы, различия, персонажи, локации и эмоциональный фон.',
    'Проанализируй динамику индексов по периодам и укажи ограничения выборки.',
    'Найди повторяющиеся сюжетные структуры и покажи конкретные записи, где они встречаются.'
  ];

  function render(el) {
    const { esc } = S.utils;
    const s = S.store.data().settings || {};
    const chats = S.store.data().stellaChats || [];
    const dreams = S.store.data().dreams || [];
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Stella AI</div>
        <div class="view-sub">Единый AI-доступ к MindCorpus: сны, исследования, заметки, события, мультимедиа и история диалогов. Облачные вызовы проходят через локальный серверный proxy; ключи остаются в серверных переменных окружения. Локальный WebLLM и прежний OpenAI-compatible endpoint сохранены.</div><button class="btn btn-sm" onclick="S.router.navigate('mindcorpus')">Открыть MindCorpus</button>
      </div></div>
      <div class="card" style="margin-bottom:12px">
        <div class="form-row"><label>Основной провайдер Stella</label>
          <select id="stProvider"><option value="auto" ${(s.stellaProvider||'auto')==='auto'?'selected':''}>Автоматически · server .env</option><option value="openai" ${(s.stellaProvider||'auto')==='openai'?'selected':''}>OpenAI · Responses API</option><option value="anthropic" ${s.stellaProvider==='anthropic'?'selected':''}>Anthropic · Messages API</option><option value="gemini" ${s.stellaProvider==='gemini'?'selected':''}>Google Gemini · generateContent</option><option value="webllm" ${s.stellaProvider==='webllm'?'selected':''}>Локальный WebLLM</option><option value="legacy-endpoint" ${s.stellaProvider==='legacy-endpoint'?'selected':''}>Существующий OpenAI-compatible endpoint</option></select>
          <p class="view-sub">Для облачных провайдеров настрой ключи и имена моделей в .env рядом с server.mjs. Не вставляй облачные API-ключи в браузер. Облачный режим передаёт вопрос и выбранные записи MindCorpus внешнему провайдеру; локальный WebLLM обрабатывает их на устройстве.</p></div>
        <div class="form-row"><button class="btn btn-sm" onclick="S.modules.stella.checkCloudProviders()">Проверить сервер и конфигурацию провайдеров</button><span id="stCloudStatus" class="view-sub">Проверка не выполняет платных генераций.</span></div>
        <div class="form-row"><label>Endpoint (только для legacy endpoint)</label>
          <input id="stEp" value="${esc(s.stellaEndpoint || '')}" placeholder="http://127.0.0.1:1234/v1/chat/completions"></div>
        <div class="form-grid">
          <div class="form-row"><label>Model</label><input id="stModel" value="${esc(s.stellaModel || '')}"></div>
          <div class="form-row"><label>API Key (только legacy endpoint; хранится в памяти вкладки)</label><input id="stKey" type="password" placeholder="если нужен"></div>
        </div>
        <div class="form-row"><label>Embeddings endpoint (опционально)</label>
          <input id="stEmb" value="${esc(s.embeddingsEndpoint || '')}" placeholder="http://127.0.0.1:1234/v1/embeddings"></div>
        <p class="view-sub">HTTPS-сайт + HTTP localhost = mixed content (браузер блокирует). Нужен localhost-хостинг приложения или HTTPS к модели. CORS должен разрешать твой origin.</p>
        <button class="btn" onclick="S.modules.stella.saveCfg()">Сохранить</button>
      </div>
      <div class="card" style="margin-bottom:12px;border:1px solid var(--accent,#8b7cf6)">
        <div class="card-h">DREAMSPACE · AI provider (local-first)</div>
        <p class="view-sub"><strong>По умолчанию — локальный WebLLM.</strong> Описание сна и контекст обрабатываются только на устройстве. Облачные провайдеры — явная опция; при их выборе данные уходят выбранному сервису. Для локального режима нужны WebGPU, same-origin WebLLM bundle и предварительно закэшированные веса модели.</p>
        <div class="form-row"><label>Провайдер Dreamscape</label><select id="dsProvider"><option value="embedded" ${(s.dreamscapeAIProvider||'embedded')==='embedded'?'selected':''}>Встроенный JS-анализатор · офлайн всегда</option><option value="webllm" ${s.dreamscapeAIProvider==='webllm'?'selected':''}>Локальный WebLLM · нейросеть</option><option value="auto" ${s.dreamscapeAIProvider==='auto'?'selected':''}>Автоматически · server .env</option><option value="openai" ${s.dreamscapeAIProvider==='openai'?'selected':''}>OpenAI (облако)</option><option value="anthropic" ${s.dreamscapeAIProvider==='anthropic'?'selected':''}>Anthropic (облако)</option><option value="gemini" ${s.dreamscapeAIProvider==='gemini'?'selected':''}>Google Gemini (облако)</option></select></div>
        <div class="form-row"><label>Локальная модель (для WebLLM)</label><select id="dsLocalModel"><option value="Qwen3-1.7B-q4f16_1-MLC" ${((s.dreamscapeAIModel||'Qwen3-1.7B-q4f16_1-MLC')==='Qwen3-1.7B-q4f16_1-MLC')?'selected':''}>Qwen3 1.7B · рекомендуемая</option><option value="Qwen3-0.6B-q4f16_1-MLC" ${(s.dreamscapeAIModel==='Qwen3-0.6B-q4f16_1-MLC')?'selected':''}>Qwen3 0.6B · облегчённая</option></select></div>
        <div class="form-row"><label><input id="dsAllowRemoteRuntime" type="checkbox" ${s.dreamscapeAllowRemoteRuntime === true ? 'checked' : ''}> Разрешить загрузку WebLLM runtime с CDN, если локальный bundle отсутствует</label><p class="view-sub">Выключено по умолчанию. При включении скачивается только runtime; модельные веса также должны быть предварительно закэшированы для полностью офлайн-старта.</p></div>
        <div class="form-row"><label>Системный промпт DREAMSPACE</label><textarea id="dsLocalSystemPrompt" rows="12" style="min-height:220px">${esc(s.dreamscapeAISystemPrompt || window.S?.DREAMSCAPE_SYSTEM_PROMPT || '')}</textarea><p class="view-sub">Постоянная роль модели: достоверность реконструкции, сохранение неопределённости, пространственный анализ, строгий JSON. Не выдумывать размеры, материалы, цвета и отсутствующие объекты.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="S.modules.stella.saveDreamscapeCfg()">Сохранить настройки</button><button class="btn" onclick="S.modules.stella.testDreamscapeLocal()">Проверить WebGPU</button><button class="btn" onclick="S.modules.stella.loadDreamscapeLocalAI()">Загрузить модель</button><button class="btn" onclick="S.modules.stella.stopDreamscapeLocalAI()">Остановить генерацию</button><button class="btn" onclick="S.modules.stella.unloadDreamscapeLocalAI()">Выгрузить из памяти</button><button class="btn" onclick="S.modules.stella.runDreamscapeDiagnostics()">Диагностика</button><button class="btn" onclick="S.modules.stella.resetDreamscapePrompt()">Сбросить промпт</button></div>
        <p class="view-sub" id="dsLocalStatus" style="margin-top:10px">Нужны WebGPU, bundle ./vendor/web-llm/index.js и предварительно загруженные веса. ZIP не содержит bundle и веса; до их установки локальная модель не стартует. CDN fallback выключен по умолчанию.</p>
      </div>
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">Пресеты</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${PRESETS.map((p,i)=>`<button class="btn btn-sm" onclick="S.modules.stella.usePreset(${i})">${esc(p)}</button>`).join('')}
        </div>
        <div class="form-row" style="margin-top:12px"><label>Или разбор конкретного сна</label>
          <select id="stDream"><option value="">—</option>${dreams.map(d=>`<option value="${d.id}">${esc((d.date||'')+' · '+(d.title||'').slice(0,40))}</option>`).join('')}</select>
        </div>
        <button class="btn btn-sm" onclick="S.modules.stella.explainDream()">Объясни этот сон</button>
        <div class="form-row" style="margin-top:14px"><label>Сравнение нескольких записей · выбери до 8 снов</label><select id="stDreams" multiple size="5" style="min-height:120px">${dreams.map(d=>`<option value="${esc(d.id)}">${esc((d.date||'')+' · '+(d.title||'Без названия').slice(0,55))}</option>`).join('')}</select><p class="view-sub">Выбранные записи гарантированно попадут в контекст анализа, даже если локальный поиск оценит их сходство невысоко.</p></div>
        <button class="btn btn-sm" onclick="S.modules.stella.compareSelected()">Сравнить выбранные сны</button>
      </div>
      <div class="card">
        <div class="form-row"><label>Вопрос</label><textarea id="stQ" rows="3"></textarea></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="S.modules.stella.ask()">Спросить</button><button class="btn" id="stCouncilBtn" onclick="S.modules.stella.askCouncil()">Экспертный совет · 3 этапа</button></div>
        <p class="view-sub">Экспертный совет — отдельный платный облачный режим: два независимых анализа запускаются параллельно, затем третий проход синтезирует выводы. Внешнему провайдеру передаются вопрос и до 8 найденных записей. Ссылки на источники проверяются локально; смысловая достоверность не может быть автоматически гарантирована.</p>
        <div id="stOut" style="margin-top:14px"></div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="card-h">История · ${chats.length}</div>
        ${chats.slice(0,12).map(c=>`<div class="list-item" style="cursor:default"><p><b>Q:</b> ${esc(c.question)}</p><p class="view-sub">${esc((c.answer||'').slice(0,280))}</p></div>`).join('')||'<p class="view-sub">Пока пусто</p>'}
      </div>`;
  }

  async function askCouncil(){
    const question=document.getElementById('stQ')?.value?.trim()||'';
    const out=document.getElementById('stOut');
    const button=document.getElementById('stCouncilBtn');
    if(!question){S.utils.toast('Сначала введи вопрос для экспертного совета.');return;}
    const provider=S.store.data().settings?.stellaProvider||'auto';
    if(!['auto','openai','anthropic','gemini'].includes(provider)){
      if(out)out.innerHTML='<p style="color:var(--danger)">Экспертный совет работает через облачный Hybrid AI. Выбери auto, OpenAI, Anthropic или Gemini в настройках Stella.</p>';
      return;
    }
    if(button){button.disabled=true;button.textContent='Работает экспертный совет…';}
    if(out)out.textContent='Подбираю до 8 записей MindCorpus. Затем два независимых анализа выполнятся параллельно.';
    try{
      if(!S.ai?.council?.run)throw new Error('Модуль экспертного совета не загружен. Обнови приложение.');
      const context=S.ai?.orchestrator?.buildContext(question,{limit:8});
      const result=await S.ai.council.run({question,provider,sources:context?.records||[],onProgress:message=>{if(out)out.textContent=message;}});
      const esc=S.utils.esc;
      const list=(items,label)=>items?.length?`<div class="card-h" style="margin-top:10px">${label}</div>${items.map(item=>`<div class="list-item">${esc(item)}</div>`).join('')}`:'';
      const citations=result.citations.map(source=>`<div class="list-item"><b>${esc(source.title)}</b><p class="view-sub">${esc(source.source)} · ${esc(source.date||'без даты')} · ID ${esc(source.id)}</p></div>`).join('');
      const trace=result.modelTrace.map((item,index)=>`${index+1}: ${esc(item.provider)} / ${esc(item.model)}${item.fallbackUsed?' · fallback':''}`).join(' · ');
      const reviewHtml=[
        list(result.review.challenges,'Что требует осторожности'),
        list(result.review.alternativeInterpretations,'Альтернативные интерпретации'),
        list(result.review.missingEvidence,'Чего не хватает в данных'),
        list(result.review.confidenceLimits,'Ограничения уверенности'),
        result.review.contraryEvidence.length?list(result.review.contraryEvidence.map(item=>item.claim+(item.note?' — '+item.note:'')),'Возможные контрсвидетельства'):''
      ].join('');
      const citationWarning=result.invalidCitations.length?`<p style="color:var(--danger)">Удалено несуществующих ссылок: ${result.invalidCitations.length}. Они не соответствовали идентификаторам переданного контекста.</p>`:'';
      const noCitations=result.sources.length&&!result.citations.length?'<p class="view-sub">Модель не вернула проверяемых ссылок на источники. Ответ не следует считать подтверждённым архивом.</p>':'';
      if(out)out.innerHTML=`<div class="card-h">Экспертный совет · ${esc(result.provider)} · ${esc(result.model)}${result.fallbackUsed?' · fallback':''}</div><div style="white-space:pre-wrap;line-height:1.6">${esc(result.answer)}</div><p class="view-sub">Проходы: ${trace}</p><div class="card-h" style="margin-top:12px">Независимый аудит · ${result.audit.challengeCount} замечаний · ${result.audit.contraryEvidenceCount} возможных контрсвидетельств</div>${reviewHtml}${citationWarning}${noCitations}<div class="card-h" style="margin-top:12px">Проверенные идентификаторы источников · ${result.audit.citedSourceCount} / ${result.audit.sourceCount}</div>${citations||'<p class="view-sub">Нет подтверждённых ссылок.</p>'}<p class="view-sub">Локальная проверка подтверждает только существование source ID. Она не доказывает, что источник логически подтверждает каждое утверждение.</p>`;
      S.store.updateData(data=>{
        data.stellaChats=data.stellaChats||[];
        data.stellaChats.unshift({id:'council_'+Date.now().toString(36),question,answer:result.answer,at:new Date().toISOString(),mode:'expert-council',provider:result.provider,model:result.model,fallbackUsed:result.fallbackUsed,modelTrace:result.modelTrace,citations:result.citationIds,review:result.review,provenance:result.sources.map(source=>({sourceId:source.id,sourceType:source.type,source:source.source,date:source.date||null}))});
        data.stellaChats=data.stellaChats.slice(0,100);
      });
    }catch(error){
      if(out)out.innerHTML=`<p style="color:var(--danger)">${S.utils.esc(error.message)}</p><p class="view-sub">Совет не сформировал проверенный итог. Ни один промежуточный ответ не был сохранён как завершённый результат.</p>`;
    }finally{
      if(button){button.disabled=false;button.textContent='Экспертный совет · 3 этапа';}
    }
  }

  async function checkCloudProviders(){
    const status=document.getElementById('stCloudStatus');
    if(status)status.textContent='Проверяю локальный сервер…';
    try{
      if(!S.ai?.orchestrator?.cloudHealth)throw new Error('Cloud client не загружен. Обнови приложение.');
      const health=await S.ai.orchestrator.cloudHealth();
      const details=Object.entries(health.providers||{}).map(([name,value])=>`${name}: Stella ${value.tasks?.stella?.configured?'настроен ('+value.tasks.stella.model+')':'не настроен'}; Dreamscape ${value.tasks?.dreamscape?.configured?'настроен ('+value.tasks.dreamscape.model+')':'не настроен'}`).join(' · ');
      if(status)status.textContent=`Сервер доступен. Defaults: Stella ${health.taskDefaults?.stella||health.defaultProvider}, Dreamscape ${health.taskDefaults?.dreamscape||health.defaultProvider}. ${details}`;
    }catch(error){if(status)status.textContent='Cloud API не готов: '+error.message+' Запусти npm start и проверь .env.';}
  }

  function normalizeEndpoint(raw, kind) {
    let u = (raw || '').trim().replace(/\/$/, '');
    if (!u) return '';
    if (kind === 'emb') {
      if (!/\/v1\/embeddings$/i.test(u)) {
        if (/\/v1$/i.test(u)) u += '/embeddings';
        else u += '/v1/embeddings';
      }
      return u;
    }
    if (!/\/v1\/chat\/completions$/i.test(u)) {
      if (/\/v1$/i.test(u)) u += '/chat/completions';
      else if (/\/v1\/chat$/i.test(u)) u += '/completions';
      else u += '/v1/chat/completions';
    }
    return u;
  }

  function saveCfg() {
    const ep = normalizeEndpoint(document.getElementById('stEp').value, 'chat');
    const emb = normalizeEndpoint(document.getElementById('stEmb').value, 'emb');
    document.getElementById('stEp').value = ep;
    document.getElementById('stEmb').value = emb;
    S.store.updateData(data => {
      data.settings.stellaProvider = document.getElementById('stProvider')?.value || 'auto';
      data.settings.stellaEndpoint = ep;
      data.settings.stellaModel = document.getElementById('stModel').value.trim();
      data.settings.embeddingsEndpoint = emb;
    });
    S.utils.toast('Сохранено');
  }

  function saveDreamscapeCfg() {
    const model=(document.getElementById('dsLocalModel')?.value||'Qwen3-1.7B-q4f16_1-MLC').trim();
    const systemPrompt=(document.getElementById('dsLocalSystemPrompt')?.value||'').trim();
    if(!model||!systemPrompt){S.utils.toast('Выбери модель и проверь системный промпт');return;}
    const provider=document.getElementById('dsProvider')?.value||'auto';
    S.store.updateData(data=>{data.settings.dreamscapeAIProvider=provider;data.settings.dreamscapeAIModel=model;data.settings.dreamscapeAISystemPrompt=systemPrompt;data.settings.dreamscapeAllowRemoteRuntime=!!document.getElementById('dsAllowRemoteRuntime')?.checked;});
    S.utils.toast('Настройки DREAMSCAPE AI сохранены');
  }
  function resetDreamscapePrompt(){const el=document.getElementById('dsLocalSystemPrompt');if(el)el.value=window.S?.DREAMSCAPE_SYSTEM_PROMPT||'';S.utils.toast('Загружен исходный системный промпт');}
  async function testDreamscapeLocal(){
    const status=document.getElementById('dsLocalStatus');const api=window.DREAMSCAPE_LOCAL_AI;
    if(!api){if(status)status.textContent='AI-модуль загружается. Обнови страницу через несколько секунд.';return;}
    const c=api.capability();
    if(!c.secure){if(status)status.textContent='Нужен защищённый контекст: HTTPS или localhost.';return;}
    if(!c.webgpu){if(status)status.textContent='WebGPU не обнаружен в этом браузере. Попробуй актуальный Chrome для Android и проверь WebGPU.';return;}
    const adapter=await navigator.gpu.requestAdapter();if(!adapter){if(status)status.textContent='WebGPU API есть, но GPU-адаптер недоступен. Вероятно, ограничение драйвера или браузера Android.';return;}
    const estimate=await api.storageEstimate();const free=estimate?.quota&&estimate?.usage?Math.max(0,estimate.quota-estimate.usage):null;
    if(status)status.textContent='WebGPU доступен. Доступное хранилище браузера: '+(free==null?'не удалось определить':(free/1024/1024/1024).toFixed(1)+' ГБ')+'. Модель: '+(api.isLoaded?'уже загружена ('+api.activeModel+')':'ещё не загружена')+'. Совместимость конкретного GPU проверится при загрузке модели.';
  }
  async function loadDreamscapeLocalAI(){
    const status=document.getElementById('dsLocalStatus'),api=window.DREAMSCAPE_LOCAL_AI;
    if(!api){if(status)status.textContent='AI-модуль ещё загружается. Обнови страницу и повтори.';return;}
    const model=document.getElementById('dsLocalModel')?.value||'Qwen3-1.7B-q4f16_1-MLC';
    S.store.updateData(data=>{data.settings.dreamscapeAIProvider='webllm';data.settings.dreamscapeAIModel=model;});
    const providerSelect=document.getElementById('dsProvider');if(providerSelect)providerSelect.value='webllm';
    try{if(status)status.textContent='Подготовка локальной модели…';await api.load(model,r=>{if(status)status.textContent='Загрузка модели: '+(r?.text||'подготовка')+(Number.isFinite(r?.progress)?' · '+Math.round(r.progress*100)+'%':'');});if(status)status.textContent='Модель '+model+' загружена в память устройства. Можно открыть DREAMSCAPE и построить мир.';S.utils.toast('Локальная модель готова');}
    catch(e){if(status)status.textContent='Не удалось запустить модель: '+e.message+' Попробуй Qwen3 0.6B или другой браузер с WebGPU.';S.utils.toast('WebLLM: '+e.message);}
  }
  async function unloadDreamscapeLocalAI(){try{await window.DREAMSCAPE_LOCAL_AI?.unload();const status=document.getElementById('dsLocalStatus');if(status)status.textContent='Модель выгружена из оперативной памяти. Загруженные файлы останутся в кэше браузера.';S.utils.toast('Модель выгружена из памяти');}catch(e){S.utils.toast('Не удалось выгрузить модель: '+e.message);}}

  function usePreset(i) {
    document.getElementById('stQ').value = PRESETS[i] || '';
  }

  function explainDream() {
    const id = document.getElementById('stDream').value;
    const d = (S.store.data().dreams || []).find(x => x.id === id);
    if (!d) { S.utils.toast('Выбери сон'); return; }
    document.getElementById('stQ').value =
      `Разбери этот сон по мотивам, персонажам, эмоциям и возможным связям с другими записями архива.\n\nНазвание: ${d.title||''}\nДата: ${d.date||''}\nТекст: ${d.description||''}\nТеги: ${(d.tags||[]).join(', ')}\nПерсонажи: ${(d.characters||[]).join(', ')}\nЛокации: ${(d.locations||[]).join(', ')}`;
  }

  async function embedSearch(query, docs) {
    const embUrl = normalizeEndpoint(S.store.data().settings.embeddingsEndpoint || document.getElementById('stEmb')?.value, 'emb');
    const model = (S.store.data().settings.stellaModel || document.getElementById('stModel').value || '').trim();
    const key = document.getElementById('stKey').value.trim() || window._stellarKey;
    if (!embUrl || !model) return null;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (key) headers.Authorization = 'Bearer ' + key;
      const inputs = [query, ...docs.map(d => d.text.slice(0, 500))];
      const resp = await fetch(embUrl, { method: 'POST', headers, body: JSON.stringify({ model, input: inputs }) });
      if (!resp.ok) return null;
      const data = await resp.json();
      const vecs = (data.data || []).map(x => x.embedding).filter(Boolean);
      if (vecs.length < 2) return null;
      const qv = vecs[0];
      const scored = docs.map((d, i) => {
        const v = vecs[i + 1];
        if (!v) return { ...d, score: 0 };
        let dot = 0, na = 0, nb = 0;
        for (let k = 0; k < qv.length; k++) { dot += qv[k] * v[k]; na += qv[k] * qv[k]; nb += v[k] * v[k]; }
        return { ...d, score: na && nb ? dot / Math.sqrt(na * nb) : 0 };
      });
      return scored.sort((a, b) => b.score - a.score);
    } catch (_) { return null; }
  }

  async function ask() {
    const q = document.getElementById('stQ').value.trim();
    const out = document.getElementById('stOut');
    if (!q) return;
    const { vectorize, cosine, esc } = S.utils;
    const dreams = S.store.data().dreams || [];
    const corpusRecords = S.memory?.corpus?.records?.() || dreams.map(d=>({id:d.id,sourceKey:'dream:'+d.id,sourceType:'dream',source:'Дневник снов',title:d.title,date:d.date,content:d.description,tags:d.tags||[],raw:d}));
    const docs = corpusRecords.map(r => ({
      d: r.sourceType==='dream' ? (r.raw||dreams.find(x=>String(x.id)===String(r.sourceId))||{id:r.sourceId||r.id,title:r.title,date:r.date,description:r.content,tags:r.tags||[],characters:[],locations:[]}) : ({id:r.id,title:r.title,date:r.date,description:r.content,tags:r.tags||[],characters:[],locations:[],_sourceType:r.sourceType,_sourceKey:r.sourceKey,_sourceLabel:r.source}),
      text: [r.title,r.content,r.source,(r.tags||[]).join(' '),(r.ai?.tags||[]).join(' '),r.ai?.summary||''].join(' ')
    }));

    let scored = await embedSearch(q, docs);
    let mode = 'embeddings';
    if (!scored) {
      mode = 'local-tf';
      const qv = vectorize(q);
      scored = docs.map(x => ({ ...x, score: cosine(qv, vectorize(x.text)) }))
        .filter(x => x.score > 0.03).sort((a, b) => b.score - a.score);
    }
    scored = scored.slice(0, 10);
    const selectedIds = Array.from(document.getElementById('stDreams')?.selectedOptions || []).slice(0,8).map(o=>o.value);
    const selectedDocs = docs.filter(x=>selectedIds.includes(x.d.id)||selectedIds.includes(x.d._sourceId));
    const orchestrated = S.ai?.orchestrator?.buildContext(q,{limit:8});
    const orchestratorDocs = (orchestrated?.records||[]).map(r=>({d:docs.find(x=>(x.d._sourceKey||('dream:'+x.d.id))===r.sourceKey)?.d,score:r.score,retrievalSource:'orchestrator'})).filter(x=>x.d);
    const candidateMerged = [...selectedDocs, ...scored.filter(x=>!selectedIds.includes(x.d.id)), ...orchestratorDocs.filter(x=>!selectedIds.includes(x.d.id))];
    const uniqueMerged=[...new Map(candidateMerged.map(x=>[String(x.d._sourceKey||('dream:'+x.d.id)),x])).values()].slice(0,14);
    const context = uniqueMerged.map((x, i) => {
      const sr=x.d._sourceType?null:S.analytics?.score?.dream(x.d);
      const axes=sr?sr.axes.filter(a=>a.score!=null).map(a=>`${a.short}: ${a.score}/100`).join(', '):'нет достаточных оценок';
      return `[${i + 1} · ID:${x.d._sourceKey||x.d.id}] ${x.d.date || '—'} · ${x.d.title || ''} · источник ${x.d._sourceLabel||'Дневник снов'} · индекс ${sr?.score ?? '—'}/100\nМетрики: ${axes}\nТекст: ${(x.d.description || '').slice(0, 700)}\nТеги: ${(x.d.tags||[]).join(', ')}\nПерсонажи: ${(x.d.characters||[]).join(', ')}\nЛокации: ${(x.d.locations||[]).join(', ')}`;
    }).join('\n\n');

    let endpoint = normalizeEndpoint(S.store.data().settings.stellaEndpoint || document.getElementById('stEp').value, 'chat');
    const model = (S.store.data().settings.stellaModel || document.getElementById('stModel').value || '').trim();
    const key = document.getElementById('stKey').value.trim();
    if (key) window._stellarKey = key;

    const merged=uniqueMerged;
    const providerChoice=S.store.data().settings?.stellaProvider||'auto';
    if(['auto','openai','anthropic','gemini'].includes(providerChoice)){
      out.innerHTML=`<p class="view-sub">MindCorpus retrieval: ${mode} · источников ${merged.length}. Запрос через ${providerChoice}…</p>`;
      try{
        const result=await S.ai.orchestrator.generateCloud({task:'stella',provider:providerChoice,system:S.prompts?.get('stella')?.systemPrompt||'Ты Stella — исследовательский ассистент STELLAR. Отвечай по-русски, опирайся на источники, разделяй наблюдения и интерпретации и не выдумывай факты.',prompt:{question:q,sources:merged.map(x=>({id:x.d._sourceKey||('dream:'+x.d.id),type:x.d._sourceType||'dream',source:x.d._sourceLabel||'Дневник снов',date:x.d.date||'',title:x.d.title||'',content:(x.d.description||'').slice(0,1800),tags:x.d.tags||[]}))},maxTokens:1800,json:false,allowFallback:true});
        const answer=String(result.text||'').trim();if(!answer)throw new Error('Облачная модель вернула пустой ответ.');
        out.innerHTML=`<div class="card-h">Ответ · ${esc(result.provider)} · ${esc(result.model)}${result.fallbackUsed?' · fallback':''}</div><div style="white-space:pre-wrap;line-height:1.55">${esc(answer)}</div><div class="card-h" style="margin-top:12px">Источники контекста · ${merged.length}</div>${merged.slice(0,8).map(x=>`<div class="list-item"><b>${esc(x.d.title||'Без названия')}</b><p class="view-sub">${esc(x.d._sourceLabel||'Дневник снов')} · ${esc(x.d.date||'')}</p></div>`).join('')}`;
        S.store.updateData(d=>{d.stellaChats=d.stellaChats||[];d.stellaChats.unshift({id:'chat_'+Date.now().toString(36),question:q,answer,at:new Date().toISOString(),mode:'cloud:'+result.provider,provider:result.provider,model:result.model,fallbackUsed:result.fallbackUsed,provenance:merged.map(x=>({sourceId:x.d._sourceKey||('dream:'+x.d.id),sourceType:x.d._sourceType||'dream',date:x.d.date||null,relevance:Number.isFinite(x.score)?x.score:null}))});d.stellaChats=d.stellaChats.slice(0,100);});
      }catch(error){out.innerHTML=`<p style="color:var(--danger)">${esc(error.message)}</p><p class="view-sub">Проверь, что сервер STELLAR запущен, а ключ и модель выбранного провайдера настроены в .env. Платный запрос автоматически не повторяется после ошибок авторизации или некорректного запроса.</p>`;}
      return;
    }
    if(providerChoice==='webllm')endpoint='';
    if(providerChoice==='legacy-endpoint'&&(!endpoint||!model)){
      out.innerHTML='<p class="view-sub">Для legacy endpoint укажи Endpoint и Model и сохрани настройки.</p>';return;
    }
    if (!endpoint || !model) {
      out.innerHTML = `<p class="view-sub">MindCorpus retrieval: ${mode} · источников ${merged.length}. Stella готовит локальный ответ…</p>`;
      try {
        if(!window.DREAMSCAPE_LOCAL_AI)throw new Error('Встроенный локальный AI ещё не загружен. Открой настройки Stella AI и проверь WebGPU.');
        const localRaw=await window.DREAMSCAPE_LOCAL_AI.generate({model:S.store.data().settings?.dreamscapeAIModel,system:(S.prompts?.get('stella')?.systemPrompt||'Ты Stella — приватный исследовательский ассистент STELLAR. Используй только переданные источники и не выдумывай факты.')+' Возвращай JSON {answer,citations,uncertainties}; citations — массив точных source ID из переданного контекста.',prompt:JSON.stringify({question:q,sources:merged.map(x=>({id:x.d._sourceKey||('dream:'+x.d.id),type:x.d._sourceType||'dream',source:x.d._sourceLabel||'Дневник снов',date:x.d.date||'',title:x.d.title||'',content:(x.d.description||'').slice(0,1800),tags:x.d.tags||[]}))}),onProgress:p=>{out.innerHTML=`<p class="view-sub">Локальная модель загружается / отвечает: ${esc(p?.text||'обработка')}</p>`;}});
        const parsed=JSON.parse(String(localRaw).replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
        const citations=(parsed.citations||[]).map(id=>merged.find(x=>(x.d._sourceKey||('dream:'+x.d.id))===id)).filter(Boolean);
        const answer=String(parsed.answer||'Модель не сформировала ответ.');
        out.innerHTML=`<div class="card-h">Ответ · локальная модель · ${mode}</div><div style="white-space:pre-wrap;line-height:1.55">${esc(answer)}</div>${parsed.uncertainties?.length?`<div class="view-sub" style="margin-top:8px">Ограничения: ${esc(parsed.uncertainties.join('; '))}</div>`:''}<div class="card-h" style="margin-top:12px">Источники · ${citations.length}</div>${citations.map(x=>`<div class="list-item"><b>${esc(x.d.title||'Без названия')}</b><p class="view-sub">${esc(x.d._sourceLabel||'Дневник снов')} · ${esc(x.d.date||'')}</p></div>`).join('')||'<p class="view-sub">Модель не указала точные источники — проверь ответ по архиву.</p>'}`;
        S.store.updateData(d=>{d.stellaChats=d.stellaChats||[];d.stellaChats.unshift({id:'chat_'+Date.now().toString(36),question:q,answer,at:new Date().toISOString(),mode:'webllm-local+mindcorpus',provenance:merged.map(x=>({sourceId:x.d._sourceKey||('dream:'+x.d.id),sourceType:x.d._sourceType||'dream',date:x.d.date||null,relevance:Number.isFinite(x.score)?x.score:null})),citations:parsed.citations||[],uncertainties:parsed.uncertainties||[]});d.stellaChats=d.stellaChats.slice(0,100);});
      } catch(err) {out.innerHTML=`<p style="color:var(--danger)">${esc(err.message)}</p><p class="view-sub">В контекст вошло ${merged.length} записей. Можно загрузить локальную модель в блоке DREAMSCAPE выше или подключить внешний endpoint.</p>`;}
      return;
    }
    if (location.protocol === 'https:' && endpoint.startsWith('http://')) {
      out.innerHTML = `<p style="color:var(--danger)">Mixed content: HTTPS-страница не может вызвать HTTP endpoint.</p>`;
      return;
    }
    out.innerHTML = `<p class="view-sub">Retrieval: ${mode}, фрагментов ${merged.length}. Запрос…</p>`;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (key || window._stellarKey) headers.Authorization = 'Bearer ' + (key || window._stellarKey);
      const resp = await fetch(endpoint, {
        method: 'POST', headers,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: S.prompts?.get('stella')?.systemPrompt || 'Ты Stella — исследовательский ассистент STELLAR. Опирайся на предоставленные записи и разделяй наблюдения и интерпретации.' },
            { role: 'user', content: `Вопрос: ${q}\n\nФрагменты:\n${context || '(пусто)'}` }
          ],
          temperature: 0.3, max_tokens: 1600, stream: false
        })
      });
      const raw = await resp.text();
      if (!resp.ok) throw new Error('HTTP ' + resp.status + ' · ' + raw.slice(0, 280));
      const data = JSON.parse(raw);
      const answer = data.choices?.[0]?.message?.content || data.choices?.[0]?.text || data.response;
      if (!answer) throw new Error('Пустой ответ');
      out.innerHTML = `<div class="card-h">Ответ (${mode})</div><div style="white-space:pre-wrap;line-height:1.5">${esc(answer)}</div>`;
      S.store.updateData(d => {
        d.stellaChats = d.stellaChats || [];
        d.stellaChats.unshift({ question:q,answer,at:new Date().toISOString(),mode,
          provenance:merged.map(x=>({sourceId:x.d._sourceKey||('dream:'+x.d.id),sourceType:x.d._sourceType||'dream',date:x.d.date||null,relevance:Number.isFinite(x.score)?x.score:null,source:x.retrievalSource||mode})),
          orchestratorVersion:'2.0',
          engineVersion:'stella-retrieval-2.0' });
        d.stellaChats = d.stellaChats.slice(0, 40);
      });
    } catch (err) {
      out.innerHTML = `<p style="color:var(--danger)">${esc(err.message)}</p>` +
        scored.map(x => `<div class="list-item"><h3>${esc(x.d.title||'')}</h3><p>${esc((x.d.description||'').slice(0,140))}</p></div>`).join('');
    }
  }

  
  function compareSelected() {
    const select=document.getElementById('stDreams');
    const chosen=Array.from(select?.selectedOptions||[]).slice(0,8);
    if(chosen.length<2){S.utils.toast('Выбери минимум два сна для сравнения');return;}
    document.getElementById('stQ').value='Сравни выбранные записи. Для каждой укажи ключевые сходства и различия в сюжете, персонажах, локациях, эмоциях и многомерных индексах. Найди повторяющиеся мотивы, но отдели наблюдения от гипотез и не делай причинных выводов.';
    ask();
  }

  function askAboutDream(id) {
    const d = (S.store.data().dreams || []).find(x => x.id === id);
    if (!d) { S.utils.toast('Сон не найден'); return; }
    S.router.navigate('stella');
    setTimeout(() => {
      const q = document.getElementById('stQ');
      if (!q) return;
      q.value = 'Разбери этот сон по мотивам, персонажам, эмоциям и связям с архивом.\n\nНазвание: ' + (d.title||'') + '\nДата: ' + (d.date||'') + '\nТекст: ' + ((d.description||'').slice(0,1200)) + '\nТеги: ' + ((d.tags||[]).join(', ')) + '\nПерсонажи: ' + ((d.characters||[]).join(', ')) + '\nЛокации: ' + ((d.locations||[]).join(', '));
      const sel = document.getElementById('stDream');
      if (sel) sel.value = id;
    }, 50);
  }
  function askAboutEntity(type, name) {
    S.router.navigate('stella');
    setTimeout(() => {
      const q = document.getElementById('stQ');
      if (!q) return;
      const kind = type === 'location' ? 'локации' : type === 'tag' ? 'теге' : 'персонаже';
      q.value = 'Что известно об ' + kind + ' «' + name + '» по архиву снов? Какие связи, эмоции и динамика во времени?';
    }, 50);
  }
  function askAboutExperiment(id) {
    const ex = (S.store.data().experiments || []).find(x => x.id === id);
    if (!ex) return;
    S.router.navigate('stella');
    setTimeout(() => {
      const q = document.getElementById('stQ');
      if (!q) return;
      q.value = 'Прокомментируй эксперимент «' + ex.title + '». Гипотеза: ' + (ex.hypothesis||'—') + '. Метрика: ' + (ex.metric||'—') + '. Статус: ' + ex.status + '. Не утверждай причинность.';
    }, 50);
  }


  function stopDreamscapeGeneration(){
    try{ window.DREAMSCAPE_LOCAL_AI?.stopGeneration?.(); S.utils?.toast?.('Запрос на остановку отправлен (между шагами load/generate)'); }
    catch(e){ S.utils?.toast?.('Стоп: '+e.message); }
  }
  
  function stopDreamscapeLocalAI(){
    try{
      window.DREAMSCAPE_LOCAL_AI?.stopGeneration?.();
      S.utils?.toast?.('Запрошена остановка генерации');
      const status=document.getElementById('dsLocalStatus');
      if(status) status.textContent='Остановка генерации запрошена (флаг cancelled).';
    }catch(e){S.utils?.toast?.(e.message);}
  }

  async function runDreamscapeDiagnostics(){
    const status=document.getElementById('dsLocalStatus');
    if(status)status.textContent='Собираю диагностику…';
    try{
      const report=S.dreamscape?.diagnostics?.fullReport
        ? await S.dreamscape.diagnostics.fullReport()
        : (window.DREAMSCAPE_LOCAL_AI?.diagnostics?await window.DREAMSCAPE_LOCAL_AI.diagnostics():window.DREAMSCAPE_LOCAL_AI?.capability?.());
      const tips=S.dreamscape?.diagnostics?.recommendPerformance?.(report)||[];
      const lines=[
        'WebGPU: '+(report?.webgpu||report?.ai?.webgpu?'да':'нет'),
        'Runtime: '+(report?.runtimeSource||report?.ai?.runtimeSource||'—'),
        'Модель: '+(report?.activeModel||report?.ai?.activeModel||'не загружена'),
        'Сны: '+(report?.counts?.dreams??'—')+', сцены: '+(report?.counts?.scenes??'—'),
        'Сложность: '+(report?.complexity?.level||'—'),
        ...(report?.notes||[]),
        ...tips.map(t=>'• '+t)
      ];
      if(status)status.textContent=lines.join(' · ');
      S.utils?.toast?.('Диагностика обновлена');
    }catch(e){
      if(status)status.textContent='Ошибка диагностики: '+e.message;
    }
  }

  return { render, saveCfg, saveDreamscapeCfg, testDreamscapeLocal, loadDreamscapeLocalAI, unloadDreamscapeLocalAI, stopDreamscapeLocalAI, runDreamscapeDiagnostics, stopDreamscapeGeneration, resetDreamscapePrompt, checkCloudProviders, ask, askCouncil, usePreset, explainDream, compareSelected, askAboutDream, askAboutEntity, askAboutExperiment };

})();
