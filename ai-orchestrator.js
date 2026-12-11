/** Unified Stella orchestration: hybrid retrieval + graph expansion + provenance. */
window.S=window.S||{};S.ai=S.ai||{};
S.ai.orchestrator=(()=>{
 const cap=(s,n)=>String(s||'').slice(0,n), corpus=()=>S.memory?.corpus?.records?.()||[];
 const terms=s=>new Set((String(s||'').toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[]));
 const overlap=(a,b)=>{if(!a.size||!b.size)return 0;let n=0;a.forEach(x=>{if(b.has(x))n++});return n/Math.sqrt(a.size*b.size)};
 function retrieve(query,limit=8){
  const all=corpus(),seeds=S.memory?.corpus?.search?.(query,{limit:Math.max(limit,Math.min(10,limit+2))})||[],seedIds=new Set(seeds.map(x=>x.id)),seedTokens=terms(query),rank=new Map();
  seeds.forEach((r,i)=>rank.set(r.id,{r,score:(r.score||0)+Math.max(.2,1-i*.07),path:'lexical-seed',hops:0}));
  const bySourceId=new Map(),byId=new Map(),bySourceKey=new Map();all.forEach(r=>{if(r.sourceId!=null)bySourceId.set(String(r.sourceId),r);byId.set(String(r.id),r);if(r.sourceKey)bySourceKey.set(String(r.sourceKey),r);});
  // Shared concepts: tags and AI entities; require two shared labels to avoid noisy edges.
  const labels=r=>new Set(S.memory?.corpus?.labels?.(r)||[...(r.tags||[]),...(r.ai?.tags||[]),...(r.ai?.entities||[])].map(x=>String(x).toLocaleLowerCase()).filter(Boolean));
  const labelSets=new Map(all.map(r=>[r.id,labels(r)])), inverted=new Map();
  all.forEach(r=>labelSets.get(r.id).forEach(label=>{if(!inverted.has(label))inverted.set(label,[]);inverted.get(label).push(r);}));
  // Build only the local neighborhood of retrieval seeds; avoid quadratic all-corpus graph construction.
  const neighbors=new Map();seeds.slice(0,Math.min(6,seeds.length)).forEach(seed=>{const counts=new Map();labelSets.get(seed.id).forEach(label=>(inverted.get(label)||[]).forEach(r=>{if(r.id!==seed.id)counts.set(r.id,(counts.get(r.id)||0)+1)}));(S.memory?.corpus?.references?.(seed)||[]).forEach(id=>{const r=bySourceId.get(id)||byId.get(id)||bySourceKey.get(id);if(r)counts.set(r.id,Math.max(2,counts.get(r.id)||0));});neighbors.set(seed.id,[...counts].filter(([,n])=>n>=2).map(([id])=>id));});
  // One-hop graph expansion from the strongest lexical seeds; rank by query fit + edge strength.
  seeds.slice(0,Math.min(6,seeds.length)).forEach(seed=>{
   const st=terms([seed.title,seed.content,(seed.tags||[]).join(' '),(seed.ai?.entities||[]).join(' ')].join(' '));
   (neighbors.get(seed.id)||[]).forEach(id=>{const r=byId.get(id);if(!r||seedIds.has(id))return;const qFit=overlap(seedTokens,terms([r.title,r.content,(r.tags||[]).join(' '),(r.ai?.entities||[]).join(' ')].join(' ')));const edgeFit=overlap(st,labelSets.get(id)||new Set());const score=(seed.score||0)*.22+qFit*1.6+edgeFit*.8;if(score>.12){const old=rank.get(id);if(!old||score>old.score)rank.set(id,{r,score,path:'graph-expansion',hops:1,via:seed.id});}});
  });
  return [...rank.values()].sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>({id:x.r.id,sourceKey:x.r.sourceKey,sourceType:x.r.sourceType,source:x.r.source,title:cap(x.r.title,160),date:x.r.date||null,score:Number(x.score.toFixed(3)),excerpt:cap(x.r.content,1800),tags:x.r.tags||[],derivedSummary:cap(x.r.ai?.summary||'',900),derivedTags:x.r.ai?.tags||[],readOnly:x.r.readOnly!==false,retrievalPath:x.path,graphHops:x.hops,via:x.via||null}));
 }
 function buildContext(query,opts={}){const records=retrieve(query,opts.limit||8);return {query:cap(query,6000),records,provenance:records.map(r=>({sourceKey:r.sourceKey,sourceType:r.sourceType,source:r.source,date:r.date,relevance:r.score,retrievalPath:r.retrievalPath,via:r.via})),guardrails:['Разделяй наблюдения и интерпретации.','Не утверждай причинность по корреляциям.','Не ставь диагнозы.','Указывай, если данных недостаточно.','Ссылайся на точные sourceKey, не выдумывай факты.','Не изменяй исходные записи; AI-аннотации — отдельный слой.','Связь графа — подсказка для поиска, а не доказательство.']};}
 async function generateCloud(options={}){
  const task=options.task||'stella',provider=options.provider||'auto';
  if(!['stella','dreamscape'].includes(task))throw new Error('Неизвестный тип AI-задачи.');
  if(!['auto','openai','anthropic','gemini'].includes(provider))throw new Error('Неизвестный облачный провайдер.');
  const controller=new AbortController(),timeout=Math.max(1000,Math.min(180000,Number(options.clientTimeoutMs)||95000));
  const parentSignal=options.signal;
  const abortFromParent=()=>controller.abort(parentSignal?.reason);
  if(parentSignal?.aborted)controller.abort(parentSignal.reason);
  else parentSignal?.addEventListener('abort',abortFromParent,{once:true});
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await fetch('/api/ai/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({task,provider,system:cap(options.system,16000),prompt:options.prompt,json:options.json===true,jsonSchema:options.jsonSchema,maxTokens:options.maxTokens||3000,allowFallback:options.allowFallback!==false})});
   const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch(_){throw new Error('Сервер STELLAR вернул некорректный ответ.');}
   if(!response.ok)throw new Error(data.error||('Cloud AI: HTTP '+response.status));
   if(typeof data.text!=='string'||!data.text.trim())throw new Error('Облачный провайдер вернул пустой ответ.');
   return data;
  }catch(error){
   if(parentSignal?.aborted)throw new Error('Запрос Cloud AI отменён.');
   if(error?.name==='AbortError')throw new Error('Истекло время ожидания cloud AI.');
   throw error;
  }
  finally{clearTimeout(timer);parentSignal?.removeEventListener('abort',abortFromParent);}
 }
 async function cloudHealth(){
  const response=await fetch('/api/health',{headers:{'Accept':'application/json'},cache:'no-store'});
  if(!response.ok)throw new Error('Сервер STELLAR недоступен: HTTP '+response.status);
  return response.json();
 }
 async function ask(query,opts={}){
  if(!String(query||'').trim())throw new Error('Введите вопрос');
  const cfg=S.store.data()?.settings||{},endpoint=opts.endpoint||cfg.stellaEndpoint,model=opts.model||cfg.stellaModel,context=buildContext(query,opts);let answer='',provider='';
  const selected=opts.provider||cfg.stellaProvider||'auto';
  if(['auto','openai','anthropic','gemini'].includes(selected)){
   const result=await generateCloud({task:'stella',provider:selected,system:S.prompts?.get('stella')?.systemPrompt||'Ты Stella — приватный исследовательский помощник STELLAR. Используй только предоставленные источники; разделяй наблюдения и гипотезы.',prompt:{question:query,sources:context.records},maxTokens:1600,json:false});
   answer=result.text;provider=result.provider;context.providerModel=result.model;context.fallbackUsed=result.fallbackUsed;
  }else if(selected==='legacy-endpoint'&&endpoint){
   const apiKey=opts.apiKey||'';const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(apiKey?{Authorization:'Bearer '+apiKey}:{})},body:JSON.stringify({model,messages:[{role:'system',content:S.prompts?.get('stella')?.systemPrompt||'Ты Stella — приватный исследовательский помощник STELLAR. Используй только источники и не выдумывай факты.'},{role:'user',content:JSON.stringify(context)+'\n\nВопрос: '+cap(query,6000)}]})});if(!response.ok)throw new Error('AI endpoint: HTTP '+response.status);const body=await response.json();answer=body.choices?.[0]?.message?.content||body.output_text||'';provider='external-endpoint';
  }else{
   if(!window.DREAMSCAPE_LOCAL_AI)throw new Error('Встроенная WebLLM недоступна. Загрузи локальную модель в настройках Stella AI.');const raw=await window.DREAMSCAPE_LOCAL_AI.generate({model:cfg.dreamscapeAIModel,system:(S.prompts?.get('stella')?.systemPrompt||'Ты Stella — локальный исследовательский помощник STELLAR.')+' Верни JSON {answer,citations,uncertainties}; citations — точные sourceKey источников.',prompt:JSON.stringify({question:query,sources:context.records})});const parsed=JSON.parse(String(raw).replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));answer=parsed.answer||'';context.citations=parsed.citations||[];context.uncertainties=parsed.uncertainties||[];provider='webllm-local';
  }
  if(!answer)throw new Error('Модель вернула пустой ответ');const result={id:'ai_'+Date.now().toString(36),query:cap(query,6000),answer,provenance:context.provenance,citations:context.citations||[],uncertainties:context.uncertainties||[],createdAt:new Date().toISOString(),model:context.providerModel||model||cfg.dreamscapeAIModel||null,provider,fallbackUsed:context.fallbackUsed||false};S.core?.events?.emit('ai:completed',{id:result.id,sourceCount:context.records.length,provider});return result;
 }
 return {retrieve,buildContext,ask,generateCloud,cloudHealth};
})();
