'use strict';
// Angular changes of the painted body are stored as the nine nonconstant
// coefficients of a vector quadratic. One exponent per vertex, snorm8.
// This geometry is borrowed by the driver view, replay and inspection.
async function unpackFolds(pack){
  const b=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(pack.data):
    Uint8Array.from(atob(pack.data),x=>x.charCodeAt(0));
  const stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes=new Int8Array(await new Response(stream).arrayBuffer());
  if(bytes.length!==pack.n*28)throw Error('Vela normal stream length');
  delete pack.data;
  return new T.InterleavedBuffer(bytes,28);
}
function attachFolds(g,b){
  if(b.count!==g.attributes.position.count)throw Error('Vela paint stream mismatch');
  for(let i=0;i<7;i++)g.setAttribute('field'+i,new T.InterleavedBufferAttribute(b,4,i*4,true));
}
// Source shared by the production shader and the transform feedback audit.
const foldProgram=`
attribute vec4 field0,field1,field2,field3,field4,field5,field6;
vec3 panelNormal(vec3 N,float a,float b,float c){
  vec3 linear=a*field0.xyz+b*vec3(field0.w,field1.xy)+c*vec3(field1.zw,field2.x);
  vec3 square=(a*a)*field2.yzw+(b*b)*field3.xyz+(c*c)*vec3(field3.w,field4.xy);
  vec3 mixed=(a*b)*vec3(field4.zw,field5.x)+(a*c)*field5.yzw+(b*c)*field6.xyz;
  vec3 result=normalize(N)+(linear+square+mixed)*exp2(field6.w*(127./8.));
  float norm2=dot(result,result);
  return norm2>1e-7?result*inversesqrt(norm2):N;
}
`;
function foldedShader(vs){
  return foldProgram+vs.replace('localMetal=position;', 'localMetal=position;vec3 foldedNormal=normal;')
    .replace('displaced+=jig.xyz;', 'displaced+=jig.xyz;foldedNormal=panelNormal(normal,l,r,door);')
    .replace('N=mat3(modelMatrix)*normal','N=mat3(modelMatrix)*foldedNormal');
}
