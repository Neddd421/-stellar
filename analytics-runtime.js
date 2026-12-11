/** Worker-backed analytics with deterministic synchronous fallback. */
window.S=window.S||{}; S.analytics=S.analytics||{};
S.analytics.runtime=(()=>{
 let worker=null,seq=0;const pending=new Map();
 function start(){if(worker||!window.Worker)return;try{worker=new Worker('./analytics-worker.js');worker.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);e.data.ok?p.resolve(e.data.result):p.reject(new Error(e.data.error))};worker.onerror=()=>{worker?.terminate();worker=null;pending.forEach(p=>p.reject(new Error('Analytics worker failed')));pending.clear()}}catch(_){worker=null}}
 function run(task,payload,fallback){start();if(!worker)return Promise.resolve().then(fallback);const id=++seq;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});worker.postMessage({id,task,payload})})}
 return {run,terminate(){worker?.terminate();worker=null;pending.clear()}};
})();
