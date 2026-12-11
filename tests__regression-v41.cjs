const fs=require('fs'),vm=require('vm'),path=require('path');const root=path.resolve(__dirname);
const utils={uid:()=> 'generated',splitList:v=>Array.isArray(v)?v:String(v||'').split(',').filter(Boolean),toast:()=>{}};
const c={console,Date,JSON,Object,Array,String,Number,Math,RegExp,Map,Set,Error,TypeError};c.window=c;c.S={utils};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(root,'db.js'),'utf8'),c);
const migrated=c.S.db.migrate({nexusIdeas:{bad:true},nexusProjects:'bad',nexusAgentReports:null,nexusScenarios:42,nexusBriefings:{}});for(const k of ['nexusIdeas','nexusProjects','nexusAgentReports','nexusScenarios','nexusBriefings','nexusMemorySnapshots'])if(!Array.isArray(migrated[k]))throw Error('Migration did not normalize '+k);
const data={mindCorpusEntries:Array.from({length:4000},(_,i)=>({id:'m'+i,title:'Record '+i,content:'Content '+i})),mindCorpusAnnotations:Array.from({length:4000},(_,i)=>({sourceKey:'manual:m'+i,ai:{summary:'summary '+i}}))};
c.S.store={data:()=>data,updateData:fn=>fn(data)};vm.runInContext(fs.readFileSync(path.join(root,'mindcorpus-core.js'),'utf8'),c);
const t=Date.now(),records=c.S.memory.corpus.records(),elapsed=Date.now()-t;if(records.length!==4000)throw Error('Corpus records lost');if(records[3999].ai?.summary!=='summary 3999')throw Error('AI annotations not joined');if(elapsed>5000)throw Error('Corpus normalization unexpectedly slow: '+elapsed+'ms');
console.log('STELLAR v4.1 regression PASS: NEXUS migration normalization + 4k annotation corpus ('+elapsed+'ms)');
