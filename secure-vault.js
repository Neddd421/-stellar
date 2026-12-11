/* Optional full local-data encryption for STELLAR's structured database and media blobs. */
(() => {
  'use strict';
  window.S=window.S||{};const META='stellar_secure_vault_meta',ITERATIONS=310000;
  let key=null,queue=Promise.resolve();
  const enc=new TextEncoder(),dec=new TextDecoder();
  const b64=a=>{const bytes=new Uint8Array(a);let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const meta=()=>{try{return JSON.parse(localStorage.getItem(META)||'null')}catch(_){return null}};
  const enabled=()=>!!meta()?.enabled;
  async function derive(pass,salt){const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
  async function encryptBytes(bytes){if(!key)throw new Error('Vault locked');const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);return {iv:b64(iv),data:cipher};}
  async function decryptBytes(payload){if(!key)throw new Error('Vault locked');return crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(payload.iv)},key,payload.data);}
  async function encryptData(data){const payload=await encryptBytes(enc.encode(JSON.stringify(data)));return {iv:payload.iv,data:payload.data};}
  async function decryptData(payload){return JSON.parse(dec.decode(await decryptBytes(payload)));}
  async function persist(data){if(!enabled()||!key)throw new Error('Vault is not unlocked');const copy=JSON.stringify(data);queue=queue.catch(()=>{}).then(async()=>{const payload=await encryptData(JSON.parse(copy));await S.infrastructure.idb.saveSecure(payload);});return queue;}
  async function finishMigration(){
    await S.infrastructure.idb.transformMediaBlobs('encrypt');
    await S.infrastructure.idb.transformMemorySnapshots('encrypt');
    await S.infrastructure.idb.clearPlainData();
    localStorage.removeItem(S.db.KEY);
    localStorage.removeItem('stellar_journal_draft_v1');
    const check=await S.infrastructure.idb.verifyVaultState();
    const localPlain=[S.db.KEY,'stellar_journal_draft_v1'].filter(name=>localStorage.getItem(name)!==null);
    if(!check.safe||localPlain.length)throw new Error('Проверка обнаружила открытые копии: '+[...check.plain.map(x=>x.store+' ('+x.count+')'),...localPlain].join(', '));
    const m=meta();if(m){m.migrationState='complete';m.verifiedAt=new Date().toISOString();localStorage.setItem(META,JSON.stringify(m));}
    return check;
  }
  async function enable(pass,confirmPass,data){
    if(!window.isSecureContext||!crypto?.subtle)throw new Error('Для шифрования нужен защищённый контекст HTTPS/localhost и WebCrypto.');
    if(!S.infrastructure?.idb)throw new Error('IndexedDB недоступна; безопасный режим не включён.');
    if(String(pass||'').length<12)throw new Error('Пароль должен содержать не менее 12 символов.');
    if(pass!==confirmPass)throw new Error('Пароли не совпадают.');
    if(enabled())throw new Error('Защищённое хранилище уже включено.');
    // Preserve a recoverable plaintext snapshot until encrypted data has been committed.
    await S.infrastructure.idb.persist(data);
    const salt=crypto.getRandomValues(new Uint8Array(16)),nextKey=await derive(pass,salt),iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},nextKey,enc.encode(JSON.stringify(data)));
    await S.infrastructure.idb.saveSecure({iv:b64(iv),data:cipher});
    await S.infrastructure.idb.setVaultMode('enabled');
    key=nextKey;
    localStorage.setItem(META,JSON.stringify({enabled:true,version:1,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt:b64(salt),enabledAt:new Date().toISOString(),migrationState:'in_progress'}));
    try{
      const media=await S.infrastructure.idb.transformMediaBlobs('encrypt');
      await S.infrastructure.idb.transformMemorySnapshots('encrypt');
      await S.infrastructure.idb.clearPlainData();
      localStorage.removeItem(S.db.KEY);localStorage.removeItem('stellar_journal_draft_v1');
      const check=await S.infrastructure.idb.verifyVaultState(),localPlain=[S.db.KEY,'stellar_journal_draft_v1'].filter(name=>localStorage.getItem(name)!==null);
      if(!check.safe||localPlain.length)throw new Error('Обнаружены незашифрованные копии: '+[...check.plain.map(x=>x.store+' ('+x.count+')'),...localPlain].join(', '));
      const m=meta();m.migrationState='complete';m.verifiedAt=new Date().toISOString();localStorage.setItem(META,JSON.stringify(m));
      return {mediaCount:typeof media==='number'?media:(media?.count||0)};
    }catch(error){
      // Never roll back the key or claim the vault is disabled after the encrypted commit.
      // The next successful unlock resumes this idempotent migration.
      throw new Error('Шифротекст сохранён; очистка/проверка не завершена. Vault оставлен в режиме восстановления. Разблокируйте его повторно после перезапуска. '+error.message);
    }
  }
  async function unlock(){const m=meta();if(!m?.enabled)throw new Error('Vault is not enabled');if(await S.infrastructure.idb.getVaultMode()==='disabled'){localStorage.removeItem(META);const recovered=await S.infrastructure.idb.hydrate();if(!recovered)throw new Error('Vault отключён, но восстановленная база не найдена.');return S.db.migrate(recovered);}return new Promise((resolve,reject)=>{
    const overlay=document.createElement('div');overlay.className='nx-vault-lock';overlay.innerHTML=`<div class="nx-vault-lock-card"><div class="nx-vault-lock-mark">✧</div><h2>STELLAR Private Vault</h2><p>Данные зашифрованы на этом устройстве. Введите пароль, чтобы открыть личное хранилище.</p><label>Пароль<input id="nxVaultUnlockPass" type="password" autocomplete="current-password" autofocus></label><div id="nxVaultUnlockError" role="alert"></div><button id="nxVaultUnlockBtn" class="btn btn-primary">Разблокировать</button><small>Пароль не отправляется на сервер и не хранится приложением. Если он утерян, восстановить данные невозможно.</small></div>`;document.body.appendChild(overlay);const input=overlay.querySelector('#nxVaultUnlockPass'),error=overlay.querySelector('#nxVaultUnlockError'),btn=overlay.querySelector('#nxVaultUnlockBtn');const run=async()=>{btn.disabled=true;error.textContent='Проверка ключа…';try{const nextKey=await derive(input.value,unb64(m.salt)),row=await S.infrastructure.idb.loadSecure();if(!row?.payload)throw new Error('Зашифрованная база не найдена.');const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(row.payload.iv)},nextKey,row.payload.data),data=S.db.migrate(JSON.parse(dec.decode(plain)));key=nextKey;await finishMigration();overlay.remove();resolve(data);}catch(e){key=null;error.textContent='Не удалось открыть хранилище или завершить безопасную миграцию: '+e.message;input.select();btn.disabled=false;}};btn.addEventListener('click',run);input.addEventListener('keydown',e=>{if(e.key==='Enter')run()});input.focus();
  });}
  async function disable(pass){
    const m=meta();if(!m?.enabled)throw new Error('Vault is not enabled');
    if(m.migrationState!=='complete')throw new Error('Сначала завершите и проверьте миграцию Private Vault.');
    const nextKey=await derive(pass,unb64(m.salt)),row=await S.infrastructure.idb.loadSecure();
    if(!row?.payload)throw new Error('Encrypted database not found');
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(row.payload.iv)},nextKey,row.payload.data),data=S.db.migrate(JSON.parse(dec.decode(plain)));
    key=nextKey;
    try{
      // Decrypt into memory only. Do not write plaintext until a single IDB transaction
      // can replace every encrypted store and mark the vault as disabled atomically.
      const media=await S.infrastructure.idb.exportMediaBlobs();
      const snapshots=await S.infrastructure.idb.exportMemorySnapshots();
      await S.infrastructure.idb.disableVaultAtomically(data,media,snapshots);
      // If the tab crashes before this removal, unlock() detects the IDB commit marker.
      localStorage.removeItem(META);
      S.db.save(data);
      key=null;
      return data;
    }catch(error){
      // No plaintext commit has happened if the atomic transaction rejects.
      key=null;
      throw new Error('Отключение Vault не завершено; зашифрованные данные сохранены. Повторите попытку. '+error.message);
    }
  }
  async function lock(){await queue.catch(()=>{});key=null;location.reload();}

  S.vault={enabled,isUnlocked:()=>!!key,isVerified:()=>!!meta()?.enabled&&meta()?.migrationState==='complete',resumeMigration:async()=>{if(!enabled()||!key)throw new Error('Сначала разблокируйте Vault.');await finishMigration();return true;},enable,unlock,disable,lock,persist,encryptBytes,decryptBytes};
})();
