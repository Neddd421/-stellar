/** Domain repositories. Existing screens keep using S.store; new code uses explicit repositories. */
window.S=window.S||{}; S.domain=S.domain||{};
S.domain.repositories=(()=>{
 const collection=name=>({
  all:()=>((S.store.data()||{})[name]||[]).slice(),
  get:id=>((S.store.data()||{})[name]||[]).find(x=>String(x.id)===String(id))||null,
  put:value=>{if(!value||typeof value!=='object')throw new TypeError('Record must be an object');S.store.updateData(d=>{d[name]=d[name]||[];const i=d[name].findIndex(x=>String(x.id)===String(value.id));if(i<0)d[name].unshift(value);else d[name][i]={...d[name][i],...value};});return value;},
  remove:id=>{let removed=false;S.store.updateData(d=>{d[name]=(d[name]||[]).filter(x=>{const keep=String(x.id)!==String(id);if(!keep)removed=true;return keep})});return removed;}
 });
 const names=['dreams','mindCorpusEntries','mindCorpusAnnotations','nexusMemorySnapshots','nexusIdeas','nexusProjects','nexusAgentReports','nexusBriefings','nexusScenarios','sleepLogs','knowledgeEntries','lifeEvents','multimodalEntries','evidenceClaims','savedResearchQueries','researchNotes','hypotheses','experiments','experimentLogs','chains','media','myCourses','stellaChats'];
 const api={};names.forEach(n=>api[n]=collection(n));
 return api;
})();
