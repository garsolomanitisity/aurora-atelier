'use strict';
// Derive the team car from the actual player shell. All parts share one
// geometric representative per cell. Normals and material indices stay
// split at a paint / glass / chrome seam. No second car file is shipped.
// Stunt cars share quantized displacement fields. At the detailed level
// a 4 mm interval bounds rounding to 2 mm per axis per key. The lower level
// follows each cell's original material representative through the same fold.
const squadSource=new WeakMap();
const squadGeo=m=>squadSource.get(m.geometry)||m.geometry;
const squadFields=['leftKey','rightKey','crossKey'];
function teamRig(g,row){
  const count=g.attributes.position.count;
  for(let name of squadFields){
    const out=new Int8Array(4*count);
    let offset=0;
    for(let {attributes,slot} of row){
      const a=attributes[name].array;
      for(let k=0,j=0;k<a.length;k+=4,j++){
        const dest=slot?slot[j]*4:k+offset;
        if(dest<0)continue;
        out[dest]=round(a[k]/40);
        out[dest+1]=round(a[k+1]/40);
        out[dest+2]=round(a[k+2]/40);
        out[dest+3]=clamp(round(a[k+3]*.0127),0,127);
      }
      offset+=a.length;
    }
    g.setAttribute(name,new T.BufferAttribute(out,4,true));
  }
  return 12*count;
}

