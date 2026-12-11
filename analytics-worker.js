/* Dedicated worker for CPU-heavy, pure analytics. */
self.onmessage=e=>{
 const {id,task,payload}=e.data||{};
 try{
  let result;
  if(task==='cooccurrence'){
   const docs=payload||[], counts=new Map();
   docs.forEach(doc=>{const a=[...new Set(doc||[])];for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const k=[a[i],a[j]].sort().join('::');counts.set(k,(counts.get(k)||0)+1)}});
   result=[...counts].map(([key,weight])=>({key,weight})).sort((a,b)=>b.weight-a.weight);
  } else if(task==='timeline'){
   result=(payload||[]).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))).map((x,i)=>({...x,index:i}));
  } else throw new Error('Unsupported analytics task: '+task);
  self.postMessage({id,ok:true,result});
 }catch(error){self.postMessage({id,ok:false,error:error.message})}
};
