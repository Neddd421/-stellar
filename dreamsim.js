/** STELLAR Dream Scene Studio — data-driven 3D scene, editable provenance, model import, timeline and AI scene specification. */
window.S=window.S||{};S.modules=S.modules||{};
S.modules.dreamsim=(()=>{
  let runtime=null,selectedId=null,camMode='overview',activeScene=0,reconstructionMode='faithful',visualMode='schematic';
  const esc=s=>S.utils.esc(String(s??''));
  const colorFrom=s=>{const t=String(s||'').toLowerCase();const m={чёр:'#20242d',черн:'#20242d',бел:'#e7e8ee',крас:'#b83d4b',син:'#3b82c4',голуб:'#60a5fa',зелён:'#3b9b70',зелен:'#3b9b70',жёлт:'#d9b84b',желт:'#d9b84b',корич:'#79543a',сер:'#8b929e',фиолет:'#8b70b8',розов:'#c77b9b',оранж:'#d88745',золот:'#c4a45a'};for(const k in m)if(t.includes(k))return new THREE.Color(m[k]);return new THREE.Color(0x8994b8);};
  const parseNums=s=>(String(s||'').match(/-?\d+(?:[.,]\d+)?/g)||[]).map(x=>Number(x.replace(',','.'))).filter(Number.isFinite);
  function visualStyle(){
    const mode=(S.dreamscape?.procedural?.getVisualMode?.(visualMode))||{id:visualMode||'schematic',materialStyle:'wire-accent',showLabels:true,distort:false,edgeContrast:0.85};
    return mode;
  }
  function styleMaterial(baseColor, opts={}){
    const mode=visualStyle();
    const color=baseColor?.clone?baseColor.clone():new THREE.Color(baseColor||0x8994b8);
    if(mode.id==='blockout'){
      color.offsetHSL(0,-0.25,-0.05);
      return new THREE.MeshStandardMaterial({color,roughness:1,metalness:0,flatShading:true,transparent:!!opts.transparent,opacity:opts.opacity??1,side:opts.side||THREE.FrontSide});
    }
    if(mode.id==='dreamlike'){
      color.offsetHSL((Math.random()-0.5)*0.04,0.05,0.02);
      return new THREE.MeshStandardMaterial({color,roughness:.55,metalness:0.05,transparent:true,opacity:opts.opacity??0.92,side:opts.side||THREE.FrontSide});
    }
    // schematic
    return new THREE.MeshStandardMaterial({color,roughness:.82,metalness:0,transparent:!!opts.transparent,opacity:opts.opacity??(opts.transparent?0.58:1),side:opts.side||THREE.FrontSide,wireframe:!!opts.wireframe});
  }
  function maybeDistortScale(mesh, index){
    const mode=visualStyle();
    if(mode.id==='dreamlike' && mesh?.scale){
      const s=1+((index%5)-2)*0.03;
      mesh.scale.multiplyScalar(s);
    }
  }

  
  function addNameLabel(parent, text, y=2.2){
    if(!visualStyle().showLabels || !text) return;
    try{
      const canvas=document.createElement('canvas');
      canvas.width=512;canvas.height=128;
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,512,128);
      ctx.fillStyle='rgba(8,12,24,0.72)';
      ctx.fillRect(8,32,496,64);
      ctx.strokeStyle='rgba(180,190,255,0.55)';
      ctx.strokeRect(8,32,496,64);
      ctx.font='28px sans-serif';
      ctx.fillStyle='#e8ecff';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillText(String(text).slice(0,42),256,64);
      const tex=new THREE.CanvasTexture(canvas);
      const mat=new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false});
      const spr=new THREE.Sprite(mat);
      spr.scale.set(3.2,0.8,1);
      spr.position.y=y;
      parent.add(spr);
    }catch(_){}
  }

  function disposeResources(root){
    const geometries=new Set(),materials=new Set(),textures=new Set();
    root?.traverse?.(object=>{
      if(object.geometry&&!geometries.has(object.geometry)){geometries.add(object.geometry);object.geometry.dispose?.();}
      const list=Array.isArray(object.material)?object.material:(object.material?[object.material]:[]);
      list.forEach(material=>{
        if(!material||materials.has(material))return;
        materials.add(material);
        Object.values(material).forEach(value=>{
          if(value?.isTexture&&!textures.has(value)){
            textures.add(value);
            value.image?.close?.();
            value.dispose?.();
          }
        });
        material.dispose?.();
      });
    });
  }
  function dispose(){
    if(!runtime)return;
    document.removeEventListener('keydown',runtime.keydown);
    document.removeEventListener('keyup',runtime.keyup);
    cancelAnimationFrame(runtime.raf);
    runtime.ro?.disconnect();
    if(runtime.resize)window.removeEventListener('resize',runtime.resize);
    const canvas=runtime.renderer?.domElement;
    if(canvas){
      canvas.removeEventListener('pointerdown',runtime.down);
      canvas.removeEventListener('pointermove',runtime.move);
      canvas.removeEventListener('pointerup',runtime.up);
      canvas.removeEventListener('pointercancel',runtime.up);
      canvas.removeEventListener('wheel',runtime.wheel);
      canvas.removeEventListener('contextmenu',runtime.context);
    }
    disposeResources(runtime.scene);
    runtime.renderer?.dispose();
    if(canvas?.parentNode)canvas.remove();
    runtime=null;
  }
  function render(el){const dreams=[...(S.store.data().dreams||[])].sort((a,b)=>(b.date||'').localeCompare(a.date||''));if(selectedId&&!dreams.some(d=>d.id===selectedId))selectedId=null;const cur=selectedId||(dreams[0]?.id||'');el.innerHTML=`<div class="view-head"><div><div class="view-title">DREAMSCAPE</div><div class="view-sub">Интерактивная реконструкция сновидений: исследуйте сцены, переключайте режим камеры и импортируйте собственные 3D-модели. Подтверждённые детали отделяются от предположений.</div></div></div>
    <div class="dreamsim-controls"><label>Сон<select id="dsDream">${dreams.map(d=>`<option value="${esc(d.id)}" ${d.id===cur?'selected':''}>${esc((d.date||'')+' · '+(d.title||'Без названия'))}</option>`).join('')||'<option value="">Архив пуст</option>'}</select></label><label>Режим<select id="dsMode"><option value="faithful">Faithful · точная реконструкция</option><option value="creative">Creative · творческое дополнение</option><option value="spatial">Spatial · точная планировка</option><option value="exploration">Exploration · исследование</option><option value="memory">Memory · связи с прошлыми снами</option></select></label><label>Вид<select id="dsVisual"><option value="blockout">BLOCKOUT</option><option value="schematic">SCHEMATIC</option><option value="dreamlike">DREAMLIKE</option></select></label><button class="btn btn-sm" id="dsBuild">Перестроить мир</button><button class="btn btn-sm" id="dsCamera">Камера: обзор</button><div class="ds-touch-nav" aria-label="Сенсорное перемещение"><button type="button" data-step="forward" aria-label="Вперёд">↑</button><button type="button" data-step="left" aria-label="Влево">←</button><button type="button" data-step="back" aria-label="Назад">↓</button><button type="button" data-step="right" aria-label="Вправо">→</button></div><button class="btn btn-sm btn-primary" id="dsAI">Построить 3D-мир ИИ</button><button class="btn btn-sm" id="dsPlay">▶ Путь сна</button><button class="btn btn-sm" id="dsStop">Пауза</button><button class="btn btn-sm" id="dsReset">Сброс камеры</button><button class="btn btn-sm" id="dsExportJson">Экспорт JSON</button><button class="btn btn-sm" id="dsExportGlb">Экспорт GLB/glTF</button></div>
    <div class="dreamsim-layout"><div class="dreamsim-main"><div class="panel-3d dreamsim-panel" id="dreamSimPanel"><div class="map3d-loading">Подготовка 3D-сцены…</div></div><div class="dreamsim-timeline"><div class="dreamsim-timeline-head"><b id="dsSceneTitle">Последовательность сцен</b><span id="dsSceneCounter"></span></div><input id="dsTimeline" type="range" min="0" max="0" value="0"><div class="dreamsim-scene-list" id="dsSceneList"></div></div></div>
    <aside class="dreamsim-side"><div class="card"><div class="card-h">Источники сцены</div><p class="view-sub" id="dsSourceSummary">Загрузка…</p><div id="dsFiles"></div><label class="file-drop">Прикрепить чертёж / 3D-модель<input id="dsFile" type="file" accept=".glb,.gltf,.obj,.stl,.json,.bin,.png,.jpg,.jpeg,.webp,.svg,.pdf,model/gltf-binary,model/gltf+json" multiple></label><button class="btn btn-sm btn-primary" id="dsUpload">Сохранить файл в сцене</button></div><div class="card"><div class="card-h">Выбранный элемент</div><div id="dsSelection" class="view-sub">Нажми на персонажа, объект или локацию в сцене.</div></div><div class="card"><div class="card-h">Качество реконструкции</div><div id="dsConfidence" class="view-sub">Уровень детализации зависит от заполненности описаний и наличия 3D-референсов.</div></div></aside></div>`;
    el.querySelector('#dsDream').addEventListener('change',e=>{selectedId=e.target.value;activeScene=0;rebuild();});el.querySelector('#dsMode').value=reconstructionMode;el.querySelector('#dsMode').addEventListener('change',e=>{reconstructionMode=e.target.value;});if(el.querySelector('#dsVisual')){el.querySelector('#dsVisual').value=visualMode;el.querySelector('#dsVisual').addEventListener('change',e=>{visualMode=e.target.value;S.utils?.toast?.('Визуальный режим: '+visualMode+' · сцена перестраивается');rebuild();});}el.querySelector('#dsCamera').addEventListener('click',toggleCameraMode);el.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>runtime?.moveBy(b.dataset.step)));updateCameraButton();el.querySelector('#dsBuild').addEventListener('click',rebuild);el.querySelector('#dsAI').addEventListener('click',generateWithAI);el.querySelector('#dsPlay').addEventListener('click',playPath);el.querySelector('#dsStop').addEventListener('click',stopPlay);el.querySelector('#dsReset').addEventListener('click',resetCamera);el.querySelector('#dsExportJson')?.addEventListener('click',exportSceneJson);el.querySelector('#dsExportGlb')?.addEventListener('click',exportSceneGlb);el.querySelector('#dsUpload').addEventListener('click',uploadModel);el.querySelector('#dsTimeline').addEventListener('input',e=>selectScene(Number(e.target.value),true));renderFiles();}
  function enter(){rebuild();}function leave(){dispose();}
  function currentDream(){const id=document.getElementById('dsDream')?.value||selectedId;return(S.store.data().dreams||[]).find(d=>d.id===id)||null;}
  function normalizeScenes(d){if(d.generatedSceneGraph?.scenes?.length)return d.generatedSceneGraph.scenes; if(d.scenes?.length)return d.scenes;const locs=d.locationDetails?.length?d.locationDetails:(d.locations||[]).map(name=>({name,description:''}));if(locs.length)return locs.map((l,i)=>({id:'loc_'+i,title:l.name,location:l.name,description:l.description||'',characters:d.characters||[],objects:d.objects||[],order:i,source:'user-location'}));return[{id:'scene_0',title:d.title||'Основная сцена',description:d.description||'',location:'',characters:d.characters||[],objects:d.objects||[],order:0,source:'dream-text-only'}];}
  function roomSize(loc){const a=parseNums(loc?.dimensions||loc?.size||'');return {w:Math.max(4,Math.min(80,a[0]||12)),d:Math.max(4,Math.min(80,a[1]||10)),h:Math.max(2.4,Math.min(30,a[2]||3.2))};}
  function addRoom(scene,loc,index){const {w,d,h}=roomSize(loc);const group=new THREE.Group();group.position.set(index*18,0,0);group.userData={kind:'location',name:loc?.name||'Локация',details:loc||{}};const floorMat=styleMaterial(colorFrom(loc?.floorMaterial||loc?.materials||'серый').multiplyScalar(.7));const wallMat=styleMaterial(colorFrom(loc?.wallColor||loc?.colors||'синий').multiplyScalar(.75),{transparent:true,opacity:visualStyle().id==='blockout'?0.95:0.58,side:THREE.DoubleSide});const floor=new THREE.Mesh(new THREE.BoxGeometry(w,.18,d),floorMat);floor.position.y=.09;floor.userData=group.userData;group.add(floor);const wallDefs=[[0,h/2,-d/2,w,h,.18],[0,h/2,d/2,w,h,.18],[-w/2,h/2,0,.18,h,d],[w/2,h/2,0,.18,h,d]];wallDefs.forEach(v=>{const m=new THREE.Mesh(new THREE.BoxGeometry(v[3],v[4],v[5]),wallMat);m.position.set(v[0],v[1],v[2]);m.userData=group.userData;group.add(m);});const ceiling=new THREE.Mesh(new THREE.BoxGeometry(w,.12,d),new THREE.MeshStandardMaterial({color:0x1b2440,transparent:true,opacity:.18,side:THREE.DoubleSide}));ceiling.position.y=h;group.add(ceiling);const light=new THREE.PointLight(colorFrom(loc?.lighting||'нейтральный'),1.1,Math.max(w,d)*2);light.position.set(0,h-.3,0);group.add(light);addNameLabel(group, loc?.name||'Локация', (h||3)+0.4);scene.add(group);return {group,x:index*18,w,d,h,loc};}
  function makeAvatar(scene,ch,pos,index){const g=new THREE.Group();const height=Math.max(1.2,Math.min(2.3,parseNums(ch?.height||'1.7')[0]||1.7));const clothing=colorFrom(ch?.clothingColor||ch?.clothing||'синий'),skin=colorFrom(ch?.skinTone||'светлый');const body=new THREE.Mesh(new THREE.CylinderGeometry(.24,.31,height*.48,12),styleMaterial(clothing));body.position.y=height*.42;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),styleMaterial(skin));head.position.y=height*.82;g.add(head);const hairText=String(ch?.hair||ch?.hairColor||'');if(hairText){const hair=new THREE.Mesh(new THREE.SphereGeometry(.23,12,8,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:colorFrom(hairText)}));hair.position.y=height*.9;g.add(hair);}const limbMat=new THREE.MeshStandardMaterial({color:clothing});for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,height*.28,8),limbMat);arm.position.set(side*.34,height*.48,0);arm.rotation.z=side*-.18;g.add(arm);const leg=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,height*.25,8),limbMat);leg.position.set(side*.13,height*.13,0);g.add(leg);}g.position.set(pos.x,pos.y||0,pos.z);g.userData={kind:'character',name:ch?.name||'Персонаж',details:ch||{},index,action:ch?.action||ch?.movement||''};g.traverse(o=>{if(o.isMesh)o.userData=g.userData;});maybeDistortScale(g,index);addNameLabel(g, ch?.name||'персонаж', 2.4);scene.add(g);return g;}
  function makeObject(scene,obj,pos,index){
    const procedural=S.dreamscape?.procedural;
    const spec=procedural?.describeObject(obj)||{shape:'box',dimensions:[.8,.8,.8],parts:[{type:'box',dimensions:[.8,.8,.8],position:[0,.4,0],role:'body'}]};
    const root=new THREE.Group(),userData={kind:'object',name:obj?.name||'Объект',details:obj||{},index,proceduralShape:spec.shape};
    root.userData=userData;
    spec.parts.forEach(part=>{
      const [x,y,z]=part.dimensions;
      let geometry;
      if(part.type==='sphere')geometry=new THREE.SphereGeometry(Math.max(x,y,z)/2,16,12);
      else if(part.type==='cylinder')geometry=new THREE.CylinderGeometry(Math.max(x,z)/2,Math.max(x,z)/2,y,12);
      else if(part.type==='cone')geometry=new THREE.ConeGeometry(Math.max(x,z)/2,y,12);
      else geometry=new THREE.BoxGeometry(x,y,z);
      const role=part.role||'body';
      const roleColor=role==='foliage'?'зелёный':role==='trunk'?'коричневый':role==='light'?'золотой':(obj?.color||obj?.material||'серый');
      const material=styleMaterial(colorFrom(roleColor),{wireframe:visualStyle().id==='schematic'&&role==='body'});
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(part.position[0],part.position[1],part.position[2]);
      mesh.userData=userData;
      root.add(mesh);
    });
    root.position.set(pos.x,pos.y||0,pos.z);
    maybeDistortScale(root,index);
    scene.add(root);
    return root;
  }
  function parseOBJ(text){
    const vertices=[],triangles=[];
    for(const line of String(text||'').split(/\r?\n/)){
      const p=line.trim().split(/\s+/);
      if(p[0]==='v'){
        const v=p.slice(1,4).map(Number);
        if(v.length!==3||!v.every(Number.isFinite))throw new Error('OBJ содержит некорректную вершину.');
        if(vertices.length>=500000)throw new Error('OBJ превышает лимит 500 000 вершин.');
        vertices.push(v);
      }else if(p[0]==='f'){
        const ids=p.slice(1).map(token=>{
          const raw=Number(token.split('/')[0]);
          if(!Number.isInteger(raw)||raw===0)throw new Error('OBJ содержит некорректный индекс грани.');
          return raw>0?raw-1:vertices.length+raw;
        });
        if(ids.length<3||ids.some(i=>i<0||i>=vertices.length))throw new Error('OBJ содержит ссылку на отсутствующую вершину.');
        for(let i=1;i<ids.length-1;i++){
          if(triangles.length>=200000)throw new Error('OBJ превышает лимит 200 000 треугольников.');
          triangles.push([ids[0],ids[i],ids[i+1]]);
        }
      }
    }
    const values=new Float32Array(triangles.length*9);let offset=0;
    for(const tri of triangles)for(const index of tri)for(const value of vertices[index])values[offset++]=value;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(values,3));geometry.computeVertexNormals();return geometry;
  }
  function parseSTL(buffer){
    const dv=new DataView(buffer);const values=[];const count=dv.byteLength>=84?dv.getUint32(80,true):0;
    if(count&&84+count*50<=dv.byteLength){
      if(count>200000)throw new Error('STL превышает лимит 200 000 треугольников.');
      let offset=84;
      for(let i=0;i<count;i++){
        offset+=12;
        for(let j=0;j<3;j++)for(let axis=0;axis<3;axis++){
          const value=dv.getFloat32(offset,true);offset+=4;
          if(!Number.isFinite(value))throw new Error('STL содержит нечисловые координаты.');
          values.push(value);
        }
        offset+=2;
      }
    }else{
      const text=new TextDecoder().decode(buffer),re=/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g;let match;
      while((match=re.exec(text))){
        if(values.length>=1800000)throw new Error('STL превышает лимит 200 000 треугольников.');
        const point=match.slice(1).map(Number);if(!point.every(Number.isFinite))throw new Error('STL содержит нечисловые координаты.');values.push(...point);
      }
    }
    if(!values.length||values.length%9)throw new Error('STL не содержит корректной треугольной геометрии.');
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(values,3));geometry.computeVertexNormals();return geometry;
  }
  function decodeDataUri(uri){
    const split=String(uri).indexOf(',');if(split<0)throw new Error('Некорректный data URI.');
    const header=uri.slice(0,split),payload=uri.slice(split+1);
    if(payload.length>36*1024*1024)throw new Error('Встроенный GLTF-ресурс превышает лимит.');
    if(/;base64/i.test(header)){
      const raw=atob(payload),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out.buffer;
    }
    const decoded=decodeURIComponent(payload),out=new Uint8Array(decoded.length);for(let i=0;i<decoded.length;i++)out[i]=decoded.charCodeAt(i)&255;return out.buffer;
  }
  async function parseGLTF(file,attachments){
    const MAX_BUFFER=25*1024*1024,MAX_ACCESSOR_COMPONENTS=6000000;
    let json,bin=null;
    if(file.name.toLowerCase().endsWith('.glb')){
      const bytes=await file.arrayBuffer();
      if(bytes.byteLength<20)throw new Error('GLB слишком короткий.');
      const header=new DataView(bytes);
      if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength)throw new Error('Некорректный заголовок GLB 2.0.');
      let offset=12;
      while(offset<bytes.byteLength){
        if(offset+8>bytes.byteLength)throw new Error('Обрезанный GLB chunk.');
        const length=header.getUint32(offset,true),type=header.getUint32(offset+4,true),begin=offset+8,end=begin+length;
        if(length%4!==0||end>bytes.byteLength)throw new Error('Некорректная длина GLB chunk.');
        const chunk=bytes.slice(begin,end);
        if(type===0x4e4f534a){if(json)throw new Error('GLB содержит несколько JSON chunks.');json=JSON.parse(new TextDecoder().decode(chunk).replace(/\0+$/,'').trim());}
        else if(type===0x004e4942){if(bin)throw new Error('Несколько BIN chunks в одном GLB не поддерживаются.');bin=chunk;}
        offset=end;
      }
    }else{
      if(file.size>MAX_BUFFER)throw new Error('GLTF JSON превышает лимит 25 МБ.');
      json=JSON.parse(await file.text());
    }
    if(!json||json.asset?.version!=='2.0')throw new Error('Поддерживается GLTF 2.0.');
    if((json.extensionsRequired||[]).length||json.skins?.length||json.animations?.length)throw new Error('GLTF animations, skinning и обязательные extensions пока не поддерживаются.');
    const countLimit=(value,max,label)=>{if(!Array.isArray(value))return;if(value.length>max)throw new Error(label+' превышает допустимое число элементов.');};
    countLimit(json.buffers,16,'GLTF buffers');countLimit(json.bufferViews,20000,'GLTF bufferViews');countLimit(json.accessors,20000,'GLTF accessors');
    countLimit(json.meshes,2000,'GLTF meshes');countLimit(json.nodes,10000,'GLTF nodes');countLimit(json.materials,256,'GLTF materials');
    countLimit(json.images,64,'GLTF images');countLimit(json.textures,64,'GLTF textures');
    const buffers=[];
    for(const descriptor of json.buffers||[]){
      if(!Number.isInteger(descriptor.byteLength)||descriptor.byteLength<0||descriptor.byteLength>MAX_BUFFER)throw new Error('Недопустимый размер GLTF buffer.');
      let bytes;
      if(!descriptor.uri){if(!bin)throw new Error('GLTF buffer не имеет URI или BIN chunk.');bytes=bin;}
      else if(descriptor.uri.startsWith('data:'))bytes=decodeDataUri(descriptor.uri);
      else{
        let filename;try{filename=decodeURIComponent(descriptor.uri.split('/').pop());}catch(_){throw new Error('Некорректное имя внешнего GLTF buffer.');}
        const record=(attachments||[]).find(item=>item.name===filename);
        if(!record)throw new Error('Не найден внешний буфер '+filename);
        const stored=await S.infrastructure.idb.getMediaBlob(record.id);if(!stored?.blob)throw new Error('Внешний GLTF buffer отсутствует в хранилище.');
        if(stored.blob.size>MAX_BUFFER)throw new Error('Внешний GLTF buffer превышает лимит 25 МБ.');
        bytes=await stored.blob.arrayBuffer();
      }
      if(!bytes||bytes.byteLength<descriptor.byteLength||bytes.byteLength>MAX_BUFFER)throw new Error('Размер фактического GLTF buffer не соответствует объявленному.');
      buffers.push(bytes);
    }
    const component={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
    const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
    const accessorCache=new Map();let allocatedComponents=0;
    const access=index=>{
      if(accessorCache.has(index))return accessorCache.get(index);
      const accessor=json.accessors?.[index];
      if(!accessor||!Number.isInteger(accessor.bufferView)||!Number.isInteger(accessor.count)||accessor.count<1||accessor.count>1000000||accessor.sparse)throw new Error('GLTF содержит неподдерживаемый или некорректный accessor.');
      const view=json.bufferViews?.[accessor.bufferView],buffer=buffers[view?.buffer],Ctor=component[accessor.componentType],size=sizes[accessor.type];
      if(!view||!buffer||!Ctor||!size)throw new Error('GLTF accessor ссылается на отсутствующий bufferView или неизвестный тип.');
      if(!Number.isInteger(view.byteLength)||view.byteLength<0||view.byteLength>MAX_BUFFER)throw new Error('Некорректный размер GLTF bufferView.');
      const viewStart=view.byteOffset||0,viewEnd=viewStart+view.byteLength;
      if(!Number.isInteger(viewStart)||viewStart<0||viewEnd>buffer.byteLength)throw new Error('GLTF bufferView выходит за границы буфера.');
      const itemBytes=Ctor.BYTES_PER_ELEMENT*size,stride=view.byteStride||itemBytes,localOffset=accessor.byteOffset||0;
      if(!Number.isInteger(localOffset)||localOffset<0||!Number.isInteger(stride)||stride<itemBytes||stride>252||stride%Ctor.BYTES_PER_ELEMENT!==0)throw new Error('Некорректное смещение или stride GLTF accessor.');
      const start=viewStart+localOffset,lastEnd=start+(accessor.count-1)*stride+itemBytes;
      if(start<viewStart||lastEnd>viewEnd||lastEnd>buffer.byteLength)throw new Error('GLTF accessor выходит за границы bufferView.');
      allocatedComponents+=accessor.count*size;if(allocatedComponents>MAX_ACCESSOR_COMPONENTS)throw new Error('GLTF превышает общий лимит объёма геометрии.');
      const output=new Ctor(accessor.count*size),data=new DataView(buffer);
      for(let row=0;row<accessor.count;row++)for(let column=0;column<size;column++){
        const at=start+row*stride+column*Ctor.BYTES_PER_ELEMENT;let value;
        if(accessor.componentType===5126)value=data.getFloat32(at,true);
        else if(accessor.componentType===5125)value=data.getUint32(at,true);
        else if(accessor.componentType===5123)value=data.getUint16(at,true);
        else if(accessor.componentType===5122)value=data.getInt16(at,true);
        else if(accessor.componentType===5121)value=data.getUint8(at);
        else value=data.getInt8(at);
        if(typeof value==='number'&&!Number.isFinite(value))throw new Error('GLTF accessor содержит неконечные значения.');
        output[row*size+column]=value;
      }
      accessorCache.set(index,output);return output;
    };
    const textureCache=new Map();
    async function loadTexture(textureIndex){
      if(textureCache.has(textureIndex))return textureCache.get(textureIndex);
      const textureDefinition=json.textures?.[textureIndex],image=json.images?.[textureDefinition?.source];if(!image)return null;
      let blob;
      if(image.bufferView!=null){
        const view=json.bufferViews?.[image.bufferView],buffer=buffers[view?.buffer],start=view?.byteOffset||0;
        if(!view||!buffer||!Number.isInteger(start)||start<0||!Number.isInteger(view.byteLength)||view.byteLength<0||view.byteLength>MAX_BUFFER||start+view.byteLength>buffer.byteLength)throw new Error('GLTF image bufferView выходит за границы.')
        blob=new Blob([buffer.slice(start,start+view.byteLength)],{type:image.mimeType||'image/png'});
      }else if(image.uri?.startsWith('data:'))blob=new Blob([decodeDataUri(image.uri)],{type:image.uri.slice(5,image.uri.indexOf(';'))||'image/png'});
      else if(image.uri){
        let filename;try{filename=decodeURIComponent(image.uri.split('/').pop());}catch(_){throw new Error('Некорректное имя GLTF image.');}
        const record=(attachments||[]).find(item=>item.name===filename),stored=record&&await S.infrastructure.idb.getMediaBlob(record.id);
        if(stored?.blob){if(stored.blob.size>MAX_BUFFER)throw new Error('GLTF texture превышает лимит 25 МБ.');blob=stored.blob;}
      }
      if(!blob||typeof createImageBitmap!=='function')return null;
      const bitmap=await createImageBitmap(blob);
      if(bitmap.width>8192||bitmap.height>8192||bitmap.width*bitmap.height>16000000){bitmap.close?.();throw new Error('GLTF texture превышает лимит 16 мегапикселей.');}
      const texture=new THREE.Texture(bitmap);texture.needsUpdate=true;texture.flipY=false;texture.encoding=THREE.sRGBEncoding;textureCache.set(textureIndex,texture);return texture;
    }
    const materials=[];
    for(const material of json.materials||[]){
      const pbr=material.pbrMetallicRoughness||{},factor=pbr.baseColorFactor||[.65,.68,.8,1];
      if(!Array.isArray(factor)||factor.length!==4||!factor.every(value=>Number.isFinite(value)&&value>=0&&value<=1))throw new Error('Некорректный baseColorFactor GLTF.');
      const metallic=pbr.metallicFactor??0,roughness=pbr.roughnessFactor??.8;
      if(!Number.isFinite(metallic)||metallic<0||metallic>1||!Number.isFinite(roughness)||roughness<0||roughness>1)throw new Error('Некорректные PBR material factors GLTF.');
      const result=new THREE.MeshStandardMaterial({color:new THREE.Color(factor[0],factor[1],factor[2]),metalness:metallic,roughness,transparent:factor[3]<1,opacity:factor[3]});
      const textureIndex=material.pbrMetallicRoughness?.baseColorTexture?.index;
      if(textureIndex!=null){try{result.map=await loadTexture(textureIndex);result.needsUpdate=true;}catch(error){result.dispose?.();throw error;}}
      materials.push(result);
    }
    const meshes=[];let primitiveCount=0;
    for(const mesh of json.meshes||[]){
      const group=new THREE.Group();
      for(const primitive of mesh.primitives||[]){
        primitiveCount++;if(primitiveCount>4000)throw new Error('GLTF превышает лимит 4 000 примитивов.');
        if(primitive.mode!=null&&primitive.mode!==4)throw new Error('Поддерживаются только треугольные GLTF primitives.');
        if(primitive.targets?.length)throw new Error('GLTF morph targets пока не поддерживаются.');
        if(!primitive.attributes||primitive.attributes.POSITION==null)throw new Error('GLTF primitive не содержит POSITION.');
        const geometry=new THREE.BufferGeometry();let vertexCount=null;
        for(const [semantic,index] of Object.entries(primitive.attributes)){
          const attributeName=semantic==='POSITION'?'position':semantic==='NORMAL'?'normal':semantic==='TEXCOORD_0'?'uv':null;if(!attributeName)continue;
          const accessor=json.accessors?.[index],itemSize=sizes[accessor?.type],array=access(index);
          if((semantic==='POSITION'||semantic==='NORMAL')&&accessor.type!=='VEC3'||semantic==='TEXCOORD_0'&&accessor.type!=='VEC2')throw new Error('Неверный размер GLTF vertex attribute.');
          if(vertexCount!==null&&vertexCount!==accessor.count)throw new Error('GLTF vertex attributes имеют разное число элементов.');
          vertexCount=accessor.count;geometry.setAttribute(attributeName,new THREE.BufferAttribute(array,itemSize,!!accessor.normalized));
        }
        if(primitive.indices!=null){
          const accessor=json.accessors?.[primitive.indices],indices=access(primitive.indices);
          if(accessor?.type!=='SCALAR'||![5121,5123,5125].includes(accessor.componentType))throw new Error('GLTF indices должны быть беззнаковыми SCALAR.');
          for(const value of indices)if(value>=vertexCount)throw new Error('GLTF index выходит за число вершин.');
          geometry.setIndex(new THREE.BufferAttribute(indices,1));
        }
        if(!geometry.getAttribute('normal'))geometry.computeVertexNormals();
        const material=primitive.material==null?new THREE.MeshStandardMaterial({color:0x8b96b5,roughness:.8}):materials[primitive.material];
        if(!material)throw new Error('GLTF primitive ссылается на отсутствующий материал.');
        group.add(new THREE.Mesh(geometry,material));
      }
      meshes.push(group);
    }
    const nodes=json.nodes||[],childCounts=new Array(nodes.length).fill(0);
    nodes.forEach((node,index)=>{
      if(node.mesh!=null&&!meshes[node.mesh])throw new Error('GLTF node ссылается на отсутствующий mesh.');
      for(const [field,size] of [['translation',3],['rotation',4],['scale',3]])if(node[field]!=null&&(!Array.isArray(node[field])||node[field].length!==size||!node[field].every(Number.isFinite)))throw new Error('Некорректное преобразование GLTF node.');
      for(const child of node.children||[]){if(!Number.isInteger(child)||child<0||child>=nodes.length)throw new Error('GLTF node содержит неверную ссылку на child.');childCounts[child]++;if(childCounts[child]>1)throw new Error('GLTF node имеет несколько родителей.');}
    });
    const visitState=new Uint8Array(nodes.length);
    const validateTree=(index,depth=0)=>{if(depth>128)throw new Error('GLTF node graph превышает лимит глубины 128.');if(visitState[index]===1)throw new Error('GLTF node graph содержит цикл.');if(visitState[index]===2)return;visitState[index]=1;for(const child of nodes[index].children||[])validateTree(child,depth+1);visitState[index]=2;};
    nodes.forEach((_,index)=>validateTree(index));
    const built=new Map();
    function buildNode(index){
      if(built.has(index))return built.get(index);
      const node=nodes[index],group=new THREE.Group();built.set(index,group);
      if(node.mesh!=null)group.add(meshes[node.mesh].clone());
      if(node.translation)group.position.fromArray(node.translation);if(node.rotation)group.quaternion.fromArray(node.rotation);if(node.scale)group.scale.fromArray(node.scale);
      (node.children||[]).forEach(child=>group.add(buildNode(child)));return group;
    }
    const selectedScene=json.scenes?.[json.scene||0];if(json.scenes&&(!selectedScene||!Array.isArray(selectedScene.nodes)))throw new Error('GLTF указывает на несуществующую сцену.');
    const root=new THREE.Group();const rootNodes=selectedScene?.nodes||nodes.map((_,index)=>index).filter(index=>childCounts[index]===0);
    for(const index of rootNodes){if(!Number.isInteger(index)||index<0||index>=nodes.length)throw new Error('GLTF scene содержит неверную ссылку на node.');root.add(buildNode(index));}
    if(!nodes.length&&meshes.length)meshes.forEach(mesh=>root.add(mesh.clone()));
    return root;
  }
  async function loadModel(rec,scene,attachments){const stored=await S.infrastructure.idb.getMediaBlob(rec.id);if(!stored?.blob)throw new Error('Файл модели отсутствует в IndexedDB');const file=new File([stored.blob],rec.name,{type:rec.type||stored.blob.type});const ext=rec.name.split('.').pop().toLowerCase();let root;if(ext==='obj'){root=new THREE.Group();const mesh=new THREE.Mesh(parseOBJ(await file.text()),new THREE.MeshStandardMaterial({color:0x9aa8c8,metalness:.1,roughness:.8}));root.add(mesh);}else if(ext==='stl'){root=new THREE.Group();root.add(new THREE.Mesh(parseSTL(await file.arrayBuffer()),new THREE.MeshStandardMaterial({color:0x9aa8c8,metalness:.12,roughness:.7})));}else if(ext==='glb'||ext==='gltf')root=await parseGLTF(file,attachments);else if(ext==='json'){if(file.size>25*1024*1024)throw new Error('Three.js JSON превышает лимит 25 МБ.');const j=JSON.parse(await file.text());const stack=[{value:j,depth:0}];let visited=0,numbers=0;while(stack.length){const item=stack.pop();if(++visited>200000||item.depth>100)throw new Error('Three.js JSON превышает лимит сложности структуры.');if(Array.isArray(item.value)){if(item.value.length>2000000)throw new Error('Three.js JSON содержит чрезмерно большой массив.');for(const value of item.value){if(typeof value==='number'){numbers++;if(numbers>6000000)throw new Error('Three.js JSON превышает лимит числовых данных.');}else if(value&&typeof value==='object')stack.push({value,depth:item.depth+1});}}else if(item.value&&typeof item.value==='object'){for(const value of Object.values(item.value))if(value&&typeof value==='object')stack.push({value,depth:item.depth+1});}}root=new THREE.ObjectLoader().parse(j);}else throw new Error('Поддерживаются GLB/GLTF 2.0 (встроенные или приложенные внешние BIN), OBJ, STL и ограниченный Three.js JSON');root.name=rec.name;root.userData={kind:'reference-model',name:rec.name,details:{description:'Импортированная пользовательская 3D-модель. Геометрия взята из исходного файла.'}};const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z)||1;root.scale.setScalar(18/max);root.position.set(-center.x*root.scale.x,-box.min.y*root.scale.y,-center.z*root.scale.z);root.traverse(o=>{if(o.isMesh){o.userData=root.userData;if(o.material){o.material.side=THREE.DoubleSide;}}});return root;}
  function summarizeModel(root){root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),meshes=[];root.traverse(o=>{if(o.isMesh&&meshes.length<160){const b=new THREE.Box3().setFromObject(o),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());meshes.push({name:o.name||o.parent?.name||'mesh',center:[+c.x.toFixed(2),+c.y.toFixed(2),+c.z.toFixed(2)],size:[+s.x.toFixed(2),+s.y.toFixed(2),+s.z.toFixed(2)]});}});return {name:root.name,bounds:{center:[+center.x.toFixed(2),+center.y.toFixed(2),+center.z.toFixed(2)],size:[+size.x.toFixed(2),+size.y.toFixed(2),+size.z.toFixed(2)]},meshes};}
  function makeScene(){dispose();const panel=document.getElementById('dreamSimPanel'),dream=currentDream();if(!panel)return;if(!dream){panel.innerHTML='<div class="empty">Добавь запись сна, чтобы построить сцену.</div>';return;}if(typeof THREE==='undefined'){panel.innerHTML='<div class="empty">Three.js не загружен.</div>';return;}
    const aiGraph=dream.generatedSceneGraph||{};const scenes=normalizeScenes(dream),locations=[...(dream.locationDetails||[]),...(aiGraph.locations||[]).filter(x=>!(dream.locationDetails||[]).some(y=>y.name===x.name))],characters=[...(dream.characterDetails||[]),...(dream.characters||[]).filter(n=>!(dream.characterDetails||[]).some(x=>x.name===n)).map(name=>({name})),...(aiGraph.characters||[]).filter(x=>!(dream.characterDetails||[]).some(y=>y.name===x.name))],objects=[...(dream.objectDetails||[]),...(dream.objects||[]).filter(n=>!(dream.objectDetails||[]).some(x=>x.name===n)).map(name=>({name})),...(aiGraph.objects||[]).filter(x=>!(dream.objectDetails||[]).some(y=>y.name===x.name))];const scene=new THREE.Scene();scene.background=new THREE.Color(0x050916);scene.fog=new THREE.Fog(0x050916,90,260);const camera=new THREE.PerspectiveCamera(58,panel.clientWidth/Math.max(1,panel.clientHeight),.1,2000);let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(error){panel.innerHTML='<div class="empty">WebGL недоступен: '+esc(error?.message||'браузер не создал контекст')+'. Проверь настройки графики браузера или устройство.</div>';return;}renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.setSize(Math.max(1,panel.clientWidth),Math.max(1,panel.clientHeight));panel.innerHTML='';panel.appendChild(renderer.domElement);scene.add(new THREE.HemisphereLight(0xb9c7ff,0x18223d,1.2));const light=new THREE.DirectionalLight(0xffffff,1.1);light.position.set(25,40,25);scene.add(light);const floor=new THREE.GridHelper(Math.max(80,scenes.length*28),Math.max(20,scenes.length*7),0x29395c,0x17223b);floor.position.y=-.12;scene.add(floor);
    const roomRecords=[];scenes.forEach((sc,i)=>{const loc=locations.find(x=>String(x.name)===String(sc.location))||{name:sc.location||sc.title,description:sc.description||'',dimensions:sc.dimensions||''};const room=addRoom(scene,loc,i);roomRecords.push({...room,sc});});
    roomRecords.forEach((r,i)=>{if(i===0)return;const prev=roomRecords[i-1],corridor=new THREE.Mesh(new THREE.BoxGeometry(6,.1,2.4),new THREE.MeshStandardMaterial({color:0x34446c,roughness:.8,transparent:true,opacity:.75}));corridor.position.set((prev.x+r.x)/2,.05,0);scene.add(corridor);const link=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,6,6),new THREE.MeshBasicMaterial({color:0x9b8cff,transparent:true,opacity:.65}));link.rotation.z=Math.PI/2;link.position.set((prev.x+r.x)/2,.22,0);scene.add(link);});
    const pickables=[];roomRecords.forEach(r=>r.group.traverse(o=>{if(o.isMesh){o.userData=r.group.userData;pickables.push(o);}}));
    const charMeshes=[],objMeshes=[],actorGroups=[];roomRecords.forEach((room,i)=>{const sc=scenes[i]||{};const placements=sc.characterPlacements||[];const sceneChars=[...(sc.characters||dream.characters||[]).map(x=>typeof x==='string'?x:(x.name||'')),...placements.map(x=>x.name||'')].filter((x,j,a)=>x&&a.indexOf(x)===j);sceneChars.forEach((name,j)=>{const ch={...(characters.find(x=>x.name===name)||{name})};const placement=placements.find(x=>x.name===name)||{};const p=Array.isArray(placement.position)?placement.position:parseNums(ch.position||sc.characterPositions||'');if(placement.action)ch.action=placement.action;else if(sc.actions&&!ch.action)ch.action=String(sc.actions);const safePosition=S.dreamscape?.procedural?.resolvePosition(p,{x:((j%3)-1)*1.65,y:0,z:(j%2?1:-1)*1.4},{width:room.w,depth:room.d,height:room.h})||{x:((j%3)-1)*1.65,y:0,z:(j%2?1:-1)*1.4};const x=room.x+safePosition.x,z=safePosition.z;const g=makeAvatar(scene,ch,{x,y:safePosition.y,z},charMeshes.length);charMeshes.push(g);actorGroups.push({g,x:g.position.x,y:g.position.y,z:g.position.z,action:String(ch.action||ch.movement||'').toLowerCase(),phase:j*.7});g.traverse(o=>{if(o.isMesh)pickables.push(o);});});const objectPlacements=sc.objectPlacements||[];const sceneObjects=[...(sc.objects||dream.objects||[]).map(x=>typeof x==='string'?x:(x.name||'')),...objectPlacements.map(x=>x.name||'')].filter((x,j,a)=>x&&a.indexOf(x)===j);sceneObjects.forEach((name,j)=>{const ob={...(objects.find(x=>x.name===name)||{name})};const placement=objectPlacements.find(x=>x.name===name)||{};const p=Array.isArray(placement.position)?placement.position:parseNums(ob.position||sc.objectPositions||'');const safePosition=S.dreamscape?.procedural?.resolvePosition(p,{x:((j%4)-1.5)*1.7,y:0,z:2.4+(j%3)*1.2},{width:room.w,depth:room.d,height:room.h})||{x:((j%4)-1.5)*1.7,y:0,z:2.4+(j%3)*1.2};const g=makeObject(scene,ob,{x:room.x+safePosition.x,y:safePosition.y,z:safePosition.z},objMeshes.length);objMeshes.push(g);pickables.push(g);});});
    const media=(S.store.data().media||[]).filter(m=>m.dreamId===dream.id);const modelFiles=media.filter(m=>/\.(glb|gltf|obj|stl|json)$/i.test(m.name));let loadedModels=0;const imported=[],modelSummary=[],modelErrors=[];
    const selection=document.getElementById('dsSelection');function showSelection(data){if(!selection)return;const d=data.details||{};selection.innerHTML=`<b>${esc(data.name||'Элемент')}</b><div class="tag">${esc(data.kind||'элемент')}</div><p>${esc(d.description||d.appearance||d.architecture||d.notes||'Подробное описание пока не заполнено.')}</p>${Object.entries(d).filter(([k,v])=>k!=='name'&&v&&typeof v!=='object').map(([k,v])=>`<div class="map-detail-row"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}`;}
    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let yaw=.65,pitch=.32,distance=75,target=new THREE.Vector3((scenes.length-1)*9,1,0),drag=null,lastX=0,lastY=0,moved=0,playing=false,playTimer=0,keys=new Set();function cameraUpdate(){pitch=Math.max(-1.35,Math.min(1.35,pitch));if(camMode==='first-person'){camera.position.copy(target);const dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));camera.lookAt(target.clone().add(dir));}else{camera.position.set(target.x+distance*Math.sin(yaw)*Math.cos(pitch),target.y+distance*Math.sin(pitch),target.z+distance*Math.cos(yaw)*Math.cos(pitch));camera.lookAt(target);}}cameraUpdate();
    function down(e){drag={button:e.button,shift:e.shiftKey};moved=0;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);}function move(e){if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;moved+=Math.abs(dx)+Math.abs(dy);if(drag.button===2||drag.shift){const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));target.addScaledVector(right,-dx*distance*.0018);target.y+=dy*distance*.0018;}else{yaw-=dx*.006;pitch+=dy*.006;}lastX=e.clientX;lastY=e.clientY;cameraUpdate();}function up(e){if(!drag)return;const click=moved<7&&drag.button!==2;drag=null;if(click){const r=renderer.domElement.getBoundingClientRect();pointer.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects(pickables,true);if(hits.length){const ud=hits[0].object.userData;if(ud?.kind)showSelection(ud);}}}function wheel(e){e.preventDefault();if(camMode==='first-person'){target.y=Math.max(.35,Math.min(8,target.y+(e.deltaY>0?-.25:.25)));}else distance=Math.max(5,Math.min(420,distance*(e.deltaY>0?1.12:.9)));cameraUpdate();}function keydown(e){if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase()))return;if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;if(camMode!=='first-person')return;e.preventDefault();keys.add(e.key.toLowerCase());}function keyup(e){keys.delete(e.key.toLowerCase());}document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','3D-мир DREAMSCAPE. Кликните и используйте WASD для перемещения в режиме от первого лица.');const context=e=>e.preventDefault();canvas.style.touchAction='none';canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('contextmenu',context);
    const resize=()=>{if(!runtime)return;camera.aspect=Math.max(1,panel.clientWidth)/Math.max(1,panel.clientHeight);camera.updateProjectionMatrix();renderer.setSize(Math.max(1,panel.clientWidth),Math.max(1,panel.clientHeight));};const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;if(ro)ro.observe(panel);else window.addEventListener('resize',resize);
    const path=roomRecords.map(r=>new THREE.Vector3(r.x,4,0));let raf=0;function animate(){raf=requestAnimationFrame(animate);const t=performance.now()*.001;if(camMode==='first-person'&&keys.size){const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),step=.13;if(keys.has('w')||keys.has('arrowup'))target.addScaledVector(forward,step);if(keys.has('s')||keys.has('arrowdown'))target.addScaledVector(forward,-step);if(keys.has('d')||keys.has('arrowright'))target.addScaledVector(right,step);if(keys.has('a')||keys.has('arrowleft'))target.addScaledVector(right,-step);cameraUpdate();}actorGroups.forEach(a=>{if(/ид[её]т|ходит|бежит|перемещ|walk|run/.test(a.action)){a.g.position.x=a.x+Math.sin(t*1.7+a.phase)*.28;a.g.rotation.y=Math.sin(t*1.7+a.phase)*.16;}if(/летит|парит|плыв[её]т|fly|float/.test(a.action))a.g.position.y=a.y+.35+Math.sin(t*2+a.phase)*.18;if(/прыгает|jump/.test(a.action))a.g.position.y=a.y+Math.max(0,Math.sin(t*2+a.phase))*.55;if(/падает|fall/.test(a.action))a.g.rotation.z=Math.sin(t*.8+a.phase)*.12;} );if(playing&&path.length){playTimer+=.012;const u=Math.min(1,playTimer);const f=u*(path.length-1),idx=Math.min(path.length-1,Math.floor(f)),next=Math.min(path.length-1,idx+1),t2=f-idx;target.lerpVectors(path[idx],path[next],t2);cameraUpdate();if(u>=1)playing=false;}renderer.render(scene,camera);}animate();
    runtime={raf,ro,resize,renderer,scene,camera,down,move,up,wheel,context,keydown,keyup,roomRecords,path,play(){playing=true;playTimer=0;},stop(){playing=false;},reset(){yaw=.65;pitch=.32;distance=75;camMode='overview';target.set((scenes.length-1)*9,1,0);updateCameraButton();cameraUpdate();},moveBy(direction){if(camMode!=='first-person')return;const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));if(direction==='forward')target.addScaledVector(forward,1.1);if(direction==='back')target.addScaledVector(forward,-1.1);if(direction==='left')target.addScaledVector(right,-1.1);if(direction==='right')target.addScaledVector(right,1.1);cameraUpdate();},setCamera(mode){camMode=mode;const r=roomRecords[activeScene];if(r&&mode==='first-person')target.set(r.x,1.65,0);else if(r)target.set(r.x,1,0);distance=28;updateCameraButton();cameraUpdate();},selectScene(i){activeScene=Math.max(0,Math.min(roomRecords.length-1,i));const r=roomRecords[activeScene];if(r){target.set(r.x,1,0);distance=28;cameraUpdate();}},modelSummary,loadModels:async()=>{for(const rec of modelFiles){if(runtime?.scene!==scene)return;try{const root=await loadModel(rec,scene,media);if(runtime?.scene!==scene){disposeResources(root);return;}scene.add(root);imported.push(root);root.traverse(o=>{if(o.isMesh)pickables.push(o);});modelSummary.push(summarizeModel(root));loadedModels++;}catch(e){if(runtime?.scene!==scene)return;modelErrors.push(rec.name+': '+e.message);console.warn('3D model load failed',rec.name,e);}}if(runtime?.scene!==scene)return;if(modelErrors.length){const el=document.getElementById('dsSelection');if(el)el.textContent='Не удалось загрузить некоторые модели: '+modelErrors.join(' · ');}renderer.render(scene,camera);}};
    runtime.modelLoadPromise=runtime.loadModels();try{addDrawingOverlays(scene,dream);}catch(e){console.warn(e);}
    const summary=document.getElementById('dsSourceSummary');if(summary)summary.textContent=`${scenes.length} сцен · ${characters.length} структурированных персонажей · ${locations.length} карточек локаций · ${objects.length} описанных объектов · ${modelFiles.length} 3D-файлов`;
    const confidence=document.getElementById('dsConfidence');if(confidence){const fields=[...characters,...locations,...objects].reduce((n,x)=>n+Object.values(x||{}).filter(v=>typeof v==='string'&&v.trim()).length,0);const audit=S.dreamscape?.procedural?.auditGraph({scenes,locations,characters,objects,unknowns:aiGraph.unknowns||[]});const gaps=audit?.missingPlacements?.length||0,unresolved=audit?.unresolvedRelations?.length||0;confidence.textContent=`Структурная заполненность: размещены ${audit?.placedEntities||0} из ${audit?.expectedEntities||0} персонажей и объектов (${audit?.placementCoverage??100}%). Точные координаты указаны для ${audit?.explicitPositions||0} из ${audit?.placementRecords||0} размещений; покрытия confidence: ${audit?.confidenceCoverage||0}%. ${gaps?'Без заданной позиции (будут размещены процедурно): '+audit.missingPlacements.slice(0,5).map(x=>x.entity).join(', ')+'. ':'Пробелов в списке размещений нет. '}${unresolved?'Не найдены ссылки пространственных отношений: '+unresolved+'. ':''}${audit?.unknowns?'Неизвестные детали, отмеченные ИИ: '+audit.unknowns+'. ':''}${modelFiles.length?'Импортированных 3D-референсов: '+modelFiles.length+'. ':'3D-референсов нет; используются процедурные формы. '}Заполнено ${fields} описательных полей. Показатели оценивают полноту структуры, а не истинность реконструкции.`;}
    renderSceneTimeline(scenes);selectScene(activeScene,false);
  }
  function renderSceneTimeline(scenes){const range=document.getElementById('dsTimeline'),list=document.getElementById('dsSceneList');if(!range||!list)return;range.max=Math.max(0,scenes.length-1);range.value=String(Math.min(activeScene,scenes.length-1));list.innerHTML=scenes.map((s,i)=>`<button class="dreamsim-scene-chip ${i===activeScene?'active':''}" data-scene="${i}">${i+1}. ${esc(s.title||s.location||'Сцена '+(i+1))}</button>`).join('');list.querySelectorAll('[data-scene]').forEach(b=>b.addEventListener('click',()=>selectScene(Number(b.dataset.scene),true)));}
  function selectScene(index,moveCamera){const d=currentDream();if(!d)return;const scenes=normalizeScenes(d);activeScene=Math.max(0,Math.min(scenes.length-1,index));const s=scenes[activeScene]||{};const title=document.getElementById('dsSceneTitle'),counter=document.getElementById('dsSceneCounter'),range=document.getElementById('dsTimeline');if(title)title.textContent=s.title||s.location||'Сцена';if(counter)counter.textContent=`${activeScene+1} / ${scenes.length}`;if(range)range.value=String(activeScene);document.querySelectorAll('.dreamsim-scene-chip').forEach((b,i)=>b.classList.toggle('active',i===activeScene));if(moveCamera)runtime?.selectScene(activeScene);}

  async function addDrawingOverlays(scene, dream){
    try{
      const drawings=(S.modules.media?.listDrawings?.(dream.id)||[]).filter(m=>m);
      if(!drawings.length)return;
      let idx=0;
      for(const rec of drawings.slice(0,4)){
        const info=S.modules.media.bindingInfo(rec);
        const ov=info.overlay||{};
        if(ov.enabled===false) continue;
        const blob=await S.infrastructure.idb.getMediaBlob(rec.id);
        if(!blob?.blob && !blob) continue;
        const file=blob?.blob||blob;
        if(!file || !(file instanceof Blob)) continue;
        const url=URL.createObjectURL(file);
        const loader=new THREE.TextureLoader();
        await new Promise(resolve=>{
          loader.load(url, tex=>{
            try{
              tex.colorSpace=THREE.SRGBColorSpace||tex.colorSpace;
              const w=2.5*(ov.scale||1), h=2.5*(ov.scale||1);
              const geo=new THREE.PlaneGeometry(w,h);
              const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:ov.opacity??0.65,side:THREE.DoubleSide,depthWrite:false});
              const mesh=new THREE.Mesh(geo,mat);
              const pos=ov.position||[0,0.02+idx*0.01,0];
              mesh.position.set(pos[0]||0, pos[1]||0.02, pos[2]||0);
              const rot=ov.rotation||[-Math.PI/2,0,0];
              mesh.rotation.set(rot[0],rot[1]||0,rot[2]||0);
              mesh.userData={kind:'drawing-overlay',name:rec.name||'drawing',details:info};
              scene.add(mesh);
              idx++;
            }finally{URL.revokeObjectURL(url);resolve();}
          },undefined,()=>{URL.revokeObjectURL(url);resolve();});
        });
      }
    }catch(e){console.warn('drawing overlay failed',e);}
  }

  function rebuild(){activeScene=0;makeScene();}
  function updateCameraButton(){const b=document.getElementById('dsCamera');if(b)b.textContent=camMode==='first-person'?'Камера: от первого лица':'Камера: обзор';}function toggleCameraMode(){runtime?.setCamera(camMode==='first-person'?'overview':'first-person');}function playPath(){runtime?.play();}function stopPlay(){runtime?.stop();}function resetCamera(){runtime?.reset();}
  async function uploadModel(){
    const files=[...(document.getElementById('dsFile')?.files||[])],dream=currentDream();
    if(!files.length||!dream){S.utils.toast('Выбери файл и сон');return;}
    const maxFile=25*1024*1024,maxBatch=50*1024*1024,maxCount=8;
    const allowed=new Set(['glb','gltf','obj','stl','json','bin','png','jpg','jpeg','webp','svg','pdf']);
    const total=files.reduce((sum,file)=>sum+(Number(file.size)||0),0);
    if(files.length>maxCount){S.utils.toast('За один раз можно добавить не более 8 файлов.');return;}
    if(files.some(file=>file.size>maxFile)){S.utils.toast('Размер одного файла не должен превышать 25 МБ.');return;}
    if(total>maxBatch){S.utils.toast('Общий размер выбранных файлов не должен превышать 50 МБ.');return;}
    if(files.some(file=>!allowed.has(String(file.name.split('.').pop()||'').toLowerCase()))){S.utils.toast('Формат одного из файлов не поддерживается.');return;}
    try{for(const file of files){const id='med_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);await S.infrastructure.idb.putMediaBlob({id,blob:file,name:file.name,type:file.type,size:file.size});S.store.updateData(data=>{data.media.unshift({id,name:file.name,type:file.type,size:file.size,dreamId:dream.id,note:'Файл-референс 3D Dream Scene',date:S.utils.today(),category:/\.(glb|gltf|obj|stl|json)$/i.test(file.name)?'3d-model':'reference'});});}S.utils.toast(files.length+' файл(ов) сохранено и привязано к выбранному сну');renderFiles();rebuild();}
    catch(e){S.utils.toast('Не удалось сохранить файл: '+e.message);}
  }
  function renderFiles(){const d=currentDream(),box=document.getElementById('dsFiles');if(!box||!d)return;const files=(S.store.data().media||[]).filter(m=>m.dreamId===d.id);box.innerHTML=files.map(f=>`<div class="dreamsim-file"><span>${esc(f.name)}<small>${Math.round((f.size||0)/1024)} KB</small></span><span><button class="btn btn-sm" data-open-file="${esc(f.id)}">Просмотр / скачать</button><button class="btn btn-sm btn-danger" data-remove-file="${esc(f.id)}">×</button></span></div>`).join('')||'<p class="view-sub">К этому сну пока не прикреплены файлы.</p>';box.querySelectorAll('[data-open-file]').forEach(b=>b.addEventListener('click',()=>openAttachment(b.dataset.openFile)));box.querySelectorAll('[data-remove-file]').forEach(b=>b.addEventListener('click',()=>removeAttachment(b.dataset.removeFile)));}
  async function openAttachment(id){try{const rec=await S.infrastructure.idb.getMediaBlob(id);if(!rec?.blob)throw new Error('Файл не найден');const url=URL.createObjectURL(rec.blob),previewable=/\.(png|jpe?g|webp|pdf)$/i.test(rec.name||''),link=document.createElement('a');link.href=url;if(previewable){link.target='_blank';link.rel='noopener noreferrer';}else link.download=rec.name||'stellar-attachment';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){S.utils.toast(e.message);}}
  async function removeAttachment(id){if(!confirm('Удалить вложение из этого сна?'))return;await S.infrastructure.idb.deleteMediaBlob(id);S.store.updateData(data=>{data.media=(data.media||[]).filter(x=>x.id!==id);});renderFiles();rebuild();}


  function validateJsonSchema(value,schema){
    const errors=[];
    function resolveRef(ref){
      if(typeof ref!=='string'||!ref.startsWith('#/'))return null;
      return ref.slice(2).split('/').reduce((node,key)=>node?.[key],schema);
    }
    function visit(current,rule,path,root){
      if(!rule||typeof rule!=='object')return;
      if(rule.$ref){const target=resolveRef(rule.$ref);if(!target){errors.push(path+': неразрешимая ссылка схемы '+rule.$ref);return;}visit(current,target,path,root);return;}
      const types=Array.isArray(rule.type)?rule.type:(rule.type?[rule.type]:[]);
      if(types.length){
        const ok=types.some(type=>type==='null'?current===null:type==='object'?current!==null&&typeof current==='object'&&!Array.isArray(current):type==='array'?Array.isArray(current):type==='integer'?Number.isInteger(current):type==='number'?typeof current==='number'&&Number.isFinite(current):typeof current===type);
        if(!ok){errors.push(path+': тип не соответствует схеме ('+types.join('|')+').');return;}
      }
      if(rule.enum&&!rule.enum.some(item=>item===current))errors.push(path+': значение отсутствует в допустимом списке.');
      if(typeof current==='string'){
        if(rule.minLength!=null&&current.length<rule.minLength)errors.push(path+': строка короче минимума.');
        if(rule.maxLength!=null&&current.length>rule.maxLength)errors.push(path+': строка длиннее максимума.');
      }
      if(typeof current==='number'){
        if(rule.minimum!=null&&current<rule.minimum)errors.push(path+': значение меньше минимума.');
        if(rule.maximum!=null&&current>rule.maximum)errors.push(path+': значение больше максимума.');
      }
      if(Array.isArray(current)){
        if(rule.minItems!=null&&current.length<rule.minItems)errors.push(path+': недостаточно элементов.');
        if(rule.maxItems!=null&&current.length>rule.maxItems)errors.push(path+': слишком много элементов.');
        if(rule.items)current.forEach((item,index)=>visit(item,rule.items,path+'['+index+']',root));
      }
      if(current!==null&&typeof current==='object'&&!Array.isArray(current)){
        for(const key of rule.required||[])if(!Object.hasOwn(current,key))errors.push(path+': отсутствует обязательное поле '+key+'.');
        for(const [key,child] of Object.entries(rule.properties||{}))if(Object.hasOwn(current,key))visit(current[key],child,path+'.'+key,root);
        if(rule.additionalProperties===false){for(const key of Object.keys(current))if(!Object.hasOwn(rule.properties||{},key))errors.push(path+': неизвестное поле '+key+'.');}
      }
    }
    visit(value,schema,'$',value);
    return errors;
  }
  function validateSceneGraph(input){
    const fail=message=>{throw new Error('DREAMSCAPE JSON: '+message);};
    const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
    const text=(value,label,{required=false,max=2000}={})=>{
      if(value==null&&!required)return value;
      if(typeof value!=='string'||(required&&!value.trim()))fail(label+' должен быть '+(required?'непустой строкой':'строкой')+'.');
      if(value.length>max)fail(label+' превышает лимит длины.');
      return value;
    };
    const array=(value,label,{max=500,defaultValue=[]}={})=>{
      if(value==null)return defaultValue;
      if(!Array.isArray(value))fail(label+' должен быть массивом.');
      if(value.length>max)fail(label+' содержит слишком много элементов.');
      return value;
    };
    const vec3=(value,label,{positive=false}={})=>{
      if(value==null)return value;
      if(!Array.isArray(value)||value.length!==3||!value.every(v=>v===null||(typeof v==='number'&&Number.isFinite(v))))fail(label+' должен содержать три конечные координаты или null.');
      if(positive&&value.some(v=>v!==null&&(v<=0||v>200)))fail(label+' должен содержать размеры больше 0 и не более 200 м.');
      if(!positive&&value.some(v=>v!==null&&Math.abs(v)>1000))fail(label+' выходит за безопасный диапазон ±1000 м.');
      return value;
    };
    const confidence=(value,label)=>{
      if(value==null)return value;
      if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)fail(label+' должен быть числом от 0 до 1.');
      return value;
    };
    if(!isObj(input))fail('корневое значение должно быть JSON-объектом.');
    const graph={...input};
    graph.scenes=array(graph.scenes,'scenes',{max:100});
    if(!graph.scenes.length)fail('массив scenes обязателен и не должен быть пустым.');
    const ids=new Set();
    graph.scenes=graph.scenes.map((item,index)=>{
      if(!isObj(item))fail(`scenes[${index}] должен быть объектом.`);
      const scene={...item};
      scene.id=text(scene.id,'scene.id',{max:120})||('scene_'+(index+1));
      if(ids.has(scene.id))fail('идентификаторы сцен должны быть уникальными: '+scene.id+'.');
      ids.add(scene.id);
      scene.order=Number.isInteger(scene.order)?scene.order:index;
      scene.title=text(scene.title,'scene.title',{max:240})||text(scene.location,'scene.location',{max:240})||('Сцена '+(index+1));
      scene.description=text(scene.description,'scene.description',{max:6000})||'';
      if(scene.location!==undefined&&scene.location!==null)text(scene.location,'scene.location',{max:240});
      for(const field of ['actions','characters','objects']){
        scene[field]=array(scene[field],'scene.'+field,{max:200});
        scene[field].forEach((v,i)=>text(v,'scene.'+field+'['+i+']',{required:true,max:500}));
      }
      for(const field of ['characterPlacements','objectPlacements']){
        scene[field]=array(scene[field],'scene.'+field,{max:300});
        const seenPlacements=new Set();
        scene[field]=scene[field].map((placement,i)=>{
          if(!isObj(placement))fail('scene.'+field+'['+i+'] должен быть объектом.');
          const copy={...placement};
          text(copy.name,'scene.'+field+'.name',{required:true,max:240});
          const placementKey=copy.name.trim().toLocaleLowerCase().replace(/\s+/g,' ');
          if(seenPlacements.has(placementKey))fail('повторное размещение сущности '+copy.name+' в '+field+'.');
          seenPlacements.add(placementKey);
          vec3(copy.position,'scene.'+field+'.position');
          if(copy.dimensions!==undefined)vec3(copy.dimensions,'scene.'+field+'.dimensions',{positive:true});
          confidence(copy.confidence,'scene.'+field+'.confidence');
          return copy;
        });
      }
      scene.spatialRelations=array(scene.spatialRelations,'scene.spatialRelations',{max:500});
      scene.spatialRelations=scene.spatialRelations.map((relation,i)=>{
        if(!isObj(relation))fail('scene.spatialRelations['+i+'] должен быть объектом.');
        text(relation.from,'spatialRelations.from',{required:true,max:240});
        text(relation.to,'spatialRelations.to',{required:true,max:240});
        if(relation.from.trim().toLocaleLowerCase()===relation.to.trim().toLocaleLowerCase())fail('пространственное отношение не может связывать объект с самим собой.');
        const allowed=['inside','next_to','opposite','behind','in_front_of','above','below','left_of','right_of','connected_to','visible_from'];
        if(!allowed.includes(relation.relation))fail('неизвестное spatialRelations.relation: '+String(relation.relation)+'.');
        confidence(relation.confidence,'spatialRelations.confidence');
        return relation;
      });
      if(scene.dimensions!==undefined)vec3(scene.dimensions,'scene.dimensions',{positive:true});
      if(scene.camera!==undefined){
        if(!isObj(scene.camera))fail('scene.camera должен быть объектом.');
        if(scene.camera.position!==undefined)vec3(scene.camera.position,'camera.position');
        if(scene.camera.target!==undefined)vec3(scene.camera.target,'camera.target');
      }
      return scene;
    });
    for(const [field,max] of [['locations',200],['characters',200],['objects',500]]){
      graph[field]=array(graph[field],field,{max});
      graph[field]=graph[field].map((item,index)=>{
        if(!isObj(item))fail(field+'['+index+'] должен быть объектом.');
        const copy={...item};
        text(copy.name,field+'['+index+'].name',{required:true,max:240});
        if(copy.position!==undefined)vec3(copy.position,field+'.position');
        if(copy.dimensions!==undefined)vec3(copy.dimensions,field+'.dimensions',{positive:true});
        confidence(copy.confidence,field+'.confidence');
        return copy;
      });
    }
    graph.events=array(graph.events,'events',{max:500});
    graph.events=graph.events.map((event,index)=>{
      if(!isObj(event))fail('events['+index+'] должен быть объектом.');
      const copy={...event};copy.order=Number.isInteger(copy.order)?copy.order:index;
      text(copy.description,'events.description',{required:true,max:2000});
      for(const field of ['actor','location'])if(copy[field]!==undefined&&copy[field]!==null)text(copy[field],'events.'+field,{max:240});
      return copy;
    });
    graph.unknowns=array(graph.unknowns,'unknowns',{max:200});
    graph.unknowns.forEach((v,i)=>text(v,'unknowns['+i+']',{required:true,max:1000}));
    if(graph.provenance!==undefined&&!isObj(graph.provenance))fail('provenance должен быть объектом.');
    graph.provenance={...(graph.provenance||{})};
    for(const field of ['userFacts','inferences','sourceDreamIds'])graph.provenance[field]=array(graph.provenance[field],'provenance.'+field,{max:500});
    if(graph.worldStyle!==undefined&&!isObj(graph.worldStyle))fail('worldStyle должен быть объектом.');
    graph.worldStyle={...(graph.worldStyle||{})};
    graph.worldStyle.palette=array(graph.worldStyle.palette,'worldStyle.palette',{max:32});
    graph.worldStyle.visualNotes=array(graph.worldStyle.visualNotes,'worldStyle.visualNotes',{max:100});
    graph.worldStyle.visualNotes.forEach((v,i)=>text(v,'worldStyle.visualNotes['+i+']',{required:true,max:1000}));
    const schema=window.DREAMSCAPE_SCENE_GRAPH_SCHEMA;
    if(!schema)fail('централизованная JSON Schema не загружена.');
    const schemaErrors=validateJsonSchema(graph,schema);
    if(schemaErrors.length)fail(schemaErrors[0]);
    return graph;
  }
  function parseSceneGraph(raw){
    const content=String(raw??'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    if(!content)throw new Error('Модель вернула пустой результат.');
    if(content.length>180000)throw new Error('Ответ Dreamscape превышает лимит 180 КБ.');
    let parsed;try{parsed=JSON.parse(content);}catch(_){throw new Error('Модель вернула невалидный JSON. Сцена не сохранена.');}
    return validateSceneGraph(parsed);
  }
  async function generateWithAI(){
    const d=currentDream();if(!d){S.utils.toast('Сначала выбери сон');return;}
    const cfg=S.store.data().settings||{},model=String(cfg.dreamscapeAIModel||'Qwen3-1.7B-q4f16_1-MLC');
    const provider=String(cfg.dreamscapeAIProvider||'auto');
    const system=String(cfg.dreamscapeAISystemPrompt||S.prompts?.get('dreamscape')?.systemPrompt||window.S?.DREAMSCAPE_SYSTEM_PROMPT||'').trim();
    if(!system){S.utils.toast('Системный промпт DREAMSCAPE не найден.');return;}
    if(!['auto','openai','anthropic','gemini','webllm','embedded'].includes(provider)){S.utils.toast('Выбран неизвестный AI-провайдер.');return;}
    const prompt={task:'Построй структурированную реконструкцию этого сна для генератора Three.js. Режим реконструкции: '+reconstructionMode+'. Верни все сцены, локации, персонажей, объекты, размещения, spatialRelations, events, provenance, unknowns и worldStyle согласно системной инструкции.',reconstructionMode,coordinateSystem:{x:'left/right',y:'up',z:'depth',units:'meters'},schema:{scenes:[{id:'string',order:0,title:'string',description:'string',location:'string|null',dimensions:[null,null,null],lighting:'string|null',weather:'string|null',timeOfDay:'string|null',actions:['string'],characters:['string'],characterPlacements:[{name:'string',position:[null,null,null],action:'string|null'}],objects:['string'],objectPlacements:[{name:'string',shape:'box|sphere|cylinder|cone|plane|door|stairs|custom',dimensions:[null,null,null],color:'string|null',material:'string|null',position:[null,null,null],source:'user|ai-inference',confidence:0}],spatialRelations:[{from:'string',relation:'inside|next_to|opposite|behind|in_front_of|above|below|left_of|right_of|connected_to|visible_from',to:'string',source:'user|ai-inference',confidence:0}],transition:'string|null',camera:{position:[0,1.6,8],target:[0,1,0]}}],locations:[{name:'string',dimensions:[null,null,null],architecture:'string|null',layout:'string|null',materials:['string'],floorMaterial:'string|null',wallColor:'string|null',lighting:'string|null',confidence:0,source:'user|ai-inference'}],characters:[{name:'string',appearance:'string|null',clothing:'string|null',clothingColor:'string|null',skinTone:'string|null',hair:'string|null',height:'number|null',position:[null,null,null],actions:['string'],confidence:0,source:'user|ai-inference'}],objects:[{name:'string',shape:'string',dimensions:[null,null,null],material:'string|null',color:'string|null',position:[null,null,null],confidence:0,source:'user|ai-inference'}],events:[{order:0,description:'string',actor:'string|null',location:'string|null'}],unknowns:['string'],provenance:{userFacts:[],inferences:[],sourceDreamIds:[]},worldStyle:{mood:null,palette:[],lighting:null,visualNotes:[]}},dream:{id:d.id,title:d.title,date:d.date,description:(d.description||'').slice(0,2400),characters:d.characters,characterDetails:d.characterDetails,locations:d.locations,locationDetails:d.locationDetails,objects:d.objects,objectDetails:d.objectDetails,scenes:d.scenes,emotions:d.emotions,attachments:(S.store.data().media||[]).filter(m=>m.dreamId===d.id).map(m=>({name:m.name,type:m.type,note:m.note,category:m.category})),memoryContext:reconstructionMode==='memory'?(S.memory?.corpus?.search?.([d.title,d.description,...(d.tags||[]),...(d.characters||[]),...(d.locations||[])].join(' '),{limit:8})||[]).filter(x=>x.sourceId!==d.id).map(x=>({id:x.id,sourceType:x.sourceType,source:x.source,title:x.title,date:x.date,description:(x.content||'').slice(0,500),tags:x.tags||[],derivedSummary:x.ai?.summary||''})):[],modelGeometry:runtime?.modelSummary||[]}};
    const out=document.getElementById('dsSelection'),btn=document.getElementById('dsAI');
    const isCloud=provider!=='webllm'&&provider!=='embedded';
    if(btn){btn.disabled=true;btn.textContent=isCloud?'Запрос к '+provider+'…':(provider==='embedded'?'Встроенный анализатор…':'Локальный ИИ…');}
    if(out)out.textContent=isCloud?'Отправляю описание выбранного сна на локальный сервер STELLAR для облачной генерации. API-ключи остаются на сервере.':(provider==='embedded'?'Встроенный локальный анализатор (без нейросети, полностью офлайн)…':'Пробую WebLLM; при ошибке — встроенный офлайн-анализатор.');
    let providerUsed=provider,modelUsed=model,fallbackUsed=false;
    try{
      let raw;
      if(isCloud){
        if(!S.ai?.orchestrator?.generateCloud)throw new Error('Cloud AI client не загружен. Обнови приложение.');
        const result=await S.ai.orchestrator.generateCloud({task:'dreamscape',provider,system,prompt,json:true,maxTokens:5000,allowFallback:true});
        raw=result.text;providerUsed=result.provider;modelUsed=result.model;fallbackUsed=!!result.fallbackUsed;
      }else if(provider==='embedded'){
        const emb=window.DREAMSCAPE_EMBEDDED_AI||S.dreamscape?.embeddedAI;
        if(!emb)throw new Error('Встроенный анализатор не загружен.');
        raw=await emb.generate({dream:d,mode:reconstructionMode,system,json:true});
        providerUsed='embedded-js';modelUsed='embedded-v1';
      }else{
        // webllm with automatic embedded fallback (true offline guarantee)
        let usedEmbedded=false;
        try{
          const api=window.DREAMSCAPE_LOCAL_AI;
          if(!api)throw new Error('WebLLM модуль не загружен');
          raw=await api.generate({model,system,prompt,onProgress:report=>{if(out)out.textContent='Подготовка локальной модели: '+(report?.text||'загрузка')+(Number.isFinite(report?.progress)?' · '+Math.round(report.progress*100)+'%':'');}});
          providerUsed='webllm-local';
        }catch(webllmErr){
          const emb=window.DREAMSCAPE_EMBEDDED_AI||S.dreamscape?.embeddedAI;
          if(!emb)throw webllmErr;
          if(out)out.textContent='WebLLM недоступен ('+webllmErr.message+'). Запускаю встроенный офлайн-анализатор…';
          raw=await emb.generate({dream:d,mode:reconstructionMode,system,json:true});
          providerUsed='embedded-js-fallback';modelUsed='embedded-v1';fallbackUsed=true;usedEmbedded=true;
        }
      }
      const parsed=parseSceneGraph(raw);
      S.store.updateData(data=>{const dream=data.dreams.find(x=>x.id===d.id);if(dream)dream.generatedSceneGraph={...parsed,reconstructionMode,generatedAt:new Date().toISOString(),model:modelUsed,provider:providerUsed,fallbackUsed,sourceDreamId:d.id,sourceDescriptionHash:S.utils.hash?S.utils.hash(d.description||''):null};});
      if(out)out.textContent=`${isCloud?'Облачный':'Локальный'} ИИ (${providerUsed}${fallbackUsed?' · fallback':''}) построил ${parsed.scenes.length} сцен, ${parsed.locations.length} локаций и ${parsed.objects.length} объектов. ${parsed.unknowns.length?'Нужно уточнить: '+parsed.unknowns.join('; '):'Пробелов в описании не отмечено.'} Перестраиваю 3D-превью.`;
      S.utils.toast('DREAMSCAPE: реконструкция прошла проверку JSON');rebuild();
    }catch(e){
      if(out)out.textContent='Не удалось построить мир: '+e.message+(isCloud?' Проверь запуск npm start, настройки .env и доступность выбранного облачного провайдера.':' Проверь поддержку WebGPU, bundle и свободную память.');
      S.utils.toast('DREAMSCAPE: '+e.message);
    }finally{if(btn){btn.disabled=false;btn.textContent='Построить 3D-мир ИИ';}}
  }


  function exportSceneJson(){
    const d=currentDream();
    if(!d){S.utils.toast('Нет выбранного сна');return;}
    const graph=d.generatedSceneGraph||{scenes:normalizeScenes(d),note:'Нет AI graph — экспортированы нормализованные сцены дневника'};
    const blob=new Blob([JSON.stringify({product:'DREAMSPACE',dreamId:d.id,title:d.title,visualMode,reconstructionMode,graph},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dreamspace-scene-'+(d.id||'x')+'.json';a.click();URL.revokeObjectURL(a.href);
    S.utils.toast('JSON сцены сохранён');
  }
  function buildProceduralGltfFromScene(scene){
    const positions=[]; const indices=[];
    scene.traverse(obj=>{
      if(!obj.isMesh||!obj.geometry)return;
      const g=obj.geometry; const p=g.parameters||{};
      if(g.type!=='BoxGeometry' && p.width==null)return;
      const w=p.width||1,h=p.height||1,d=p.depth||1;
      const hx=w/2,hy=h/2,hz=d/2;
      obj.updateWorldMatrix?.(true,false);
      const e=obj.matrixWorld.elements;
      const tx=e[12],ty=e[13],tz=e[14];
      const base=positions.length/3;
      const verts=[-hx,-hy,hz, hx,-hy,hz, hx,hy,hz, -hx,hy,hz, -hx,-hy,-hz, -hx,hy,-hz, hx,hy,-hz, hx,-hy,-hz];
      for(let i=0;i<verts.length;i+=3){positions.push(verts[i]+tx,verts[i+1]+ty,verts[i+2]+tz);}
      indices.push(...[0,1,2,0,2,3,4,5,6,4,6,7,0,3,5,0,5,4,1,7,6,1,6,2,3,2,6,3,6,5,0,4,7,0,7,1].map(x=>x+base));
    });
    if(!positions.length)return null;
    let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<positions.length;i+=3){for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a]);}}
    const posArr=new Float32Array(positions);
    const idxArr=positions.length/3>65535?new Uint32Array(indices):new Uint16Array(indices);
    const posBytes=new Uint8Array(posArr.buffer.slice(0));
    const idxBytes=new Uint8Array(idxArr.buffer.slice(0));
    // pad idx to 4-byte align
    const pad=(4-(idxBytes.length%4))%4;
    const combined=new Uint8Array(posBytes.length+idxBytes.length+pad);
    combined.set(posBytes,0); combined.set(idxBytes,posBytes.length);
    let binary=''; for(let i=0;i<combined.length;i++) binary+=String.fromCharCode(combined[i]);
    const componentType=idxArr instanceof Uint32Array?5125:5123;
    return {
      asset:{version:'2.0',generator:'DREAMSPACE-procedural'},
      buffers:[{byteLength:combined.length,uri:'data:application/octet-stream;base64,'+btoa(binary)}],
      bufferViews:[
        {buffer:0,byteOffset:0,byteLength:posBytes.length,target:34962},
        {buffer:0,byteOffset:posBytes.length,byteLength:idxBytes.length,target:34963}
      ],
      accessors:[
        {bufferView:0,componentType:5126,count:positions.length/3,type:'VEC3',min:min,max:max},
        {bufferView:1,componentType:componentType,count:indices.length,type:'SCALAR'}
      ],
      materials:[{pbrMetallicRoughness:{baseColorFactor:[0.55,0.6,0.75,1],metallicFactor:0,roughnessFactor:0.85}}],
      meshes:[{primitives:[{attributes:{POSITION:0},indices:1,material:0,mode:4}]}],
      nodes:[{mesh:0}],
      scenes:[{nodes:[0]}],
      scene:0
    };
  }
  async function exportSceneGlb(){
    if(!runtime?.scene){S.utils.toast('Сцена ещё не построена');return;}
    try{
      if(typeof THREE.GLTFExporter==='function'){
        const exporter=new THREE.GLTFExporter();
        exporter.parse(runtime.scene,(result)=>{
          const blob=result instanceof ArrayBuffer?new Blob([result],{type:'model/gltf-binary'}):new Blob([JSON.stringify(result)],{type:'model/gltf+json'});
          const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dreamspace-scene.'+(result instanceof ArrayBuffer?'glb':'gltf');a.click();URL.revokeObjectURL(a.href);
          S.utils.toast('Сцена экспортирована');
        },(err)=>{console.error(err);S.utils.toast('Ошибка экспорта: '+err.message);exportSceneJson();},{binary:true});
        return;
      }
      const gltf=buildProceduralGltfFromScene(runtime.scene);
      if(!gltf){S.utils.toast('Нет процедурной геометрии — JSON');return exportSceneJson();}
      const blob=new Blob([JSON.stringify(gltf,null,2)],{type:'model/gltf+json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dreamspace-scene.gltf';a.click();URL.revokeObjectURL(a.href);
      S.utils.toast('glTF (процедурные боксы) сохранён');
    }catch(e){S.utils.toast('Экспорт недоступен: '+e.message);exportSceneJson();}
  }

  return {render,enter,leave,rebuild,toggleCameraMode,playPath,stopPlay,resetCamera,selectScene,uploadModel,generateWithAI,parseSceneGraph,validateSceneGraph,validateJsonSchema,openAttachment,removeAttachment,exportSceneGlb,exportSceneJson};
})();