let teamReport=null;
function teamPlate(){
  const c=document.createElement('canvas');c.width=256;c.height=576;
  let g=c.getContext('2d');
  for(let i=0;i<3;i++){
    let y=i*192;
    g.fillStyle='#efece3';g.fillRect(0,y,256,192);
    g.fillStyle='#131824';g.fillRect(3,y+3,250,186);
    g.fillStyle='#efece3';g.fillRect(8,y+34,240,124);
    g.font='italic 900 20px Segoe UI';g.textAlign='center';
    g.fillText('V O L A R E    /   2 6',128,y+25,225);
    g.fillStyle=['#fa7844','#fdb62a','#51dcd5'][i];g.fillText('S Q U A D R A',128,y+181);
    g.fillStyle='#0a151d';g.font='italic 900 148px Segoe UI';
    g.fillText('0'+(i+1),122,y+151,203);
  }
  let tex=new T.CanvasTexture(c);tex.anisotropy=4;
  return U(tex);
}
function fleetBody(model,cell=.079,method=2){
  let started=performance.now(),cells=new Map(),aliases=new Map(),out=new Batch();
  let parts=[],count=0,source=0;
  model.body.traverse(m=>{
    if(!m.isMesh)return;
    const {attributes,index:element}=squadGeo(m);
    let {position:p,tint:t,normal:n,uv}=attributes;
    let index=element.array,k=m.material.userData.part||0;
    // Keep thin illuminated and graphic pieces in their own local cells.
    const size=k===-5||method===9?0:k===-3||k===-4?min(.021,cell):cell;
    let part={attributes,n,t,uv,p,k,index,ref:new Int32Array(p.count),slot:new Int32Array(p.count).fill(-1)};
    parts.push(part);count+=p.count;source+=index.length/3;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      // Symmetric rounding keeps the silhouette the same on both sides.
      // Small return radii and the light blades need shorter edges than
      // the doors. Keep metalwork and paint on independent grids where
      // e.g. the bumper has its own mounting depth.
      const fine=method>=2&&size&&(
        (abs(z)>2.013&&y>.379&&y<.854)||
        (abs(x)>.964&&z<.4&&y>.76)||
        (abs(z)>.9&&abs(x)>.94&&y>.29&&y<.73));
      // The molded wing, illuminated blades and trim stripes have
      // contrasting surfaces only millimetres apart. Leave their skins
      // intact, and concentrate the reduction on the rocker and floor.
      const intact=method===4&&(y>.92&&z>1.67||k===-3||k===-4);
      const layerSize=method===4&&k<0? (k===-1?.62:.49):1;
      const inv=size&&!intact?(fine?1.92:1)/(layerSize*size):0;
      const layer=method>=2?((k===0?1:k===1?2:k===-3?3:k===-4?4:0)+(fine?5:0)):size===cell?0:1;
      let code=inv?layer*1073741824+(round(x*inv)+256)*1048576+
        (round(y*1.16*inv)+256)*1024+round(z*inv)+256:-(count-p.count+i+1);
      let q=cells.get(code);
      if(q==null){
        q=new Float64Array(16);q[0]=cells.size;
        cells.set(code,q);
      }
      part.ref[i]=q[0];
      const a=n.getX(i),b=n.getY(i),c=n.getZ(i),h=a*x+b*y+c*z;
      q[1]+=x;q[2]+=y;q[3]+=z;q[4]++;
      q[5]+=a*a;q[6]+=a*b;q[7]+=a*c;
      q[8]+=b*b;q[9]+=b*c;q[10]+=c*c;
      q[11]+=a*h;q[12]+=b*h;q[13]+=c*h;
    }
  });
  const nodes=Array.from(cells.values());
  let displacement=0,peak=0,samples=0;
  for(let q of nodes){
    const N=q[4];
    q[1]/=N;q[2]/=N;q[3]/=N;
    if(N===1||!method)continue;
    // Minimize the sum of squared tangent-plane residuals plus a small
    // mass around the centroid. Cholesky's diagonal stays positive even
    // for a coplanar cell. Solve three rows without allocating matrices.
    const bias=.108*N;
    const a=sqrt(q[5]+bias),b=q[6]/a,d=q[7]/a;
    const c=sqrt(q[8]+bias-b*b),e=(q[9]-d*b)/c,f=sqrt(q[10]+bias-d*d-e*e);
    const x=(q[11]+bias*q[1])/a,y=(q[12]+bias*q[2]-b*x)/c,z=(q[13]+bias*q[3]-d*x-e*y)/f;
    q[3]=z/f;q[2]=(y-e*q[3])/c;q[1]=(x-d*q[3]-b*q[2])/a;
  }
  if(method===3){
    const tol=+((window.runQA&&options.tol)||.012);
    // Preserve both sides of a thin panel if any source face would be
    // displaced too far in its normal direction.
    for(let {p,n,ref,k} of parts){
      for(let i=0;i<p.count;i++){
        const q=nodes[ref[i]];
        if(q[4]===1)continue;
        const e=(p.getX(i)-q[1])*n.getX(i)+(p.getY(i)-q[2])*n.getY(i)+(p.getZ(i)-q[3])*n.getZ(i);
        if(abs(e)>tol*(k===-1?.51:k===-3||k===-4?.194:1))q[14]=1;
      }
    }
    for(let {p,ref} of parts){
      for(let i=0;i<p.count;i++)if(nodes[ref[i]][14]){
        ref[i]=nodes.length;
        nodes.push([0,p.getX(i),p.getY(i),p.getZ(i),1]);
      }
    }
  }
  const hues=[null,[-1,0,0],[-2,0,0],[-3,0,0],[-4,0,0],[-5,0,0]],vent=rgb(0x20232a);
  for(let {p,n,t,k,uv,index,ref,slot} of parts){
    function vertex(i){
      if(slot[i]!==-1)return slot[i];
      let x=n.getX(i),y=n.getY(i),z=n.getZ(i);
      if(method>=2&&k<0&&x*p.getX(i)+z*p.getZ(i)*.355+y*(p.getY(i)-.421)<0){x=-x;y=-y;z=-z;}
      // Bound split count for brightwork. Glass and paint use a smooth
      // normal per node. Hard trim retains its principal axis.
      let axis=abs(x)>abs(y)&&abs(x)>abs(z)?(x>0?1:2):abs(y)>abs(z)?(y>0?3:4):(z>0?5:6);
      let key=ref[i]*64+(k<0?32-k:k===1?31:axis+(round(t.getX(i)*2)<<3));
      let v=aliases.get(key);
      if(v===undefined){
        v=out.p.length/3;aliases.set(key,v);
        let c=k<0?hues[-k]:k===1?vent:[t.getX(i),t.getY(i),t.getZ(i)];
        let q=nodes[ref[i]];
        out.p.push(q[1],q[2],q[3]);out.c.push(...c);out.n.push(x,y,z);
        out.u.push(k===-5?uv.getX(i):0,k===-5?uv.getY(i):0);
      }else{
        out.n[v*3]+=x;out.n[v*3+1]+=y;out.n[v*3+2]+=z;
      }
      slot[i]=v;
      return v;
    }
    for(let i=0;i<index.length;i+=3){
      let a=index[i],b=index[i+1],c=index[i+2];
      if(ref[a]===ref[b]||ref[b]===ref[c]||ref[c]===ref[a])continue;
      out.i.push(vertex(a),vertex(b),vertex(c));
    }
    if(window.runQA&&options.models){
      for(let i=0;i<p.count;i++){
        let q=nodes[ref[i]];
        const delta=(p.getX(i)-q[1])*n.getX(i)+(p.getY(i)-q[2])*n.getY(i)+(p.getZ(i)-q[3])*n.getZ(i);
        displacement+=delta**2;peak=max(peak,abs(delta));samples++;
      }
    }
  }
  let shell=out.i.length/3;
  teamWheels(out);
  for(let i=0;i<out.n.length;i+=3){
    const s=1/(hypot(out.n[i],out.n[i+1],out.n[i+2])||1);
    out.n[i]*=s;out.n[i+1]*=s;out.n[i+2]*=s;
  }
  let g=out.geo();
  const rigBytes=teamRig(g,parts);
  teamReport={cell,method,count,source,shell,cells:nodes.length,rigBytes,
    resulting:g.index.count/3,vertices:g.attributes.position.count,
    rmsMm:sqrt(displacement/max(1,samples))*1000,maxMm:peak*1000,millis:performance.now()-started};
  return g;
}

