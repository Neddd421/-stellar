const fs=require('fs'),path=require('path');const root=path.resolve(__dirname);const nexus=fs.readFileSync(path.join(root,'nexus.js'),'utf8'),ai=fs.readFileSync(path.join(root,'ai-orchestrator.js'),'utf8'),core=fs.readFileSync(path.join(root,'mindcorpus-core.js'),'utf8'),viz=fs.readFileSync(path.join(root,'mindcorpus-viz.js'),'utf8');
const checks={
 'snapshot fingerprint covers canonical full projection':nexus.includes('canonicalJSON(records)')&&nexus.includes('canonicalJSON(snapshotRecord(old.get(k)))!==canonicalJSON(snapshotRecord(v))')&&nexus.includes('date:x.date')&&nexus.includes('tags:Array.isArray(x.tags)')&&nexus.includes('ai:x.ai'),
 'life graph export contains links and associated records':nexus.includes("format:'STELLAR-LIFE-GRAPH'")&&nexus.includes('links,linkedRecords:[...linked.values()]'),
 'life event editor includes category and tags':/function editEvent\([\s\S]*?const category=prompt\([\s\S]*?const tags=prompt\(/.test(nexus),
 'speech end callback ignores stale recognition instance':nexus.includes('instance.onend=()=>{if(recognition!==instance)return;'),
 'NEXUS graph, MindCorpus 3D and Graph RAG share typed reference registry':core.includes('function references(record)')&&core.includes('function buildLinks(')&&nexus.includes('buildLinks?.(nodes)')&&viz.includes('buildLinks?.(records)')&&ai.includes('corpus?.references?.(seed)')
};for(const [name,ok] of Object.entries(checks)){if(!ok)throw Error('FAIL '+name);console.log('PASS '+name);}console.log('NEXUS audit regression PASS');
