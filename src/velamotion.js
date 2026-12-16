'use strict';
// The same static buffers serve the player, opponent, showroom and best-lap shadow.
// Each receives an independent set of load uniforms. Only shape keys change in a hit.
const atelierParts = new Map(),islandParts=new Map();
async function unpackVela(asset){
  const panelFields=unpackFolds(foldPack);
  const raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(asset.data):
    Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0));
  const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes=await new Response(stream).arrayBuffer();
  if(bytes.byteLength!==asset.bytes||asset.version!==2)throw Error('Invalid Vela pack');
  delete asset.data;
  let byte=0;
  function fixed(n){
    const a=new Int16Array(bytes,byte,n);
    byte+=n*2;return a;
  }
  for(const [piece,mat,n,t,teamN,teamT] of asset.groups){
    const g=new T.BufferGeometry();
    const p=fixed(3*n), xyz=new Float32Array(p.length);
    for(let i=0;i<p.length;i++)xyz[i]=p[i]*.0001;
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    // Pad normalized normals and colours for four-lane input formats.
    const norm=fixed(3*n),normal=new Int16Array(4*n),color=fixed(3*n),tint=new Uint8Array(4*n);
    for(let i=0,k=0;i<norm.length;i+=3,k+=4){
      normal[k]=norm[i];normal[k+1]=norm[i+1];normal[k+2]=norm[i+2];
      tint[k]=color[i];tint[k+1]=color[i+1];tint[k+2]=color[i+2];
    }
    g.setAttribute('normal',new T.BufferAttribute(normal,4,true));
    g.setAttribute('tint',new T.BufferAttribute(tint,4,true));
    const u=fixed(2*n),uv=new Float32Array(u.length);
    for(let i=0;i<u.length;i++)uv[i]=u[i]/4096;
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    if(['body','sport','wing'].includes(piece)){
      for(let channel of ['leftKey','rightKey','crossKey'])
        g.setAttribute(channel,new T.BufferAttribute(fixed(4*n),4,true));
    }
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,byte,t*3),1));byte+=t*6;
    g.computeBoundingSphere();
    if(piece==='body'&&mat==='paint')attachFolds(g,await panelFields);
    if(g.hasAttribute('leftKey')){
      const mask=new Uint8Array(n),idx=g.index.array,parts=new Map();
      for(let [area,pass,bit,start,count] of asset.islands){
        if(piece!==area||pass!==mat)continue;
        if(!parts.has(bit))parts.set(bit,[]);
        const list=parts.get(bit);
        for(let i=start;i<start+count;i++){list.push(idx[i]);mask[idx[i]]=bit;}
      }
      g.setAttribute('fixture',new T.BufferAttribute(mask,1,true));
      // Collision pieces borrow every vertex stream, including normals and livery.
      // Their only additional storage on the device is a small index list.
      for(let [bit,list] of parts){
        if(bit>=128)continue;
        const island=new T.BufferGeometry();
        for(let name in g.attributes)island.setAttribute(name,g.attributes[name]);
        island.setIndex(list);island.computeBoundingSphere();
        if(!islandParts.has(bit))islandParts.set(bit,[]);
        islandParts.get(bit).push({island,source:g,kit:piece!=='body'});
      }
    }
    if(teamN!=null){
      const squad={attributes:{},index:{array:g.index.array.subarray(0,teamT*3),count:teamT*3}};
      for(let [name,a] of Object.entries(g.attributes))
        squad.attributes[name]=new T.BufferAttribute(a.array.subarray(0,teamN*a.itemSize),a.itemSize,a.normalized);
      squadSource.set(g,squad);
    }
    prepareEyes(piece+'/'+mat,g);
    if(!atelierParts.has(piece))atelierParts.set(piece,[]);
    atelierParts.get(piece).push([mat,g]);
  }
  if(byte!==asset.bytes)throw Error('Vela stream size');
}
function installGroup(group,key){
  for(let [material,geometry] of atelierParts.get(key)||[]){
    const m=new T.Mesh(geometry,mats[material==='pilot'||material==='service'?'trim':material]);m.name='Vela '+key+' / '+material;
    group.add(m);
  }
}
function makeCar(parent=scene){
  const car=new T.Group(),body=new T.Group(),kit=new T.Group(),wing=new T.Group();
  parent.add(car);car.add(body);body.add(kit);kit.add(wing);
  installGroup(body,'body');installGroup(kit,'sport');installGroup(wing,'wing');
  const model=assembleCar(car,body,[],kit,false);
  model.wing=wing;model.service=body.getObjectByName('Vela body / service');
  if(model.service)model.service.visible=false;
  cacheEyes(model);
  return model;
}
// Key weights correspond to longitudinal left, longitudinal right and a
// lateral strike. A point's quadrant determines which loads can affect it.
const keyDisplacement=`
  localMetal=position;
  vec3 displaced=position;
  scuff=0.;
  if(hasDent>.001){
    vec3 wing=step(0.,position.z)*vec3(1.);
    float l=mix(leftSide.x,leftSide.z,wing.x);
    float r=mix(rightSide.x,rightSide.z,wing.x);
    float door=mix(leftSide.y,rightSide.y,step(0.,position.x));
    vec4 jig=(leftKey*l+rightKey*r+crossKey*door)*3.2767;
    float bitValue=floor(fixture*255.+.5);
    displaced+=jig.xyz;
    scuff=clamp(jig.w,0.,1.);
    if(uv.x>4.46||(bitValue>.5&&mod(floor(detached/bitValue),2.)>.5))displaced=vec3(0.,.34,0.);
  }
  vec4 p=modelMatrix*vec4(displaced,1.);
`;
const keyAttributes='attribute vec4 leftKey,rightKey,crossKey; attribute float fixture; uniform float detached;\n';
