/** STELLAR Knowledge Graph Engine — complete archive graph with provenance. */
window.S = window.S || {}; S.graph = S.graph || {};
S.graph.engine = (() => {
  const TYPE_PRIORITY = { dream: 5, character: 4, location: 4, scene: 3, object: 2, emotion: 2, tag: 1 };
  const text = v => typeof v === 'string' ? v : (v && typeof v === 'object' ? String(v.name || v.title || v.label || '') : String(v || ''));
  const norm = v => text(v).trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  function detailsFor(dream, type, name) {
    const key = type === 'character' ? 'characterDetails' : type === 'location' ? 'locationDetails' : type === 'object' ? 'objectDetails' : '';
    const list = key ? (dream[key] || []) : [];
    return list.find(x => norm(x.name) === norm(name)) || null;
  }
  function entityBag(dream) {
    const bag = [], seen = new Set();
    const push = (type, raw) => {
      const name = text(raw).trim(); if (name.length < 2) return;
      const id = type + ':' + norm(name); if (seen.has(id)) return; seen.add(id);
      bag.push({ id, type, name, details: raw && typeof raw === 'object' ? raw : detailsFor(dream, type, name) });
    };
    (dream.tags || []).forEach(x => push('tag', x));
    (dream.characterDetails || []).forEach(x => push('character', x));
    (dream.characters || []).forEach(x => push('character', x));
    (dream.locationDetails || []).forEach(x => push('location', x));
    (dream.locations || []).forEach(x => push('location', x));
    if (dream.location) push('location', dream.location);
    (dream.emotions || []).forEach(x => push('emotion', x));
    (dream.objectDetails || []).forEach(x => push('object', x));
    (dream.objects || []).forEach(x => push('object', x));
    (dream.scenes || []).forEach(s => {
      if (s.location) push('location', s.location);
      (s.characters || []).forEach(x => push('character', x));
    });
    return bag;
  }
  function collectEntities(dreams) {
    const maps = { tags: {}, characters: {}, locations: {}, emotions: {}, objects: {} };
    const groupOf = { tag: 'tags', character: 'characters', location: 'locations', emotion: 'emotions', object: 'objects' };
    (dreams || []).forEach(d => entityBag(d).forEach(e => {
      const group = groupOf[e.type]; if (!group) return;
      const row = maps[group][e.id] || (maps[group][e.id] = { id:e.id, name:e.name, type:e.type, count:0, dreams:[], details:[] });
      row.count++; if (!row.dreams.includes(d.id)) row.dreams.push(d.id);
      if (e.details && !row.details.some(x => JSON.stringify(x) === JSON.stringify(e.details))) row.details.push(e.details);
    }));
    const toArr = m => Object.values(m).sort((a,b)=>b.count-a.count);
    return { tags:toArr(maps.tags), characters:toArr(maps.characters), locations:toArr(maps.locations), emotions:toArr(maps.emotions), objects:toArr(maps.objects), all:()=>[...toArr(maps.tags),...toArr(maps.characters),...toArr(maps.locations),...toArr(maps.emotions),...toArr(maps.objects)] };
  }
  function build(dreams, options = {}) {
    const list = Array.isArray(dreams) ? dreams : [];
    const maxEntities = Number.isFinite(options.maxEntities) ? Math.max(0, options.maxEntities) : Infinity;
    const nodes = [], links = [], nodeIndex = new Map(), linkIndex = new Map(), adj = new Map();
    const seedPos = id => { let h=2166136261; for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619);} const r=(n)=>{const x=Math.sin((h+n*997)*.000013)*10000;return (x-Math.floor(x)-.5)*34;}; return {x:r(1),y:r(2),z:r(3)}; };
    const addNode = (id,label,type,meta={}) => {
      if (nodeIndex.has(id)) { const n=nodes[nodeIndex.get(id)]; const oldIds=n.dreamIds||[]; const newIds=meta.dreamIds||[]; Object.assign(n,meta); if(meta.dreamIds)n.dreamIds=[...new Set([...oldIds,...newIds])]; if(meta.details)n.details=meta.details; if(meta.detailRecords)n.detailRecords=[...(n.detailRecords||[]),...meta.detailRecords]; return nodeIndex.get(id); }
      const idx=nodes.length, p=seedPos(id); nodes.push({id,label,type,x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,...meta}); nodeIndex.set(id,idx); adj.set(id,new Map()); return idx;
    };
    const addLink = (a,b,weight=1,kind='cooccur',provenance=null) => {
      if(!a||!b||a===b||!nodeIndex.has(a)||!nodeIndex.has(b)) return;
      const key=a<b?a+'|'+b:b+'|'+a;
      if(linkIndex.has(key)) { const l=links[linkIndex.get(key)]; l.weight=Math.min(8,l.weight+weight*.18); if(!l.kinds.includes(kind))l.kinds.push(kind); if(provenance)l.provenance.push(provenance); return; }
      const link={source:nodeIndex.get(a),target:nodeIndex.get(b),sourceId:a,targetId:b,weight,kind,kinds:[kind],provenance:provenance?[provenance]:[]}; linkIndex.set(key,links.length); links.push(link);
      adj.get(a).set(b,weight); adj.get(b).set(a,weight);
    };
    list.forEach(d=>addNode('dream:'+d.id,d.title||'Сон','dream',{dreamId:d.id,date:d.date||'',dream:d,description:d.description||'',dreamIds:[d.id],count:1}));
    const bags=list.map(d=>entityBag(d)), freq=new Map();
    bags.forEach(b=>b.forEach(e=>freq.set(e.id,(freq.get(e.id)||0)+1)));
    const allowed=new Set([...freq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,maxEntities).map(x=>x[0]));
    bags.forEach((bag,i)=>{
      const d=list[i], local=bag.filter(e=>allowed.has(e.id));
      local.forEach(e=>{
        const idx=addNode(e.id,e.name,e.type,{size:.7+Math.min(2.4,(freq.get(e.id)||1)*.18),count:freq.get(e.id)||1,details:e.details||null,detailRecords:e.details?[{dreamId:d.id,details:e.details}]:[],dreamIds:[]});
        const n=nodes[idx]; if(!n.dreamIds.includes(d.id))n.dreamIds.push(d.id); if(e.details&&!(n.detailRecords||[]).some(r=>r.dreamId===d.id))n.detailRecords=[...(n.detailRecords||[]),{dreamId:d.id,details:e.details}];
        addLink('dream:'+d.id,e.id,1,'mentions',{dreamId:d.id,entityId:e.id,source:'dream-record'});
      });
      for(let a=0;a<local.length;a++)for(let b=a+1;b<local.length;b++){
        const x=local[a],y=local[b]; let w=.35;
        if((x.type==='character'&&y.type==='location')||(x.type==='location'&&y.type==='character'))w=1;
        else if(x.type==='character'&&y.type==='character')w=.8;
        else if(x.type==='location'&&y.type==='location')w=.65;
        else if(x.type==='object'||y.type==='object')w=.5;
        addLink(x.id,y.id,w,'cooccurrence',{dreamId:d.id,source:'same-dream'});
      }
    });
    // Entity nodes are shared across every occurrence; dream nodes are connected by the chronological backbone below. This avoids quadratic all-pairs expansion for frequently recurring entities.
    // A chronological backbone ensures every dated/created dream belongs to one archive-wide network.
    const ordered=list.slice().sort((a,b)=>String(a.date||a.createdAt||'').localeCompare(String(b.date||b.createdAt||''))||String(a.id).localeCompare(String(b.id)));
    for(let i=0;i<ordered.length-1;i++) addLink('dream:'+ordered[i].id,'dream:'+ordered[i+1].id,.22,'temporal',{fromDreamId:ordered[i].id,toDreamId:ordered[i+1].id,source:'chronological-archive'});
    return {nodes,links,adj,byId:new Map(nodes.map(n=>[n.id,n])),nodeIndex};
  }
  async function buildAsync(dreams,options={}) { const graph=build(dreams,options); if(S.analytics?.runtime){try{graph.analyticsMode='worker-or-fallback';}catch(_){graph.analyticsMode='synchronous-fallback';}} return graph; }
  return {entityBag,collectEntities,build,buildAsync,TYPE_PRIORITY};
})();
