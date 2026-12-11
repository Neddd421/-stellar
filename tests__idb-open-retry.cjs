const fs=require('fs'),vm=require('vm'),path=require('path');const root=path.resolve(__dirname);
class Names extends Array{contains(x){return this.includes(x)}}
const db={name:'stellar_v2',version:8,objectStoreNames:new Names(),close(){}};let opens=0;
const idb={open(){opens++;const req={};setTimeout(()=>{if(opens===1){req.error=new Error('synthetic transient open failure');req.onerror?.();return;}req.result=db;req.onsuccess?.();},0);return req;}};
const c={console,Promise,JSON,Date,Error,Map,Set,Array,Object,String,Number,Math,window:{indexedDB:idb},indexedDB:idb,S:{core:{events:{emit(){}}}}};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(root,'infrastructure-idb.js'),'utf8'),c);
(async()=>{const first=await c.S.infrastructure.idb.status();if(first.available)throw Error('First open should fail');const second=await c.S.infrastructure.idb.status();if(!second.available||opens!==2)throw Error('Rejected open promise was cached; expected a second indexedDB.open()');console.log('IndexedDB open retry PASS: transient first rejection does not poison later opens');})().catch(e=>{console.error(e);process.exit(1)});
