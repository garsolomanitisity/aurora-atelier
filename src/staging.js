'use strict';
// Aurora keeps a single renderer. Only immutable world resources are eligible.
// Changing camera, weather, detail level and shadow pass uses the same WebGL
// context. WebGL context loss already requires a reload. No draw's dynamic
// arrays or potentially regenerated render targets participate.
const staging={streams:0,streamBytes:0,images:0,imageBytes:0,mips:0};
function stagingMode(){
  return window.runQA?+(options.stage??3):3;
}
function clearStaticBuffer(){
  // Preserve the component type for r160's indexed multi-draw byte offsets.
  // BufferAttribute.count and the bound VAO continue to describe the upload.
  staging.streamBytes+=this.array.byteLength;
  staging.streams++;
  this.array=new this.array.constructor(0);
}
function stageBuffers(){
  if(stagingMode()<1)return;
  // Do this immediately after district packing, before any traffic, replay,
  // particles, tire marks or camera-dependent meshes have been constructed.
  const eligible=new Set([mats.land,mats.flat,mats.lit,mats.sail,mats.crag,
    mats.stone,mats.tile,mats.wall,mats.facade,mats.asphalt,mats.runway,mats.hoard]);
  staticBuffers((g,m)=>{
    if(!eligible.has(m)||g.isInstancedBufferGeometry)return;
    if(!g.boundingSphere)g.computeBoundingSphere();
    for(let a of [...Object.values(g.attributes),g.index]){
      if(a&&a.usage===T.StaticDrawUsage&&!a.isInterleavedBufferAttribute)a.onUpload(clearStaticBuffer);
    }
  });
}
function dropTextureBacking(t){
  if(t.isCompressedTexture){
    for(let mip of t.mipmaps){
      staging.mips+=mip.data.byteLength;
      mip.data=null;
    }
  }else{
    const old=t.image,w=old.width,h=old.height;
    // Counter for discarded source area in uncompressed RGBA8 equivalents.
    // The browser can store decoded surfaces differently or keep a cache.
    staging.images++;staging.imageBytes+=w*h*4;
    if(old instanceof HTMLCanvasElement)old.width=old.height=1;
    t.image={width:w,height:h};
  }
  t.onUpdate=null;
}
function stageTex(t){
  if(stagingMode()>=2&&!t.isRenderTargetTexture&&!t.isDataTexture)t.onUpdate=dropTextureBacking;
  return t;
}
function stageTextures(){
  // Cloud can be selected again after disposal. Leave its reload path intact.
  for(const k in tex)if(k!=='cloud')stageTex(tex[k]);
  if(blockSupport){stageTex(common.aggregate.value);stageTex(common.slopes.value);}
}

// Load packaged WebP/JPEG from short-lived Blob URLs. A data URI can
// otherwise keep its entire base64 string alive in the document image cache.
const goldSource=images.cloud;
async function loadPhoto(source,top=false){
  const mode=stagingMode(),loader=new T.TextureLoader();
  let t;
  if(mode>=3&&Uint8Array.fromBase64&&source.startsWith('data:image/')){
    const start=source.indexOf(',')+1;
    const blob=new Blob([Uint8Array.fromBase64(source.slice(start))],{type:source.slice(5,source.indexOf(';'))});
    const url=URL.createObjectURL(blob);
    try{t=await loader.loadAsync(url);}finally{URL.revokeObjectURL(url);}
  }else t=await loader.loadAsync(source);
  if(top){
    // The usable sky and a guard band below its horizon.
    const canvas=document.createElement('canvas');
    canvas.width=4096;canvas.height=1104;
    canvas.getContext('2d',{alpha:false}).drawImage(t.image,0,0);
    t.image=canvas;
  }
  t.wrapS=T.RepeatWrapping;
  t.wrapT=top?T.ClampToEdgeWrapping:T.RepeatWrapping;
  t.needsUpdate=true;
  if(mode>=3)stageTex(t);
  return t;
}
