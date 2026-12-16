'use strict';
// Texture transport for a local file. Use prefiltered BC3 on the Intel path.
// The portable surface remains available even without S3TC or during fallback.
let blockSupport=false,fineSurface=true;
function unpackPaving(a){
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(a.image);
  else{
    let b=atob(a.image);bytes=new Uint8Array(b.length);
    for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);
  }
  let levels=[],offset=0;
  for(let w=a.w;w>=1;w>>=1){
    let n=Math.ceil(w/4)**2*16;
    levels.push({data:bytes.subarray(offset,offset+n),width:w,height:w});
    offset+=n;
  }
  if(offset!==bytes.length)throw Error('Surface mip chain');
  let t=new T.CompressedTexture(levels,a.w,a.w,T.RGBA_S3TC_DXT5_Format);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=2;t.needsUpdate=true;
  return t;
}
function prepareSurfacing(){
  blockSupport=!!gl.getExtension('WEBGL_compressed_texture_s3tc')&&typeof pavementBlock!=='undefined';
  if(window.runQA&&options.block==='0')blockSupport=false;
  common.uDetailScan=U(0);
  common.aggregate=U(blockSupport?unpackPaving(pavementBlock.aggregate):tex.road);
  common.slopes=U(blockSupport?unpackPaving(pavementBlock.slopes):common.grain.value);
  if(typeof pavementBlock!=='undefined'){
    delete pavementBlock.aggregate;delete pavementBlock.slopes;
  }
}
function enableSurfacing(){
  common.uDetailScan.value=blockSupport&&fineSurface&&quality>0?1:0;
}
