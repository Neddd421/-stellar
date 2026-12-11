/** Import validation, backup integrity, and client-side security helpers. */
window.S=window.S||{}; S.security=(()=>{
 const MAX_IMPORT=100*1024*1024;
 function validateArchive(data){
  const errors=[],warnings=[];
  if(!data||typeof data!=='object'||Array.isArray(data))errors.push('Корень архива должен быть объектом');
  if(errors.length)return {valid:false,errors,warnings};
  ['dreams','mindCorpusEntries','mindCorpusAnnotations','nexusMemorySnapshots','nexusIdeas','nexusProjects','nexusAgentReports','nexusBriefings','nexusScenarios','sleepLogs','researchNotes','evidenceClaims','knowledgeEntries','lifeEvents','multimodalEntries','savedResearchQueries','hypotheses','experiments','experimentLogs','chains','media','myCourses','stellaChats'].forEach(k=>{if(data[k]!=null&&!Array.isArray(data[k]))errors.push(k+' должен быть массивом')});
  const ids=new Set();(data.dreams||[]).forEach((d,i)=>{if(!d||typeof d!=='object')errors.push('Некорректная запись dreams['+i+']');else if(d.id&&ids.has(String(d.id)))warnings.push('Повторяющийся ID сна: '+d.id);else if(d.id)ids.add(String(d.id));if(d.description&&String(d.description).length>2e6)warnings.push('Очень длинное описание сна: '+(d.id||i))});
  if(Number(data.schemaVersion||0)>41)warnings.push('Архив создан более новой версией приложения');
  return {valid:errors.length===0,errors,warnings,counts:{dreams:(data.dreams||[]).length,collections:23}};
 }
 async function digest(data){const raw=new TextEncoder().encode(JSON.stringify(data));if(typeof crypto==='undefined'||!crypto.subtle)return null;const hash=await crypto.subtle.digest('SHA-256',raw);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 function safeText(value,max=100000){return String(value??'').slice(0,max)}
 function redactSettings(settings){const s={...(settings||{})};['apiKey','stellaApiKey','openaiApiKey','token','authorization'].forEach(k=>delete s[k]);return s}
 function sanitizeForExport(data){
  const copy=JSON.parse(JSON.stringify(data||{}));
  if(copy.settings)copy.settings=redactSettings(copy.settings);
  delete copy._idbUpdatedAt;
  return copy;
 }
 return {validateArchive,digest,safeText,redactSettings,sanitizeForExport,MAX_IMPORT};
})();
