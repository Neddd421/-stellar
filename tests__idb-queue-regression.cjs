const fs=require('fs'),vm=require('vm'),path=require('path');const root=path.resolve(__dirname);
class Names extends Array{contains(x){return this.includes(x)}}
const stores=new Map();let failNext=true;
const db={name:'stellar_v2',version:8,objectStoreNames:new Names(),createObjectStore(name){this.objectStoreNames.push(name);stores.set(name,new Map());},transaction(names){
  const operations=[];const tx={error:new Error('synthetic transaction abort'),objectStore(name){if(!stores.has(name))throw new Error('Missing store '+name);return {
    clear:()=>operations.push({type:'clear',name}),
    put:value=>operations.push({type:'put',name,key:value.id??value.key,value}),
    delete:key=>operations.push({type:'delete',name,key})
  };}};
  setTimeout(()=>{if(failNext){failNext=false;tx.onabort?.();tx.onerror?.();return;}
    // Apply staged operations only on commit, matching IndexedDB's transaction rollback semantics.
    for(const op of operations){const store=stores.get(op.name);if(op.type==='clear')store.clear();else if(op.type==='put')store.set(op.key,op.value);else if(op.type==='delete')store.delete(op.key);}
    tx.oncomplete?.();
  },0);return tx;
}};
const idb={open(){const req={};setTimeout(()=>{req.result=db;if(!db.objectStoreNames.length)req.onupgradeneeded?.();req.onsuccess?.();},0);return req;}};
const c={console,Promise,JSON,Date,Error,Map,Set,Array,Object,String,Number,Math,window:{indexedDB:idb},indexedDB:idb,S:{core:{events:{emit(){}}}}};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(root,'infrastructure-idb.js'),'utf8'),c);
(async()=>{
  const data={dreams:[{id:'one'}]};let failed=false;try{await c.S.infrastructure.idb.persist(data)}catch(_){failed=true;}
  if(!failed)throw Error('Fault injection did not fail first persistence');
  if(stores.get('dreams').size!==0)throw Error('Aborted transaction leaked partial writes');
  await c.S.infrastructure.idb.persist({...data,dreams:[{id:'two'}]});
  if(stores.get('dreams').get('two')?.id!=='two')throw Error('Persistence queue did not recover after rejection');
  failNext=true;failed=false;try{await c.S.infrastructure.idb.replaceBackupAtomically({dreams:[{id:'failed-restore'}]},[{id:'bad-media',blob:'partial'}],[])}catch(_){failed=true;}
  if(!failed||!stores.get('dreams').has('two')||stores.get('mediaBlobs').size!==0)throw Error('Aborted backup restore did not roll back every staged store');
  await c.S.infrastructure.idb.replaceBackupAtomically({dreams:[{id:'restored'}]},[{id:'media1',blob:'binary'}],[{id:'snap1',records:[]}]);
  if(stores.get('dreams').get('restored')?.id!=='restored'||stores.get('mediaBlobs').get('media1')?.blob!=='binary'||stores.get('memorySnapshots').get('snap1')?.id!=='snap1')throw Error('Atomic backup restore did not populate all stores');
  console.log('IndexedDB queue/restore regression PASS: staged mock rolls back aborts, queue recovers, and full restore commits in one transaction (browser IDB still unverified)');
})().catch(e=>{console.error(e);process.exit(1)});
