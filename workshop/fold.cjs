'use strict';
// Build an area-weighted normal field for three Blender shape keys.
// A triangle's cross product is quadratic in linear vertex displacements.
// Pre-sum those coefficients over the original one-ring, keeping the
// author's smooth normals at zero load. This runs offline, never in a race.
const fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const s=fs.readFileSync('assets/vela.js','utf8');
const asset=JSON.parse(s.slice(s.indexOf('={')+1,s.lastIndexOf(';')));
const packed=zlib.inflateSync(Buffer.from(asset.data,'base64'));
const d=new Int16Array(packed.buffer,packed.byteOffset,packed.length/2);
const digest=crypto.createHash('sha256').update(packed).digest('hex');
const {sqrt,abs,max,min,acos,atan2,PI,hypot}=Math;
let offset=0,n,t;
for(let [set,kind,count,tris] of asset.groups){
  if(set==='body'&&kind==='paint'){n=count;t=tris;break;}
  offset+=count*(['body','wing','sport'].includes(set)?23:11)+3*tris;
}
if(!n||!t)throw Error('No painted body');
const indices=d.subarray(offset+23*n,offset+23*n+3*t);
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const plus=(u,v)=>[u[0]+v[0],u[1]+v[1],u[2]+v[2]];
const sub=(u,v)=>[u[0]-v[0],u[1]-v[1],u[2]-v[2]];
const scale=(u,k)=>[u[0]*k,u[1]*k,u[2]*k];
const vec=(buf,i)=>[buf[i],buf[i+1],buf[i+2]];
const unit=u=>scale(u,1/max(1e-25,sqrt(dot(u,u))));
const p=[],authored=[],jig=[];
for(let i=0;i<n;i++){
  p[i]=vec(d,offset+i*3);
  authored[i]=unit(vec(d,offset+3*n+i*3));
  jig[i]=[0,1,2].map(j=>vec(d,offset+11*n+4*(j*n+i)));
}
const coeff=new Float64Array(30*n);
const modes=[[0,0],[0,1],[0,2],[0,3],[1,1],[2,2],[3,3],[1,2],[1,3],[2,3]];
const weights=new Float64Array(3*t);
let zero=0,seams=0,active=0;
for(let j=0;j<3*t;j+=3){
  let [a,b,c]=indices.subarray(j,j+3),u=[sub(p[b],p[a])],v=[sub(p[c],p[a])];
  const tri=[a,b,c];
  for(let key=0;key<3;key++){
    const du=sub(jig[b][key],jig[a][key]),dv=sub(jig[c][key],jig[a][key]);
    u.push(du);v.push(dv);
    const axis=key===2?0:2;
    if(tri.some(k=>(p[k][axis]<0)!==(p[a][axis]<0))&&tri.some(k=>dot(jig[k][key],jig[k][key])>0))seams++;
  }
  const field=modes.map(([k,l])=>{
    let first=cross(u[k],v[l]);
    return k===l?first:plus(first,cross(u[l],v[k]));
  });
  const den=sqrt(dot(field[0],field[0]));
  if(den<.001){zero++;continue;}
  for(let r=0;r<3;r++){
    const i=tri[r],ab=sub(p[tri[(r+1)%3]],p[i]),ac=sub(p[tri[(r+2)%3]],p[i]);
    // Weight by rest corner angle per unit of rest double area. A
    // triangle that collapses contributes proportionally less after a hit.
    const w=weights[j+r]=atan2(den,dot(ab,ac))/den;
    for(let k=0;k<10;k++)for(let l=0;l<3;l++)coeff[30*i+k*3+l]+=w*field[k][l];
  }
}
const factors=[];
function align(i,v){
  const [k,axis,den]=factors[i];
  const a=cross(axis,v);
  return scale(plus(v,plus(a,scale(cross(axis,a),den))),k);
}
const bytes=Buffer.alloc(n*28),encoded=new Int8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const raw=new Float64Array(27*n),decoded=new Float64Array(27*n);
let bad=0,peakScale=0;
for(let i=0;i<n;i++){
  const face=vec(coeff,i*30),den=sqrt(dot(face,face)),N=authored[i];
  if(den<.00001){factors[i]=[0,[0,0,0],1];bad++;continue;}
  const k=(dot(face,N)<0?-1:1)/den,F=scale(face,k);
  factors[i]=[k,cross(F,N),1/(1+dot(F,N))];
  let highest=0;
  for(let j=0;j<9;j++){
    const out=align(i,vec(coeff,i*30+3+3*j));
    for(let h=0;h<3;h++){
      raw[27*i+3*j+h]=out[h];
      highest=max(highest,abs(out[h]));
    }
  }
  if(highest<1e-9)continue;
  active++;
  const exp=min(127,max(-120,Math.ceil(8*Math.log2(highest))));
  peakScale=max(peakScale,highest);
  const step=2**(exp/8)/127;
  for(let j=0;j<27;j++){
    const code=Math.round(raw[i*27+j]/step);
    if(abs(code)>127)throw Error('Saturation at '+i);
    encoded[28*i+j]=code;decoded[27*i+j]=code*step;
  }
  encoded[28*i+27]=exp;
}
const compressed=zlib.deflateSync(bytes,{level:7});
const info={vertices:n,triangles:t,active,zero,bad,seams,peakScale,source:digest,
 raw:bytes.length,bytes:compressed.length,hash:crypto.createHash('sha256').update(bytes).digest('hex')};
