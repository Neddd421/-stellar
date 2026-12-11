/* STELLAR unified memory layer: canonical source adapters + separate AI annotations. */
window.S=window.S||{};S.memory=S.memory||{};
S.memory.corpus=(()=>{
 const COLLECTIONS=[
  {key:'mindCorpusEntries',type:'manual',label:'MindCorpus'},
  {key:'dreams',type:'dream',label:'Дневник снов'},
  {key:'sleepLogs',type:'sleep',label:'Сон и отдых'},
  {key:'researchNotes',type:'research',label:'Исследования'},
  {key:'evidenceClaims',type:'claim',label:'Реестр доказательств'},
  {key:'savedResearchQueries',type:'savedQuery',label:'Сохранённые исследования'},
  {key:'knowledgeEntries',type:'knowledge',label:'База знаний'},
  {key:'lifeEvents',type:'life',label:'Хронология жизни'},
  {key:'multimodalEntries',type:'multimedia',label:'Мультимодальный дневник'},
  {key:'media',type:'media',label:'Медиа и вложения'},
  {key:'myCourses',type:'course',label:'Курсы'},
  {key:'stellaChats',type:'chat',label:'Диалоги Stella AI'},
  {key:'experiments',type:'experiment',label:'Эксперименты'},
  {key:'hypotheses',type:'hypothesis',label:'Гипотезы'},
  {key:'experimentLogs',type:'experimentLog',label:'Журналы экспериментов'},
  {key:'chains',type:'chain',label:'Цепочки и мотивы'},
  {key:'nexusIdeas',type:'idea',label:'Идеи NEXUS'},
  {key:'nexusProjects',type:'project',label:'Проекты NEXUS'},
  {key:'nexusAgentReports',type:'agentReport',label:'Исследования NEXUS'},
  {key:'nexusBriefings',type:'briefing',label:'Ежедневные обзоры NEXUS'},
  {key:'nexusScenarios',type:'scenario',label:'Сценарии NEXUS'}
 ];
 const d=()=>S.store.data()||{};
 const str=v=>typeof v==='string'?v:(v==null?'':String(v));
 const join=(...v)=>v.map(str).filter(x=>x.trim()).join('\n\n');
 const annotationMap=()=>new Map((d().mindCorpusAnnotations||[]).map(x=>[x.sourceKey,x]));
 function normalize(item,type,label,annotationsByKey){
  if(type==='manual'&&item.sourceType==='import')type='import';
  const id=str(item.id||item.createdAt||Math.random().toString(36).slice(2));
  let title='',content='',date=item.date||item.createdAt||item.at||item.startedAt||'',tags=Array.isArray(item.tags)?item.tags:[];
  if(type==='dream'){title=item.title||'Сон без названия';content=join(item.description,item.notes, item.emotions?.join(', '));tags=[...tags,...(item.characters||[]),...(item.locations||[]),...(item.objects||[])];}
  else if(type==='sleep'){title='Запись сна / отдыха';content=join(item.notes,item.durationLabel,item.duration,item.hours,item.quality!=null?'Качество: '+item.quality:null,item.rest!=null?'Отдых: '+item.rest:null,item.energy!=null?'Энергия: '+item.energy:null);}
  else if(type==='claim'){title=item.title||'Утверждение / доказательство';content=join(item.rationale,item.source,item.type,item.confidence,item.status,(item.dreamIds||[]).map(x=>'Сон ID: '+x).join('\n'));}
  else if(type==='savedQuery'){title=item.title||'Сохранённый исследовательский запрос';content=join(item.question,item.query,JSON.stringify(item.criteria||item,null,2),item.algorithm);}
  else if(type==='media'){title=item.name||'Медиа-вложение';content=join(item.note,item.type,item.size?'Размер: '+item.size:null,item.dreamId?'Связанный сон: '+item.dreamId:null);}
  else if(type==='course'){title=item.title||item.name||'Курс';content=join(item.description,item.summary,item.provider,item.progress);}
  else if(type==='knowledge'){title=item.title||'Материал базы знаний';content=join(item.body,item.author,item.url,item.type);}
  else if(type==='life'){title=item.title||'Событие жизни';content=join(item.detail,item.description);}
  else if(type==='multimedia'){title=item.title||item.name||'Мультимодальная запись';content=join(item.text,item.note,item.transcript,item.description,item.mediaId?'Вложение: '+item.mediaId:null);}
  else if(type==='chat'){title='Stella AI · '+str(item.question).slice(0,100);content=join('Вопрос: '+str(item.question),'Ответ: '+str(item.answer));}
  else if(type==='experiment'){title=item.title||'Эксперимент';content=join(item.hypothesis,item.description,item.protocol,item.notes);}
  else if(type==='hypothesis'){title=item.title||item.statement||'Гипотеза';content=join(item.description,item.statement,item.rationale,item.status);}
  else if(type==='experimentLog'){title=item.title||'Измерение эксперимента';content=join(item.notes,item.value,item.result,item.observation);}
  else if(type==='idea'){title=item.title||'Идея';content=join(item.body,item.status,(item.tags||[]).join(', '));}
  else if(type==='project'){title=item.title||'Проект';content=join(item.body,item.nextAction,item.status,item.notes);}
  else if(type==='agentReport'){title=item.question||'Исследование NEXUS';content=join(item.question,(item.agents||[]).map(a=>[a.agent,a.summary,(a.findings||[]).join('; '),(a.citations||[]).join(', ')].join(': ')).join('\n\n'),(item.sourceKeys||[]).join(', '));}
  else if(type==='briefing'){title='NEXUS · Ежедневный обзор';content=join(item.summary,(item.priorities||[]).join('\n'),(item.connections||[]).join('\n'),(item.openQuestions||[]).join('\n'));}
  else if(type==='scenario'){title='Сценарии проекта · '+str(item.projectTitle);content=join((item.scenarios||[]).map(x=>[x.name,x.description,(x.assumptions||[]).join('; '),(x.indicators||[]).join('; '),(x.actions||[]).join('; ')].join(' — ')).join('\n\n'),(item.sourceKeys||[]).join(', '));}
  else if(type==='chain'){title=item.title||item.name||'Цепочка мотивов';content=join(item.description,item.summary,item.entities?.join(', '));}
  else {title=item.title||item.name||'Личная запись';content=join(item.content,item.text,item.description,item.body);}
  if(!content.trim()&&!title.trim())return null;
  const sourceKey=type+':'+id,annotations=annotationsByKey.get(sourceKey)||{};
  return {id:sourceKey,sourceId:id,sourceKey,title,content,date:str(date).slice(0,25),source:label,sourceType:type,tags:[...new Set(tags.map(str).filter(Boolean))],ai:annotations.ai||item.ai||null,readOnly:type!=='manual',canonicalCollection:(type==='manual'||type==='import')?'mindCorpusEntries':COLLECTIONS.find(x=>x.type===type)?.key,raw:item};
 }
 function records(){const out=[],annotationsByKey=annotationMap();for(const c of COLLECTIONS){(Array.isArray(d()[c.key])?d()[c.key]:[]).forEach(item=>{const r=normalize(item,c.type,c.label,annotationsByKey);if(r)out.push(r);});}return out.sort((a,b)=>str(b.date).localeCompare(str(a.date)));}
 function get(id){return records().find(r=>r.id===id)||null;}
 function saveAnnotation(sourceKey,ai){S.store.updateData(data=>{data.mindCorpusAnnotations=data.mindCorpusAnnotations||[];const old=data.mindCorpusAnnotations.find(x=>x.sourceKey===sourceKey);const next={sourceKey,ai,updatedAt:new Date().toISOString()};if(old)Object.assign(old,next);else data.mindCorpusAnnotations.push(next);});}
 function search(query,{limit=12,types=null}={}){const terms=[...new Set(str(query).toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>1))];const docs=records().filter(r=>!types||types.includes(r.sourceType));const avg=Math.max(1,docs.reduce((n,r)=>n+str(r.content).length,0)/Math.max(1,docs.length));const scored=docs.map(r=>{const fields=[{text:r.title,w:3.4},{text:[...(r.tags||[]),...(r.ai?.tags||[]),...(r.ai?.entities||[])].join(' '),w:2.8},{text:r.ai?.summary||'',w:2.0},{text:r.content,w:1.0},{text:r.source,w:.3}];const length=Math.max(1,str(r.content).length);let score=0;for(const term of terms){let best=0;for(const f of fields){const hay=str(f.text).toLocaleLowerCase(),tf=hay.split(term).length-1;if(tf){const norm=tf*2.2/(tf+1.2*(.25+.75*length/avg));best+=f.w*norm;}}score+=best;}const phrase=str(query).trim().toLocaleLowerCase();const title=str(r.title).toLocaleLowerCase();if(phrase.length>3&&title.includes(phrase))score+=5;const date=Date.parse(r.date||'');if(date&&!Number.isNaN(date))score+=Math.max(0,Math.min(.4,(date-Date.now()+31536000000)/31536000000));return {...r,score};});return scored.filter(r=>!terms.length||r.score>0).sort((a,b)=>b.score-a.score||str(b.date).localeCompare(str(a.date))).slice(0,limit);}
 function context(query,{limit=12,chars=1800}={}){return search(query,{limit}).map(r=>({id:r.id,sourceKey:r.sourceKey,sourceType:r.sourceType,title:r.title,date:r.date,source:r.source,content:r.content.slice(0,chars),tags:r.tags,summary:r.ai?.summary||'',derivedTags:r.ai?.tags||[]}));}
 const normRef=v=>String(v??'').trim().toLocaleLowerCase();
 const REF_FIELD=/(?:dream|experiment|lifeevent|media|hypothesis|knowledgeentry|project|source|record|entity|related|reference|claim|course|chain|scenario|idea).*(?:id|ids|key|keys)$|^(?:id|ids|key|keys|dreamIds|sourceKeys|references|relatedTo|relatedIds|fromId|toId|from|to)$/i;
 function references(record){const out=new Set(),walk=(v,k='')=>{if(Array.isArray(v)){v.forEach(x=>walk(x,k));return;}if(v&&typeof v==='object'){Object.entries(v).forEach(([key,x])=>walk(x,key));return;}if(REF_FIELD.test(k)&&v!=null&&(typeof v==='string'||typeof v==='number'))out.add(normRef(v));};walk(record?.raw||{});return [...out];}
 function labels(record){return [...new Set([...(record?.tags||[]),...(record?.ai?.tags||[]),...(record?.ai?.entities||[]).map(x=>typeof x==='string'?x:x?.name).filter(Boolean)].map(normRef).filter(Boolean))];}
 function buildLinks(input=records(),{minSharedTags=2,maxTagFrequency=250}={}){
  const rs=Array.isArray(input)?input:[],byIdentifier=new Map(),refsByIndex=[],tagOwners=new Map(),pairs=new Map();
  const add=(map,key,value)=>{if(!key)return;let a=map.get(key);if(!a)map.set(key,a=[]);a.push(value);};
  rs.forEach((r,i)=>{[r.id,r.sourceId,r.sourceKey].filter(Boolean).forEach(v=>add(byIdentifier,normRef(v),i));});
  rs.forEach((r,i)=>{refsByIndex[i]=references(r);for(const tag of labels(r))add(tagOwners,tag,i);});
  const link=(i,j,kind)=>{if(i===j)return;const a=Math.min(i,j),b=Math.max(i,j),key=a+':'+b;let v=pairs.get(key);if(!v)pairs.set(key,v={a,b,kinds:new Set()});v.kinds.add(kind);};
  refsByIndex.forEach((refs,i)=>refs.forEach(ref=>(byIdentifier.get(ref)||[]).forEach(j=>link(i,j,'reference'))));
  // Very common labels create low-information cliques. Skip only those semantic candidates; explicit references remain unbounded.
  tagOwners.forEach((owners)=>{const unique=[...new Set(owners)];if(unique.length>maxTagFrequency)return;for(let x=0;x<unique.length;x++)for(let y=x+1;y<unique.length;y++)link(unique[x],unique[y],'tag');});
  const out=[];pairs.forEach(v=>{const shared=new Set(labels(rs[v.a]));const common=labels(rs[v.b]).filter(x=>shared.has(x));if(v.kinds.has('reference')||new Set(common).size>=minSharedTags)out.push({a:rs[v.a],b:rs[v.b],kind:[...v.kinds],sharedTags:[...new Set(common)]});});return out;
 }
 function stats(){const rs=records();return {records:rs.length,sources:new Set(rs.map(x=>x.sourceType)).size,topics:new Set(rs.flatMap(x=>[...x.tags,...(x.ai?.tags||[])])).size,annotated:rs.filter(x=>x.ai?.updatedAt).length};}
 return {collections:COLLECTIONS.map(x=>({...x})),records,get,search,context,saveAnnotation,stats,buildLinks,references,labels};
})();
