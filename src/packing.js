'use strict';
// Account only unique typed buffers, not total graphics or process memory.
function staticBuffers(visit){
  const seen=new Set();
  const accept=(g,mat)=>{
    if(!g||seen.has(g))return;
    seen.add(g);
    visit(g,mat);
  };
  scene.traverse(o=>{
    if(o.isMesh&&o.geometry)accept(o.geometry,o.material);
  });
  for(let t of groundLOD)if(!t.batch){
    accept(t.near,mats.land);accept(t.mid,mats.land);accept(t.far,mats.land);
  }
}
function measureStatic(){
  const stats={},byAttribute={};
  const materials=new Map(Object.entries(mats).map(([k,v])=>[v,k]));
  let total=0;
  const buffers=new Set();
  staticBuffers((g,mat)=>{
    let tag=materials.get(mat)||'other';
    let row=stats[tag]??={bytes:0,meshes:0,verts:0,tri:0,tintOver:0,uvOver:0,uvRange:0};
    row.meshes++;row.verts+=g.attributes.position.count;row.tri+=g.index?g.index.count/3:0;
    for(let [key,item] of Object.entries({...g.attributes,index:g.index})){
      if(!item)continue;
      let a=item.array;if(buffers.has(a.buffer))continue;
      buffers.add(a.buffer);
      total+=a.byteLength;
      row.bytes+=a.byteLength;byAttribute[key]=(byAttribute[key]||0)+a.byteLength;
      if(key==='uv'||key==='tint'){
        let m=0,over=false;
        for(let i=0;i<a.length;i++){m=max(m,abs(a[i]));if(a[i]<0||a[i]>1)over=true;}
        if(key==='uv')row.uvRange=+max(row.uvRange,m).toFixed(3);
        if(over)row[key+'Over']+=item.count;
      }
    }
  });
  return {total,byAttribute,stats};
}
// The grid's middle and far triangles already land on vertices of the
// highest-detail patch. Keep three independent, cullable index ranges but
// fetch identical XYZ, normal, UV morph and shade values from the first.
// The common vertex shader uses world coordinates and every matrix in this
// batch is the identity. Do not use this for per-instance transforms.
function foldTerrain(batch,entries){
  const g=batch.geometry;
  const {position,normal,uv,tint}=g.attributes;
  const map=new Uint32Array(position.count),keep=new Uint32Array(position.count);
  let offset=0,used=0;
  const copy=(i)=>{keep[used]=i;map[i]=used++;};
  const same=(a,b)=>{
    for(let s of [position,normal,uv,tint]){
      const n=s.itemSize,t=s.array;
      for(let j=0;j<n;j++)if(t[a*n+j]!==t[b*n+j])return false;
    }
    return true;
  };
  for(let {tile,elements} of entries){
    let start=offset;
    for(let k=0;k<elements.length;k++){
      const count=elements[k].attributes.position.count,step=k===1?4:2,width=32/step+1;
      for(let j=0;j<count;j++){
        if(!tile||!k||j>=width**2){copy(offset++);continue;}
        const a=start+((j%width)+33*floor(j/width))*step;
        if(same(a,offset))map[offset++]=map[a];else copy(offset++);
      }
    }
  }
  if(offset!==position.count||used>=position.count)return;
  const idx=g.index.array;
  for(let i=0;i<idx.length;i++)idx[i]=map[idx[i]];
  for(let [key,attr] of Object.entries(g.attributes)){
    const n=attr.itemSize,src=attr.array,srcType=src.constructor,dst=new srcType(n*used);
    for(let i=0;i<used;i++)for(let j=0;j<n;j++)dst[i*n+j]=src[keep[i]*n+j];
    g.setAttribute(key,new T.BufferAttribute(dst,n,attr.normalized));
  }
}
function vertexStreams(g,m){
  const a=g.attributes;
  if(!a.normal||!a.tint||a.position.count<24||g.isInstancedBufferGeometry)return;
  const size=a.position.count;
  let fixed=m===mats.land||m===mats.flat||m===mats.lit||m===mats.sail||m===mats.crag
      ||m===mats.wall||m===mats.facade||m===mats.tile||m===mats.stone;
  if(!fixed)return;
  // Every stream has a 4-byte stride or a multiple thereof on ANGLE.
  // Road highlights and the moving car keep full precision.
  if(m===mats.flat||m===mats.lit||m===mats.sail||m===mats.crag)g.deleteAttribute('uv');
  if(m===mats.lit||m===mats.sail)g.deleteAttribute('normal');
  else{
    let raw=a.normal.array,packed=new Int8Array(4*size);
    for(let i=0,j=0;i<raw.length;i+=3,j+=4){
      packed[j]=round(raw[i]*127);
      packed[j+1]=round(raw[i+1]*127);
      packed[j+2]=round(raw[i+2]*127);
    }
    g.setAttribute('normal',new T.BufferAttribute(packed,4,true));
  }
  if(m===mats.flat||m===mats.land){
    let raw=a.tint.array,packed=new Uint8Array(4*size);
    const gain=m===mats.land?240:255;
    for(let i=0,j=0;i<raw.length;i+=3,j+=4){
      packed[j]=clamp(round(raw[i]*gain),0,255);
      packed[j+1]=clamp(round(raw[i+1]*gain),0,255);
      packed[j+2]=clamp(round(raw[i+2]*gain),0,255);
    }
    g.setAttribute('tint',new T.BufferAttribute(packed,4,true));
  }
  if(m===mats.land&&typeof Float16Array!=='undefined'){
    let bytes=new Float16Array(a.uv.array);
    g.setAttribute('uv',new T.Float16BufferAttribute(new Uint16Array(bytes.buffer),2));
  }
}
function packingMode(){
  return window.runQA?+(options.pack??2):2;
}
function packDistrict(){
  const capture=window.runQA&&options.auditMemory;
  const t=performance.now();
  if(capture)window.beforePack=measureStatic();
  if(packingMode()>1){
    staticBuffers(vertexStreams);
    mats.land.vertexShader=mats.land.vertexShader.replace('C=tint;','C=tint*1.0625;');
  }
  if(capture)window.afterPack={...measureStatic(),elapsed:performance.now()-t};
}