// Five split spokes and a rounded sidewall. All four wheels share the
// same program and index stream as the shell, with an axle in the UV.
function teamWheels(b){
  const rubber=rgb(0x111318),graphite=rgb(0x22242c),rim=rgb(0xbb9363),
    bright=rgb(0xf1ce9e),hub=rgb(0x58422c),red=rgb(0xf1541b);
  for(let z of [-1.398,1.395])for(let side of [-1,1]){
    const radius=z<0?.847:.889,x=z<0?.145:.157;
    const pos=(r,a,w)=>V(side*(radius+x+w),.346+r*cos(a),z+r*sin(a));
    function ring(r,R,d,D,colour,N=24,finish=2){
      let normal=V(side,0,0);
      let l=hypot(R-r,D-d)||1;
      for(let i=0;i<=N;i++){
        let a=i*tau/N,j=b.p.length/3;
        normal.set(side*(r-R)/l,cos(a)*(D-d)/l,sin(a)*(D-d)/l);
        b.vert(pos(r,a,d),colour,z,finish,normal);
        b.vert(pos(R,a,D),colour,z,finish,normal);
        if(i)b.join(j-2,j-1,j+1,j);
      }
    }
    ring(.343,.343,-x*2,-.031,rubber);
    ring(.343,.318,-.031,-.002,graphite);
    ring(.318,.259,-.002,.001,rubber);
    ring(.259,.247,.001,.004,graphite);
    ring(.247,.239,.004,.006,bright,24,4);
    ring(.239,.228,.006,-.034,hub,24,4);
    ring(.228,0,-.034,-.049,rgb(0x05060c));
    ring(.202,.108,-.029,-.029,rgb(0x5b5c60));
    ring(.125,.077,-.029,-.027,graphite,16);
    // The caliper uses a fixed wheel-space tag so only the disc spins.
    for(let i=0;i<5;i++){
      let j=b.p.length/3,n=V(side,0,0),a=(z>0?-1:1)*(1.16+i*.2);
      b.vert(pos(.202,a,-.023),red,z,3,n);
      b.vert(pos(i===0||i===4?.17:.132,a,-.023),red,z,3,n);
      if(i)b.join(j-2,j-1,j+1,j);
    }
    for(let i=0;i<5;i++)for(let d of [-1,1]){
      const u=tau*i/5,w=u+.216*d;
      const n=V(side,.25*sin(w)*d,-.25*cos(w)*d).normalize();
      const j=b.p.length/3;
      for(let v of [pos(.043,u-.294,-.008),pos(.235,w-.062,.003),pos(.235,w+.062,.003),pos(.043,u+.294,-.008)])b.vert(v,rim,z,4,n);
      b.join(j,j+1,j+2,j+3);
      const k=b.p.length/3;
      for(let v of [pos(.041,u+.28,-.008),pos(.235,w+.057,.003),pos(.235,w+.12,-.012),pos(.043,u+.37,-.021)])b.vert(v,hub,z,4,n);
      b.join(k,k+1,k+2,k+3);
    }
    ring(.073,.057,.002,.008,hub,12,4);
    ring(.057,0,.008,.008,graphite,12);
    ring(.036,.019,.009,.009,bright,10,4);
  }
}