console.log(info);

// Independent check. Deform the vertices first, then sum cross products.
// The shader never does this work. The one-ring weights remain fixed.
function load(i,state){
  const rear=p[i][2]>=0,right=p[i][0]>=0;
  return [state[rear?4:0],state[rear?5:1],state[right?3:2]];
}
function direct(state){
  const position=new Array(n),total=new Float64Array(3*n);
  for(let i=0;i<n;i++){
    const [l,r,b]=load(i,state);
    position[i]=plus(p[i],plus(scale(jig[i][0],l),plus(scale(jig[i][1],r),scale(jig[i][2],b))));
  }
  for(let j=0;j<indices.length;j+=3){
    const x=position[indices[j]],y=position[indices[j+1]],z=position[indices[j+2]];
    const v=cross(sub(y,x),sub(z,x));
    for(let k=0;k<3;k++){
      const i=indices[j+k],w=weights[j+k];
      total[3*i]+=v[0]*w;total[3*i+1]+=v[1]*w;total[3*i+2]+=v[2]*w;
    }
  }
  return authored.map((N,i)=>{
    const q=align(i,vec(total,i*3));
    return dot(q,q)>.0000001?unit(q):N;
  });
}
function evaluate(i,field,L){
  let v=authored[i].slice();
  const [l,r,b]=L;
  const W=[l,r,b,l*l,r*r,b*b,l*r,l*b,r*b];
  for(let k=0;k<9;k++)for(let j=0;j<3;j++)v[j]+=W[k]*field[27*i+3*k+j];
  return dot(v,v)>1e-7?unit(v):authored[i];
}
const angle=(a,b)=>acos(max(-1,min(1,dot(a,b))))*180/PI;
function audit(){
  const poses=[
    [1,.346,0,0,0,0],[.334,.334,0,0,.644,.644],
    [.11,0,1,0,.22,0],[0,0,.12,0,1,.64],
    [.54,.23,.88,.01,.29,.94],[1,1,1,1,1,1],
    [1,0,0,0,1,0],[0,1,0,0,0,1],
    [.4,0,.3,0,.53,.16],[.68,.21,.61,.59,.24,.73],
    [.236,.546,.883,.245,.547,.188],[.055,.03,.13,0,.085,.15],
    [.82,.69,.3,.01,.53,.65],[.031,.273,.675,.607,.583,.214],
    [.656,.985,.934,.328,.448,.794],[.905,.598,.234,.567,.896,.232],
  ];
  const ends=[[1,0,0,0,1,0],[0,1,0,0,0,1],[0,0,1,1,0,0]].map(direct);
  const metrics={rest:[],blend:[],baked:[]};
  let peak=0,largest=null;
  for(const state of poses){
    const ref=direct(state);
    for(let i=0;i<n;i++){
      const L=load(i,state);
      const movement=angle(authored[i],ref[i]);
      const error=angle(evaluate(i,raw,L),ref[i]);
      if(error>peak){peak=error;largest=[i,p[i],state];}
      if(movement<1)continue;
      const approx=ends.reduce((v,normals,j)=>plus(v,scale(sub(normals[i],authored[i]),L[j])),authored[i]);
      metrics.rest.push(movement);
      metrics.blend.push(angle(unit(approx),ref[i]));
      metrics.baked.push(angle(evaluate(i,decoded,L),ref[i]));
    }
  }
  const report={poses,peak,largest,results:{}};
  const q=(a,p)=>a[Math.floor((a.length-1)*p)];
  for(let [name,values] of Object.entries(metrics)){
    values.sort((a,b)=>a-b);
    report.results[name]={count:values.length,mean:values.reduce((s,v)=>s+v,0)/values.length,
      median:q(values,.5),p95:q(values,.95),p99:q(values,.99),max:values.at(-1),over5:values.filter(v=>v>5).length};
  }
  console.log('Unquantized maximum',peak,'deg',largest);
  console.table(report.results);
  fs.writeFileSync('workshop/fold-audit.json',JSON.stringify({info,...report},null,2));
  if(seams||peak>.001||report.results.baked.p95>.9)throw Error('Review normal fit before use.');
}
if(process.argv.includes('--check'))audit();
if(!process.argv.includes('--dry')){
  if(seams)throw Error('Crossing key boundary. Split mesh islands first.');
  const pack={source:digest,n,data:compressed.toString('base64')};
  fs.writeFileSync('assets/fold.js','const foldPack='+JSON.stringify(pack)+';\n');
}

