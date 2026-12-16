'use strict';
// Geometry copies below share all attributes. Index windows neither change
// normals nor reposition vertices. The regular list remains the fallback.
const visibilitySets=new WeakMap();
function prepareEyes(key,geo){
  const spans=eyeLists.passes[key];
  if(!spans)return;
  const radial=!key.startsWith('body/')&&!key.startsWith('sport/');
  const lists=[],n=geo.index.count;
  const mask=new Uint8Array(n/3);
  for(let i=0;i<spans.length;i+=3)mask.fill(spans[i+2],spans[i],spans[i+1]);
  for(let i=0;i<(radial?1:eyeLists.cells.length);i++){
    const bit=1<<i;
    let drop=0;
    for(let tag of mask)if(tag&bit)drop+=3;
    if(drop===0){lists.push(geo);continue}
    if(drop===n){lists.push(null);continue}
    const idx=new Uint16Array(n-drop),src=geo.index.array;
    let t=0;
    for(let k=0;k<mask.length;k++)if(!(mask[k]&bit)){
      idx[t++]=src[k*3];idx[t++]=src[k*3+1];idx[t++]=src[k*3+2];
    }
    const g=new T.BufferGeometry();
    for(let name in geo.attributes)g.setAttribute(name,geo.attributes[name]);
    g.setIndex(new T.BufferAttribute(idx,1));
    g.boundingSphere=geo.boundingSphere;
    lists.push(g);
  }
  visibilitySets.set(geo,lists);
}
function cacheEyes(m){
  const groups=[];
  function add(root,plane=null){
    const nodes=[];
    root.traverse(o=>{
      const lists=visibilitySets.get(o.geometry);
      if(lists)nodes.push({o,lists,full:o.geometry});
    });
    groups.push({root,plane,nodes});
  }
  add(m.body);
  for(let w of m.wheels)add(w.hub,w.front?.154:.166);
  m.cells=groups;
}
const eyeView={p:V(),index:-1,drop:0,restore:[],enabled:true,pristine:[],fast:true};
function selectEyes(c,camObject=camera){
  const v=eyeView;
  v.index=-1;v.drop=0;
  if(!model.cells||!model.car.visible||driverView)return;
  if(v.enabled&&v.fast&&!(window.runQA&&options.skinOnly==='0')&&!c.damageMask&&!c.coach&&!c.dents.some(x=>x>.0001)){
    for(let pane of model.body.brandPanels){
      if(c.abrasion&&pane.loaded.userData.part===-1)continue;
      pane.o.material=pane.clean;
      v.pristine.push(pane);
    }
  }
  if(!v.enabled||(window.runQA&&options.eyes==='0'))return;
  for(let {root,plane,nodes} of model.cells){
    if(plane===null&&(c.damageMask||c.coach||c.dents.some(x=>x>.0001)))continue;
    const p=root.worldToLocal(v.p.copy(camObject.position));
    let k=-1;
    if(plane!==null){if(p.x>plane)continue;k=0;}
    else{
      // No assumptions about road gradient, spring travel or camera ID.
      const cells=eyeLists.cells;
      for(let j=0;j<cells.length;j++){
        const a=cells[j];
        if(abs(p.x)<=a[0]&&p.y>=a[1]&&p.y<=a[2]&&p.z>=a[3]&&p.z<=a[4]){k=j;break;}
      }
      if(k===-1)continue;
      v.index=k;
    }
    for(let node of nodes){
      const {o,lists,full}=node,next=lists[k];
      if(!o.visible||next===full)continue;
      if(next)o.geometry=next;
      else o.visible=false;
      v.drop+=(full.index.count-(next?.index.count||0))/3;
      v.restore.push(node);
    }
  }
}
function restoreEyes(){
  for(let node of eyeView.restore){
    node.o.visible=true;node.o.geometry=node.full;
  }
  eyeView.restore.length=0;
  for(let pane of eyeView.pristine)pane.o.material=pane.loaded;
  eyeView.pristine.length=0;
}
