const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx={window:{},console,Map,Set,Math,Number,String,Object,Array,Date};ctx.window.window=ctx.window;ctx.S=ctx.window.S={};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'engine.js'),'utf8'),ctx);
const engine=ctx.window.S.graph.engine;
const dreams=Array.from({length:145},(_,i)=>({id:'d'+i,title:'Dream '+i,date:`2026-${String(1+Math.floor(i/28)).padStart(2,'0')}-${String(1+i%28).padStart(2,'0')}`,characters:[i%3===0?'Mira':'Alex'],locations:[i%4===0?'School':'Station'],objects:['Key'],emotions:['curiosity'],characterDetails:[{name:i%3===0?'Mira':'Alex',appearance:'long dark hair',description:'Appears near the entrance'}],locationDetails:[{name:i%4===0?'School':'Station',architecture:'brick',description:'Large corridor'}]}));
const graph=engine.build(dreams);
assert.strictEqual(graph.nodes.filter(n=>n.type==='dream').length,145,'every dream must be represented');
assert(graph.nodes.length>145,'entity nodes should be included');
assert(graph.links.length>=144,'chronological archive backbone must connect all dreams');
const visited=new Set(),queue=['dream:d0'];while(queue.length){const id=queue.shift();if(visited.has(id))continue;visited.add(id);for(const next of graph.adj.get(id)?.keys()||[])if(!visited.has(next))queue.push(next);}
assert.strictEqual(dreams.filter(d=>visited.has('dream:'+d.id)).length,145,'every dream must be reachable in the unified graph');
const mira=graph.byId.get('character:mira');
assert(mira,'character node missing');
assert(mira.dreamIds.length>1,'entity must retain all source dream IDs');
assert(mira.detailRecords.some(x=>x.details.appearance==='long dark hair'),'character provenance details missing');
for(const link of graph.links){assert(graph.nodes[link.source]&&graph.nodes[link.target],'link index must resolve');}
console.log(`3D graph smoke PASS: ${graph.nodes.length} nodes, ${graph.links.length} links, ${mira.dreamIds.length} source dreams`);
