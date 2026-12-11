const fs=require('fs'),path=require('path'),root=path.resolve(__dirname);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ai=read('dreamscape-local-ai.js'),dream=read('dreamsim.js'),stella=read('stella.js'),db=read('db.js'),html=read('index.html'),sw=read('service-worker.js');
const checks={
 'WebLLM runtime loader configured (bundle must be supplied separately)':ai.includes('@mlc-ai/web-llm@0.2.87')&&ai.includes('./vendor/web-llm/index.js'),
 'Qwen3 1.7B model available':ai.includes('Qwen3-1.7B-q4f16_1-MLC'),
 'Qwen3 0.6B fallback available':ai.includes('Qwen3-0.6B-q4f16_1-MLC'),
 'WebGPU capability check':ai.includes('navigator.gpu'),
 'model progress callback':ai.includes('initProgressCallback'),
 'structured JSON mode':ai.includes("options.response_format = { type: 'json_object' }"),
 'dream generation uses local browser runtime':dream.includes('api.generate({model,system,prompt'),
 'scene graph tracks local/cloud provider':(dream.includes("providerUsed='webllm-local'")||dream.includes("providerUsed='embedded-js'")||dream.includes('embedded-js-fallback'))&&(dream.includes('providerUsed=result.provider')||dream.includes('embedded')),
 'settings include model loading and WebGPU test':stella.includes('loadDreamscapeLocalAI')&&stella.includes('Проверить WebGPU'),
 'legacy provider choice preserved':db.includes("if (!Object.hasOwn(savedSettings, 'dreamscapeAIProvider')) d.settings.dreamscapeAIProvider = 'embedded'"),
 'architecture version 4.6':db.includes("architectureVersion = '4.6.0'"),
 'runtime loaded by PWA':html.includes('dreamscape-local-ai.js'),
 'service worker cache bumped':sw.includes('stellar-v4-6')&&sw.includes('dreamscape-local-ai.js')&&sw.includes('dreamscape-schema.js'),
 'no active Ollama endpoint':!dream.includes('/api/chat')&&!stella.includes('/api/tags')
};
let failed=0;for(const [name,ok] of Object.entries(checks)){console.log((ok?'PASS':'FAIL')+' '+name);if(!ok)failed++;}if(failed)process.exit(1);