const capture=process.argv.find(s=>s.startsWith('--gpu='));
if(capture){
  const tag=capture.split('=')[1];
  if(!/^[0-9a-z_-]+$/i.test(tag))throw Error('Invalid capture ID');
  const profile=JSON.parse(fs.readFileSync('lab/report-'+tag+'.json'));
  const input=fs.readFileSync('lab/raw/'+tag+'-0.rgba');
  const measured=new Float32Array(input.buffer,input.byteOffset,input.length/4);
  const {poses}=require('./fold-audit.json');
  const {id}=require('../lab/version.cjs');
  if(profile.build!==id||profile.glError||profile.errors?.length||profile.fold.samples*3!==measured.length||
       n*poses.length*3!==measured.length||JSON.stringify(poses)!==JSON.stringify(profile.args.states))
    throw Error('Bad transform feedback capture');
  const deviations=[],all=[],reference=[];
  for(let j=0;j<poses.length;j++){
    const state=poses[j],ref=direct(state);
    for(let i=0;i<n;i++){
      const shader=unit(vec(measured,3*(n*j+i))),predict=evaluate(i,decoded,load(i,state));
      if(!Number.isFinite(dot(shader,predict)))throw Error('Non-finite readback');
      deviations.push(angle(shader,predict));
      all.push(angle(shader,ref[i]));
      if(angle(authored[i],ref[i])>=1)reference.push(all.at(-1));
    }
  }
  function metrics(a){
    a.sort((x,y)=>x-y);
    const q=p=>a[Math.floor(p*(a.length-1))];
    return {samples:a.length,median:q(.5),mean:a.reduce((s,x)=>s+x,0)/a.length,p95:q(.95),p99:q(.99),max:q(1),over5:a.filter(x=>x>5).length};
  }
  const results={build:id,tag,all:metrics(all),turning:metrics(reference),implementation:metrics(deviations),
    input:crypto.createHash('sha256').update(input).digest('hex')};
  fs.writeFileSync('lab/report-coefficients.json',JSON.stringify(results,null,2));
  console.log(results);
  if(results.implementation.max>.012||results.turning.p95>.35)throw Error('Check normal transport');
}
