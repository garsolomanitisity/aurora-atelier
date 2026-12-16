// Offline visibility test. Run in Atelier after exporting Blender geometry.
// A cell is an axis-aligned box of possible local eye positions. A triangle
// is removed only if one shrunken convex opaque backing intersects all 24
// segments between its vertices and the eight corners of the camera box.
const fs=require('fs'),zlib=require('zlib'),crypto=require('crypto');
const planes=require('./bulkheads.json');
const source=fs.readFileSync('assets/vela.js','utf8');
const asset=JSON.parse(source.slice(source.indexOf('={')+1,source.lastIndexOf(';')));
const bytes=zlib.inflateSync(Buffer.from(asset.data,'base64'));
const sub=(u,v)=>u.map((q,i)=>q-v[i]),dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
function cross([x,y,z],[a,b,c]){return [y*c-z*b,z*a-x*c,x*b-y*a];}
const hulls=planes.map(([name,pts,faces])=>{
  const centroid=[0,1,2].map(i=>pts.reduce((n,p)=>n+p[i],0)/pts.length);
  return faces.map(([a,b,c])=>{
    const u=sub(pts[b],pts[a]),v=sub(pts[c],pts[a]);
    const d=cross(u,v),length=Math.hypot(...d);
    if(length<1e-8)throw Error('Invalid wall '+name);
    const n=d.map(q=>q/length*(dot(d,sub(pts[a],centroid))>0?1:-1));
    const h=dot(n,pts[a]);
    if(pts.some(p=>dot(p,n)-h>.00042))throw Error('Non-convex backing '+name);
    return [...n,h-.005];
  });
});
const cells=[
  [.218,1.973,2.588,6.286,7.24],
  [.82,1.76,2.873,6.08,7.51],
  [1.846,1.45,3.878,5.571,8.84],
  [.74,3.281,4.251,8.06,9.57]
];
function cell([half,lo,hi,near,far]){
  const cameras=[];
  for(let x of [-half,half])for(let y of [lo,hi])for(let z of [near,far])cameras.push([x,y,z]);
  return hulls.map(sides=>sides.map(p=>[...p,...cameras.map(c=>dot(p,c)-p[3])]));
}
function covered(x,y,z,plates){
  let bits=0;
  for(let i=0;i<plates.length;i++){
    const walls=plates[i];
    let success=true;
    for(let eye=4;eye<12&&success;eye++){
      let enter=.002,exit=.995;
      for(let j=0;j<walls.length;j++){
        const p=walls[j],a=p[eye],b=p[0]*x+p[1]*y+p[2]*z-p[3];
        if(a>0&&b>0){success=false;break}
        if(a>0)enter=Math.max(enter,a/(a-b));
        else if(b>0)exit=Math.min(exit,a/(a-b));
        if(enter>exit){success=false;break}
      }
    }
    if(success)bits|=1<<i;
  }
  return bits;
}
// Conservative bounds in game units (100 micrometres). Group by sign,
// vertical band, longitudinal rib and assembly, so every point in a rib
// has the exact same set of load scalars. Store a box for each linear
// term, including undeformed positions. Packing never rounds inwards.
const ribs=new Map(),axles={};
function collectEnvelope(name,start,n,raw){
  const kind=['body','sport','wing'].indexOf(name);
  if(kind===-1){
    const k=name.startsWith('front')?'front':'back';
    const rail=axles[k]??=[1e6,-1e6,0];
    for(let j=start;j<start+3*n;j+=3){
      rail[0]=Math.min(rail[0],raw[j]);rail[1]=Math.max(rail[1],raw[j]);
      rail[2]=Math.max(rail[2],Math.ceil(Math.hypot(raw[j+1],raw[j+2])));
    }
    return;
  }
  for(let v=0;v<n;v++){
    const i=start+v*3,x=raw[i],y=raw[i+1],z=raw[i+2];
    const end=z>=0?4:0,side=x>=0?3:2;
    const band=y<2650?0:y<5800?1:y<8120?2:y<9910?3:4;
    const key=[kind,side,end,band,Math.floor(z/3180)].join('/');
    let row=ribs.get(key);
    if(!row){
      row=[kind,end,side];
      for(let k=0;k<4;k++)row.push(40000,40000,40000,-40000,-40000,-40000);
      ribs.set(key,row);
    }
    for(let k=0;k<4;k++){
      const b=3+6*k,s=k===0?i:start+11*n+4*((k-1)*n+v);
      for(let j=0;j<3;j++){
        const a=raw[s+j];
        if(row[b+j]>a)row[b+j]=a;
        if(row[b+3+j]<a)row[b+3+j]=a;
      }
    }
  }
}
function solve(){
  let offset=0,total=0,hero=0;
  if(hulls.length>8)throw Error('Raise the visibility bit depth');
  const sets=cells.map(cell),summary=sets.map(()=>0),passes={};
  const ins=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  for(const [assembly,name,n,tri] of asset.groups){
    const frame=['body','wing','sport'].includes(assembly);
    const start=offset;
    collectEnvelope(assembly,start,n,ins);
    offset+=n*(frame?23:11);
    const indices=ins.subarray(offset,offset+tri*3);
    offset+=3*tri;
    hero+=tri*(frame?1:2);
    if(!frame){
      if(name!=='trim')continue;
      const half=assembly.startsWith('front')?.144:.156;
      const occluded=new Uint8Array(n);
      for(let v=0;v<n;v++){
        const j=start+v*3,x=ins[j]*.0001-half;
        // The inboard shield and the cylindrical wall around the brake
        // form a closed cup except for the outboard mouth at +19 mm.
        occluded[v]=x>-.135&&x<.018&&Math.hypot(ins[j+1],ins[j+2])<2330?1:0;
      }
      let spans=[],a=-1;
      for(let i=0;i<=tri;i++){
        let hide=i<tri&&occluded[indices[i*3]]&&occluded[indices[i*3+1]]&&occluded[indices[i*3+2]];
        if(hide&&a===-1)a=i;
        if(!hide&&a!==-1){spans.push(a,i,1);a=-1;}
      }
      if(spans.length)passes[assembly+'/'+name]=spans;
      console.log(assembly,name,tri,spans.reduce((k,v,i)=>k+(i%3===1?v-spans[i-1]:0),0));
      continue;
    }
    if(assembly==='wing'||name==='glass'||name==='wiper')continue;
    total+=tri;
    let flags=new Uint8Array(tri);
    for(let r=0;r<sets.length;r++){
      let mask=new Uint8Array(n);
      for(let k=0;k<n;k++){
        const i=start+3*k;
        mask[k]=covered(ins[i]*1e-4,ins[i+1]*1e-4,ins[i+2]*1e-4,sets[r]);
      }
      for(let i=0;i<tri;i++)if(mask[indices[i*3]]&mask[indices[i*3+1]]&mask[indices[i*3+2]]){
        summary[r]++;flags[i]|=1<<r;
      }
    }
    // Run endpoints of identical visibility bytes. Interior neighbours usually agree.
    const spans=[];
    let a=0;
    for(let i=1;i<=tri;i++)if(flags[i]!==flags[a]){
      if(flags[a])spans.push(a,i,flags[a]);
      a=i;
    }
    if(spans.length)passes[assembly+'/'+name]=spans;
  }
  if(offset*2!==asset.bytes)throw Error('Misaligned streams');
  const sha=crypto.createHash('sha256').update(bytes).digest('hex');
  const bounds=[...ribs.values()].sort((a,b)=>a[0]-b[0]);
  const text='// Rebuild via node workshop/visibility.cjs\nconst eyeLists='+JSON.stringify({sha,cells,passes,bounds,axles})+';\n';
  fs.writeFileSync('assets/eyes.js',text);
  const data={hero,total,cells,axles,ribs:bounds.length,removed:summary,scriptBytes:text.length,sha};
  fs.writeFileSync('workshop/visibility.json',JSON.stringify(data,null,2));
  console.log(data);
}
solve();
