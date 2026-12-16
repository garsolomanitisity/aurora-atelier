'use strict';
// The entire near-field texture is resident, with empty or identical cells
// sharing storage. No uploads while driving. Four texels of paint overlap
// each boundary. Gradients follow real road coordinates, including at seams.
let inkLayers=null;
async function preparePaint(){
  if(typeof paintPack==='undefined')return;
  const raw=paintPack.data;
  delete paintPack.data;
  if(!blockSupport||!window.DecompressionStream||renderer.capabilities.maxTextures<16||
    window.runQA&&options.apron==='0')return;
  const data=Uint8Array.fromBase64?Uint8Array.fromBase64(raw):Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
  const bytes=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(bytes.byteLength!==paintPack.bytes)throw Error('Runway tile pack');
  let cursor=144*304*4;
  const index=new T.DataTexture(bytes.slice(0,cursor),144,304);
  index.needsUpdate=true;
  const mips=[];
  for(let w=2048;w;w>>=1){
    const size=Math.ceil(w/4)**2*16;
    mips.push({width:w,height:w,data:bytes.subarray(cursor,cursor+size)});cursor+=size;
  }
  if(cursor!==bytes.length)throw Error('Runway tile levels');
  const atlas=stageTex(new T.CompressedTexture(mips,2048,2048,T.RGBA_S3TC_DXT5_Format));
  atlas.anisotropy=1;
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.needsUpdate=true;
  inkLayers={paintIndex:U(index),paintTiles:U(atlas)};
}
const inkNear=`
        vec2 address=UV+vec2(72.,152.);
        vec2 ux=dFdx(UV),uy=dFdy(UV);
        float pixel=max(dot(ux,ux),dot(uy,uy));
        float fidelity=(1.-smoothstep(13.,28.,dist))*(1.-smoothstep(.008,.029,pixel));
        if(fidelity>.001){
          vec4 page=texelFetch(paintIndex,clamp(ivec2(floor(address)),ivec2(0),ivec2(143,303)),0);
          vec4 fine=vec4(0.);
          if(page.r>.001){
            vec2 cell=floor(page.rg*255.+.5)+vec2(-.5,.5);
            vec2 scale=(page.ba*2.-1.)*vec2(24.,-24.)/2048.;
            vec2 coord=cell/64.+(fract(address)-.5)*scale;
            // Bound the footprint to the two padded levels. The fade
            // above takes over before samples can cross into another page.
            fine=textureLod(paintTiles,coord,clamp(.5*log2(max(.0001,pixel*391.)),0.,2.));
          }
          // Distant mask carries the low-contrast skid scuffs.
          float track=(1.-smoothstep(.17,.31,dot(stamp.rgb,vec3(.333))))*(1.-smoothstep(.44,.73,stamp.a));
          float origAlpha=stamp.a*track;
          float total=fine.a+origAlpha*(1.-fine.a);
          fine.rgb=mix(stamp.rgb,fine.rgb,fine.a/max(total,.0001));
          fine.a=total;
          stamp=mix(stamp,fine,fidelity);
        }
`;
