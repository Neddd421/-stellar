/** Typed application event bus. Modular-monolith boundary; events are observable, never authoritative state. */
window.S = window.S || {};
S.core = S.core || {};
S.core.events = (() => {
  const listeners = new Map();
  const history = [];
  const allowed = new Set([
    'dream:created','dream:updated','dream:deleted','data:imported','data:migrated',
    'sleep:logged','experiment:updated','hypothesis:updated','settings:updated',
    'analytics:invalidated','persistence:saved','persistence:error','ai:completed'
  ]);
  function on(type, handler, options={}) {
    if (typeof handler !== 'function') throw new TypeError('Event handler must be a function');
    if (!listeners.has(type)) listeners.set(type,new Set());
    listeners.get(type).add(handler);
    if (options.signal) options.signal.addEventListener('abort',()=>off(type,handler),{once:true});
    return () => off(type,handler);
  }
  function off(type,handler) { listeners.get(type)?.delete(handler); }
  function emit(type, detail={}) {
    if (!allowed.has(type) && !type.includes(':')) throw new Error('Invalid event type');
    const event=Object.freeze({type,detail,at:new Date().toISOString(),id:'evt_'+Math.random().toString(36).slice(2)});
    history.push(event); if(history.length>300) history.shift();
    (listeners.get(type)||[]).forEach(fn=>{try{fn(event)}catch(e){console.error('[STELLAR event]',type,e)}});
    (listeners.get('*')||[]).forEach(fn=>{try{fn(event)}catch(e){console.error('[STELLAR event]',e)}});
    return event;
  }
  return {on,off,emit,history:()=>history.slice(),clear:()=>{listeners.clear();history.length=0}};
})();
