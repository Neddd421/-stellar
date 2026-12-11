const fs=require('fs'),path=require('path');const root=path.resolve(__dirname);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),app=read('app.js'),db=read('db.js'),mc=read('mindcorpus.js'),viz=read('mindcorpus-viz.js'),sw=read('service-worker.js');
const checks={
 'MindCorpus nav replaces old map':html.includes('data-view="mindcorpus"')&&!html.includes('data-view="map3d"'),
 'MindCorpus route registered':app.includes("R.register('mindcorpus'")&&!app.includes("R.register('map3d'"),
 'new corpus store migrated':db.includes('mindCorpusEntries')&&db.includes('mindCorpusAnnotations')&&db.includes('schemaVersion: 41'),
 '3D brain renderer loaded':html.includes('mindcorpus-viz.js')&&viz.includes('new THREE.WebGLRenderer'),
 'manual records and file import':mc.includes('function importFiles')&&mc.includes('function editor'),
 'ChatGPT export parser':mc.includes('function parseChatGPT')&&mc.includes('conversations'),
 'original and derived data separated':mc.includes('sourceIds:[r.id]')&&mc.includes('versions:old?.versions||[]'),
 'local AI organization and corpus Q&A':mc.includes('function organize')&&mc.includes('function ask')&&mc.includes('DREAMSCAPE_LOCAL_AI.generate'),
 'existing dreams retained as read-only sources':mc.includes('readOnly:true')&&mc.includes("sourceType:'dream'"),
 'service worker caches new files':sw.includes('mindcorpus.js')&&sw.includes('mindcorpus-viz.js')&&sw.includes('mindcorpus-core.js')&&sw.includes('stellar-v4-6')
};
for(const [k,v] of Object.entries(checks))console.log((v?'PASS ':'FAIL ')+k);
if(Object.values(checks).some(v=>!v))process.exit(1);
