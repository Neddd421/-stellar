/** IndexedDB persistence with a lossless legacy localStorage bridge. */
window.S=window.S||{}; S.infrastructure=S.infrastructure||{};
S.infrastructure.idb=(()=>{
 const DB='stellar_v2', VERSION=8, SNAP='application';
 const stores=['dreams','mindCorpusEntries','mindCorpusAnnotations','nexusMemorySnapshots','nexusIdeas','nexusProjects','nexusAgentReports','nexusBriefings','nexusScenarios','sleepLogs','researchNotes','evidenceClaims','knowledgeEntries','lifeEvents','multimodalEntries','savedResearchQueries','hypotheses','experiments','experimentLogs','chains','media','myCourses','stellaChats','scenes','entities','relationships','aiHistory','research'];
 let dbPromise=null, writeQueue=Promise.resolve();
 function open(){
  if(!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB недоступна'));
  if(dbPromise) return dbPromise;
  dbPromise=new Promise((resolve,reject)=>{
   const req=indexedDB.open(DB,VERSION);
   req.onupgradeneeded=()=>{
    const d=req.result;
    if(!d.objectStoreNames.contains('snapshots')) d.createObjectStore('snapshots',{keyPath:'id'});
    stores.forEach(n=>{if(!d.objectStoreNames.contains(n)) d.createObjectStore(n,{keyPath:'id'});});
    if(!d.objectStoreNames.contains('meta')) d.createObjectStore('meta',{keyPath:'key'});
    if(!d.objectStoreNames.contains('mediaBlobs')) d.createObjectStore('mediaBlobs',{keyPath:'id'});
    if(!d.objectStoreNames.contains('secureVault')) d.createObjectStore('secureVault',{keyPath:'id'});
    if(!d.objectStoreNames.contains('memorySnapshots')) d.createObjectStore('memorySnapshots',{keyPath:'id'});
   };
   req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();if(dbPromise)dbPromise=null;};resolve(db);};
   req.onerror=()=>{if(dbPromise)dbPromise=null;reject(req.error||new Error('IndexedDB open failed'));};
   req.onblocked=()=>console.warn('STELLAR DB upgrade blocked by another tab');
  });
  return dbPromise;
 }
 function request(req){return new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})}
 function openLegacyIfExists(){
  return new Promise((resolve,reject)=>{
   let created=false,settled=false;const req=indexedDB.open('stellar_v1_media',1);
   req.onupgradeneeded=e=>{if(e.oldVersion===0){created=true;try{req.transaction.abort();}catch(_){}}};
   req.onsuccess=()=>{if(created){req.result.close?.();if(!settled){settled=true;resolve(null);}}else if(!settled){settled=true;resolve(req.result);}};
   req.onerror=()=>{if(created&&!settled){settled=true;resolve(null);}else if(!settled){settled=true;reject(req.error||new Error('Unable to open legacy media database'));}};
  });
 }
 async function hydrate(){
  const d=await open(), tx=d.transaction(['snapshots'],'readonly');
  const row=await request(tx.objectStore('snapshots').get(SNAP));
  if(!row?.data)return null; row.data._idbUpdatedAt=row.updatedAt||null; return row.data;
 }
 function persist(data){
  const copy=JSON.parse(JSON.stringify(data));
  writeQueue=writeQueue.catch(()=>{}).then(async()=>{
   const d=await open(), names=['snapshots',...stores,'meta'];
   await new Promise((resolve,reject)=>{
    const tx=d.transaction(names,'readwrite');
    tx.objectStore('snapshots').put({id:SNAP,data:copy,updatedAt:new Date().toISOString()});
    stores.forEach(n=>{
     const store=tx.objectStore(n); store.clear();
     (Array.isArray(copy[n])?copy[n]:[]).forEach((item,i)=>{
      const row=item&&typeof item==='object'?{...item}:{value:item};
      if(row.id==null) row.id=n+'_'+i;
      store.put(row);
     });
    });
    tx.objectStore('meta').put({key:'schemaVersion',value:41});
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));
   });
   S.core?.events?.emit('persistence:saved',{at:new Date().toISOString()});
  }).catch(err=>{S.core?.events?.emit('persistence:error',{message:err.message});throw err});
  return writeQueue;
 }
 async function putMediaBlob(record){
  if(S.vault?.enabled?.()&&record?.blob){const bytes=await record.blob.arrayBuffer();const encrypted=await S.vault.encryptBytes(bytes);record={...record,blob:undefined,encryptedBlob:encrypted,encrypted:true};}
  const d=await open(); await new Promise((resolve,reject)=>{const tx=d.transaction(['mediaBlobs'],'readwrite');tx.objectStore('mediaBlobs').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
 }
 async function getMediaBlob(id){
  const d=await open(),found=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').get(id));
  if(found){if(found.encrypted&&found.encryptedBlob){const bytes=await S.vault.decryptBytes(found.encryptedBlob);return {...found,blob:new Blob([bytes])};}return found;}
  // One-way lazy migration from the v1 media database; old records remain untouched.
  try{
   const legacy=await openLegacyIfExists();
   if(!legacy.objectStoreNames.contains('blobs'))return null;
   const rec=await request(legacy.transaction(['blobs'],'readonly').objectStore('blobs').get(id));
   if(rec){await putMediaBlob(rec);if(S.vault?.enabled?.()){try{const tx=legacy.transaction(['blobs'],'readwrite');tx.objectStore('blobs').delete(id);}catch(_){}}return rec}
  }catch(error){console.warn('Legacy media lookup failed',error)}
  return null;
 }
 async function deleteMediaBlob(id){
  const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['mediaBlobs'],'readwrite');tx.objectStore('mediaBlobs').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
  try{const old=await openLegacyIfExists();if(old){if(old.objectStoreNames.contains('blobs'))await new Promise((resolve,reject)=>{const tx=old.transaction(['blobs'],'readwrite');tx.objectStore('blobs').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});old.close?.();}}catch(error){console.warn('Legacy media delete failed',error);}
 }
 async function clearAll(){const d=await open();const names=[...d.objectStoreNames];await new Promise((resolve,reject)=>{const tx=d.transaction(names,'readwrite');names.forEach(n=>tx.objectStore(n).clear());tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('IndexedDB clear aborted'));});return true;}
 async function status(){try{const d=await open();return {available:true,name:d.name,version:d.version,stores:[...d.objectStoreNames]}}catch(e){return {available:false,error:e.message}}}
 async function saveSecure(payload){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['secureVault'],'readwrite');tx.objectStore('secureVault').put({id:'application',payload,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Secure vault write aborted'));});}
 async function loadSecure(){const d=await open();return request(d.transaction(['secureVault'],'readonly').objectStore('secureVault').get('application'));}
 async function clearSecure(){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['secureVault'],'readwrite');tx.objectStore('secureVault').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
 async function clearPlainData(){const d=await open(),names=['snapshots',...stores,'meta','memorySnapshots'];await new Promise((resolve,reject)=>{const tx=d.transaction(names,'readwrite');names.forEach(n=>tx.objectStore(n).clear());tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Plain data purge aborted'));});}

 async function verifyVaultState(){
  const d=await open(),plain=[];
  const names=['snapshots',...stores,'meta','memorySnapshots'];
  for(const name of names){const count=await request(d.transaction([name],'readonly').objectStore(name).count());if(count)plain.push({store:name,count});}
  const media=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').getAll());
  const unencrypted=media.filter(x=>!x.encrypted||!x.encryptedBlob||x.blob);
  if(unencrypted.length)plain.push({store:'mediaBlobs',count:unencrypted.length});
  let legacy=null;
  try{legacy=await openLegacyIfExists();}
  catch(error){if(!/database.*not found|failed to open/i.test(error.message||''))throw error;}
  if(legacy){try{if(legacy.objectStoreNames.contains('blobs')){const count=await request(legacy.transaction(['blobs'],'readonly').objectStore('blobs').count());if(count)plain.push({store:'stellar_v1_media.blobs',count});}}finally{legacy.close?.();}}
  return {safe:plain.length===0,plain};
 }
 async function transformMediaBlobs(mode){
  const d=await open(),rows=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').getAll());
  let transformed=0;
  for(const row of rows){
   if(mode==='encrypt'&&!row.encrypted&&row.blob){
    const encryptedBlob=await S.vault.encryptBytes(await row.blob.arrayBuffer());
    await putRawMedia({...row,blob:undefined,encryptedBlob,encrypted:true});transformed++;
   }else if(mode==='decrypt'&&row.encrypted&&row.encryptedBlob){
    const bytes=await S.vault.decryptBytes(row.encryptedBlob);
    await putRawMedia({...row,blob:new Blob([bytes]),encryptedBlob:undefined,encrypted:false});transformed++;
   }
  }
  if(mode==='encrypt'){
   let legacy=null;
   try{legacy=await openLegacyIfExists();}
   catch(error){if(!/database.*not found|failed to open/i.test(error.message||''))throw error;}
   if(legacy){
    try{
     if(legacy.objectStoreNames.contains('blobs')){
      const oldRows=await request(legacy.transaction(['blobs'],'readonly').objectStore('blobs').getAll());
      for(const row of oldRows){
       if(!row?.id||!row.blob)throw new Error('Legacy media record is incomplete; refusing to enable Vault.');
       const current=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').get(row.id));
       if(!current?.encrypted){const encryptedBlob=await S.vault.encryptBytes(await row.blob.arrayBuffer());await putRawMedia({...row,blob:undefined,encryptedBlob,encrypted:true});}
       await new Promise((resolve,reject)=>{const tx=legacy.transaction(['blobs'],'readwrite');tx.objectStore('blobs').delete(row.id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Legacy media delete aborted'));});
      }
      const remaining=await request(legacy.transaction(['blobs'],'readonly').objectStore('blobs').count());
      if(remaining!==0)throw new Error('Legacy media store still contains plaintext records.');
     }
    }finally{legacy.close?.();}
   }
   const verify=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').getAll());
   if(verify.some(x=>x.blob||!x.encrypted||!x.encryptedBlob))throw new Error('Media encryption verification failed.');
  }
  return {count:rows.length,transformed};
 }
 async function putRawMedia(row){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['mediaBlobs'],'readwrite');tx.objectStore('mediaBlobs').put(row);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}

 async function saveMemorySnapshot(snapshot){const d=await open();if(S.vault?.enabled?.()){const encrypted=await S.vault.encryptBytes(new TextEncoder().encode(JSON.stringify(snapshot)));await new Promise((resolve,reject)=>{const tx=d.transaction(['secureVault'],'readwrite');tx.objectStore('secureVault').put({id:'memory:'+snapshot.id,payload:encrypted,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}else await new Promise((resolve,reject)=>{const tx=d.transaction(['memorySnapshots'],'readwrite');tx.objectStore('memorySnapshots').put(snapshot);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});return snapshot.id;}
 async function getMemorySnapshot(id){const d=await open();if(S.vault?.enabled?.()){const row=await request(d.transaction(['secureVault'],'readonly').objectStore('secureVault').get('memory:'+id));if(row?.payload){const bytes=await S.vault.decryptBytes(row.payload);return JSON.parse(new TextDecoder().decode(bytes));}}return request(d.transaction(['memorySnapshots'],'readonly').objectStore('memorySnapshots').get(id));}
 async function deleteMemorySnapshot(id){const d=await open();await new Promise((resolve,reject)=>{const names=S.vault?.enabled?.()?['secureVault']:['memorySnapshots'];const tx=d.transaction(names,'readwrite');if(names[0]==='secureVault')tx.objectStore('secureVault').delete('memory:'+id);else tx.objectStore('memorySnapshots').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
 async function exportMemorySnapshots(){const d=await open(),out=[];if(S.vault?.enabled?.()){const rows=await request(d.transaction(['secureVault'],'readonly').objectStore('secureVault').getAll());for(const row of rows.filter(x=>String(x.id).startsWith('memory:'))){const bytes=await S.vault.decryptBytes(row.payload);out.push(JSON.parse(new TextDecoder().decode(bytes)));}}else return request(d.transaction(['memorySnapshots'],'readonly').objectStore('memorySnapshots').getAll());return out;}
 async function replaceMemorySnapshots(items){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['memorySnapshots','secureVault'],'readwrite');tx.objectStore('memorySnapshots').clear();const s=tx.objectStore('secureVault');s.getAll().onsuccess=e=>e.target.result.filter(x=>String(x.id).startsWith('memory:')).forEach(x=>s.delete(x.id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});for(const item of items||[])await saveMemorySnapshot(item);}
 async function transformMemorySnapshots(mode){const d=await open();if(mode==='encrypt'){const rows=await request(d.transaction(['memorySnapshots'],'readonly').objectStore('memorySnapshots').getAll());for(const row of rows){const encrypted=await S.vault.encryptBytes(new TextEncoder().encode(JSON.stringify(row)));await new Promise((resolve,reject)=>{const tx=d.transaction(['secureVault'],'readwrite');tx.objectStore('secureVault').put({id:'memory:'+row.id,payload:encrypted,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}await new Promise((resolve,reject)=>{const tx=d.transaction(['memorySnapshots'],'readwrite');tx.objectStore('memorySnapshots').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});return rows.length;}const rows=await request(d.transaction(['secureVault'],'readonly').objectStore('secureVault').getAll());const selected=rows.filter(x=>String(x.id).startsWith('memory:'));for(const row of selected){const bytes=await S.vault.decryptBytes(row.payload),snapshot=JSON.parse(new TextDecoder().decode(bytes));await new Promise((resolve,reject)=>{const tx=d.transaction(['memorySnapshots'],'readwrite');tx.objectStore('memorySnapshots').put(snapshot);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});await new Promise((resolve,reject)=>{const tx=d.transaction(['secureVault'],'readwrite');tx.objectStore('secureVault').delete(row.id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}return selected.length;}
 async function replaceBackupAtomically(data,mediaRows=[],snapshots=[],secureBundle=null){
  const copy=JSON.parse(JSON.stringify(data||{})),media=Array.isArray(mediaRows)?mediaRows:[],memory=Array.isArray(snapshots)?snapshots:[];
  if(secureBundle?.payload){if(media.some(row=>!row?.id||!row.encryptedBlob||!row.encrypted))throw new Error('Encrypted media row is invalid');if((secureBundle.snapshots||[]).some(row=>!row?.id||!row.payload))throw new Error('Encrypted memory snapshot row is invalid');}
  else{if(media.some(row=>!row?.id||!row.blob))throw new Error('Media row is invalid');if(memory.some(row=>!row?.id))throw new Error('Memory snapshot row is invalid');}
  const d=await open(),names=['snapshots',...stores,'meta','mediaBlobs','memorySnapshots','secureVault'];
  writeQueue=writeQueue.catch(()=>{}).then(()=>new Promise((resolve,reject)=>{
   let tx;try{tx=d.transaction(names,'readwrite');}catch(error){reject(error);return;}
   tx.oncomplete=()=>{S.core?.events?.emit('persistence:saved',{at:new Date().toISOString(),kind:'backup-restore'});resolve(true);};
   tx.onerror=()=>reject(tx.error||new Error('Backup restore transaction failed'));
   tx.onabort=()=>reject(tx.error||new Error('Backup restore transaction aborted'));
   names.forEach(name=>tx.objectStore(name).clear());
   if(secureBundle?.payload){
    tx.objectStore('secureVault').put({id:'application',payload:secureBundle.payload,updatedAt:new Date().toISOString()});
    (secureBundle.snapshots||[]).forEach(row=>tx.objectStore('secureVault').put({id:'memory:'+row.id,payload:row.payload,updatedAt:new Date().toISOString()}));
    media.forEach(row=>tx.objectStore('mediaBlobs').put({...row,blob:undefined}));
   }else{
    tx.objectStore('snapshots').put({id:SNAP,data:copy,updatedAt:new Date().toISOString()});
    stores.forEach(name=>(Array.isArray(copy[name])?copy[name]:[]).forEach((item,i)=>{const row=item&&typeof item==='object'?{...item}:{value:item};if(row.id==null)row.id=name+'_'+i;tx.objectStore(name).put(row);}));
    tx.objectStore('meta').put({key:'schemaVersion',value:41});
    media.forEach(row=>tx.objectStore('mediaBlobs').put(row));
    memory.forEach(row=>tx.objectStore('memorySnapshots').put(row));
   }
  })).catch(error=>{S.core?.events?.emit('persistence:error',{message:error.message});throw error;});
  return writeQueue;
 }
 async function disableVaultAtomically(data,mediaRows=[],snapshots=[]){
  const copy=JSON.parse(JSON.stringify(data||{})),media=Array.isArray(mediaRows)?mediaRows:[],memory=Array.isArray(snapshots)?snapshots:[];
  if(media.some(row=>!row?.id||!row.blob))throw new Error('Decrypted media staging is incomplete');
  if(memory.some(row=>!row?.id))throw new Error('Decrypted memory snapshot staging is incomplete');
  const d=await open(),names=['snapshots',...stores,'meta','mediaBlobs','memorySnapshots','secureVault'];
  await new Promise((resolve,reject)=>{
   let tx;try{tx=d.transaction(names,'readwrite');}catch(e){reject(e);return;}
   tx.onerror=()=>reject(tx.error||new Error('Vault disable transaction failed'));
   tx.onabort=()=>reject(tx.error||new Error('Vault disable transaction aborted'));
   tx.oncomplete=()=>resolve(true);
   names.forEach(name=>tx.objectStore(name).clear());
   tx.objectStore('snapshots').put({id:SNAP,data:copy,updatedAt:new Date().toISOString()});
   stores.forEach(name=>(Array.isArray(copy[name])?copy[name]:[]).forEach((item,i)=>{const row=item&&typeof item==='object'?{...item}:{value:item};if(row.id==null)row.id=name+'_'+i;tx.objectStore(name).put(row);}));
   tx.objectStore('meta').put({key:'schemaVersion',value:41});
   tx.objectStore('meta').put({key:'vaultMode',value:'disabled',updatedAt:new Date().toISOString()});
   media.forEach(row=>tx.objectStore('mediaBlobs').put(row));
   memory.forEach(row=>tx.objectStore('memorySnapshots').put(row));
  });
  S.core?.events?.emit('persistence:saved',{at:new Date().toISOString(),kind:'vault-disable'});
  return true;
 }
 async function getVaultMode(){const d=await open();const row=await request(d.transaction(['meta'],'readonly').objectStore('meta').get('vaultMode'));return row?.value||null;}
 async function setVaultMode(value){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['meta'],'readwrite');tx.objectStore('meta').put({key:'vaultMode',value,updatedAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Vault mode update aborted'));});}
 async function exportMediaBlobs(){
  const d=await open(),rows=await request(d.transaction(['mediaBlobs'],'readonly').objectStore('mediaBlobs').getAll()),out=[],seen=new Set();
  for(const row of rows){const full=await getMediaBlob(row.id);if(full?.blob){out.push({...row,blob:full.blob,encryptedBlob:undefined,encrypted:false});seen.add(String(row.id));}}
  let legacy=null;
  try{legacy=await openLegacyIfExists();}
  catch(error){if(!/database.*not found|failed to open/i.test(error.message||''))throw error;}
  if(legacy){try{if(legacy.objectStoreNames.contains('blobs')){const old=await request(legacy.transaction(['blobs'],'readonly').objectStore('blobs').getAll());for(const row of old){if(seen.has(String(row.id)))continue;if(!row?.blob)throw new Error('Legacy media export encountered an invalid record: '+row?.id);out.push(row);seen.add(String(row.id));}}}finally{legacy.close?.();}}
  return out;
 }
 async function clearMediaBlobs(){const d=await open();await new Promise((resolve,reject)=>{const tx=d.transaction(['mediaBlobs'],'readwrite');tx.objectStore('mediaBlobs').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
 return {open,hydrate,persist,status,clearAll,disableVaultAtomically,getVaultMode,setVaultMode,putMediaBlob,getMediaBlob,deleteMediaBlob,saveSecure,loadSecure,clearSecure,clearPlainData,verifyVaultState,transformMediaBlobs,replaceBackupAtomically,exportMediaBlobs,clearMediaBlobs,saveMemorySnapshot,getMemorySnapshot,deleteMemorySnapshot,exportMemorySnapshots,replaceMemorySnapshots,transformMemorySnapshots,stores:stores.slice()};
})();
