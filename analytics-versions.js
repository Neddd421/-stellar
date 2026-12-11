/** Versioned analytics registry; never silently changes historical scores. */
window.S=window.S||{}; S.analytics=S.analytics||{};
S.analytics.versions=(()=>{
 const registry=new Map();
 function register(name,version,engine,meta={}){if(!name||!version||!engine)throw new Error('Invalid analytics engine');registry.set(name+'@'+version,{name,version,engine,meta,registeredAt:new Date().toISOString()});}
 function get(name,version){return registry.get(name+'@'+version)||null}
 function list(){return [...registry.values()].map(({name,version,meta})=>({name,version,meta}))}
 function run(name,version,...args){const x=get(name,version);if(!x)throw new Error('Unknown engine '+name+'@'+version);return x.engine(...args)}
 if(S.analytics.score) register('dream-score','1.7',d=>S.analytics.score.dream(d),{description:'Исходная семимерная шкала STELLAR 1.7; сохранена без изменения',stable:true});
 if(S.graph?.engine) register('cognitive-graph','2.0',(...args)=>S.graph.engine.build(...args),{description:'Стабильная раскладка, temporal edges, provenance'});
 return {register,get,list,run};
})();