// One close-range batch for *all* squad members. Use original positions and
// seams. Keep the cheaper team wheels. Pack normals and colour, retaining
// the compact negative material selector in tint without any shader branch.
function teamClose(model){
  const begin=performance.now(),meshes=[];
  let nv=0,ni=0;
  model.body.traverse(m=>{
    if(!m.isMesh)return;
    const g=squadGeo(m);
    meshes.push({geometry:g,material:m.material,attributes:g.attributes});nv+=g.attributes.position.count;ni+=g.index.count;
  });
  const rims=new Batch();teamWheels(rims);
  nv+=rims.p.length/3;ni+=rims.i.length;
  const half=typeof Float16Array!=='undefined';
  const pos=new Float32Array(nv*3),norm=new Int16Array(nv*4),
    color=half?new Float16Array(nv*4):new Float32Array(nv*3),st=half?new Float16Array(nv*2):new Float32Array(nv*2);
  const indices=nv<65535?new Uint16Array(ni):new Uint32Array(ni);
  const vent=rgb(0x20232a);
  let cursor=0,index=0;
  function put(x,y,z,X,Y,Z,r,g,b,u,v){
    const l=32767/(hypot(X,Y,Z)||1);
    let p=cursor*3,n=cursor*4,c=cursor*(half?4:3),t=cursor*2;
    pos[p]=x;pos[p+1]=y;pos[p+2]=z;
    norm[n]=round(X*l);norm[n+1]=round(Y*l);norm[n+2]=round(Z*l);
    color[c]=r;color[c+1]=g;color[c+2]=b;st[t]=u;st[t+1]=v;cursor++;
  }
  for(let m of meshes){
    const {position:p,tint:t,normal:n,uv}=m.geometry.attributes;
    const k=m.material.userData.part||0;
    let base=cursor;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      let X=n.getX(i),Y=n.getY(i),Z=n.getZ(i);
      if(k<0&&X*x+Z*z*.355+Y*(y-.421)<0){X=-X;Y=-Y;Z=-Z;}
      put(x,y,z,X,Y,Z,k<0?k:k===1?vent[0]:t.getX(i),k<0?0:k===1?vent[1]:t.getY(i),
        k<0?0:k===1?vent[2]:t.getZ(i),k===-5?uv.getX(i):0,k===-5?uv.getY(i):0);
    }
    let elements=m.geometry.index.array;
    for(let j=0;j<elements.length;j+=3){
      const a=elements[j],b=elements[j+1],c=elements[j+2];
      if(a===b||b===c||a===c)continue;
      indices[index++]=base+a;indices[index++]=base+b;indices[index++]=base+c;
    }
  }
  const offset=cursor;
  for(let i=0,j=0;i<rims.p.length;i+=3,j+=2){
    put(rims.p[i],rims.p[i+1],rims.p[i+2],rims.n[i],rims.n[i+1],rims.n[i+2],
        rims.c[i],rims.c[i+1],rims.c[i+2],rims.u[j],rims.u[j+1]);
  }
  for(let i of rims.i)indices[index++]=offset+i;
  const geo=new T.BufferGeometry();
  const attr=(buf,size)=>half?new T.Float16BufferAttribute(new Uint16Array(buf.buffer),size):new T.BufferAttribute(buf,size);
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(norm,4,true));
  geo.setAttribute('tint',attr(color,half?4:3));
  geo.setAttribute('uv',attr(st,2));
  geo.setIndex(new T.BufferAttribute(indices.subarray(0,index),1));
  geo.computeBoundingSphere();
  const rigBytes=teamRig(geo,meshes);
  teamReport.detail={triangles:index/3,vertices:nv,rigBytes,
    bytes:rigBytes+indices.byteLength+pos.byteLength+norm.byteLength+color.byteLength+st.byteLength,
    millis:performance.now()-begin};
  return geo;
}
