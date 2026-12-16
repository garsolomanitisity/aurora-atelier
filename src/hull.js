'use strict';
// Convex rounded footprints. Horizontal contact uses the permanent deformation,
// independent of the small elastic overshoot and of the render or replay clock.
// Coordinates are local to the body's centre until we project a separating axis.
function outline(){
  return {r:.149,n:0,x:new Float64Array(12),z:new Float64Array(12),
    lo:0,hi:0,t0:0,t1:0};
}
const footprintA=outline(),footprintB=outline(),sketch=outline();
function sampleBumper(section,l,r){
  const p=bumperSupport[section];
  let z=p[0]+l*p[1]+r*p[2];
  for(let i=3;i<p.length;i+=3)z=max(z,p[i]+l*p[i+1]+r*p[i+2]);
  return z*.0001;
}
function vehicleShape(h,c){
  let n=0;
  const x=sketch.x,z=sketch.z;
  if(c.guard||c.spec===2){
    const l=c.guard?1.915:2.103,w=c.guard?.715:.78;
    h.r=.157;
    x[0]=-w;z[0]=l;x[1]=w;z[1]=l;x[2]=w;z[2]=-l;x[3]=-w;z[3]=-l;n=4;
  }else{
    h.r=.149;
    const d=c.dents;
    for(let e=0;e<2;e++){
      const s=1-2*e,band=3*e;
      const l=d?d[4*e+e]:0,r=d?d[4*e+1-e]:0;
      // Clockwise upper chain at the nose, then at the tail. Remove any
      // station recessed behind the line between its neighbours.
      let base=n;
      for(let j=-2;j<=2;j++){
        const v=s*(j===-2?-.79:j===-1?-.423:j===0?0:j===1?.423:.79);
        const f=s*(sampleBumper(band+2-abs(j),j>0?r:l,j>0?l:r)-h.r);
        while(n>base+1&&(x[n-1]-x[n-2])*(f-z[n-1])>=(z[n-1]-z[n-2])*(v-x[n-1]))--n;
        x[n]=v;z[n++]=f;
      }
    }
  }
  const u=cos(c.h),v=sin(c.h);
  h.n=n;
  for(let i=0;i<n;i++){
    h.x[i]=x[i]*u+z[i]*v;h.z[i]=x[i]*v-z[i]*u;
  }
  return h;
}
function fenceShape(h,o){
  const l=o.len||0;
  h.n=l?2:1;h.r=o.r;
  h.x[0]=l?(o.ex*l):0;h.z[0]=l?(o.ez*l):0;
  h.x[1]=-h.x[0];h.z[1]=-h.z[0];
  return h;
}
function spanOn(h,u,v){
  let lo=1e6,hi=-1e6;
  for(let i=0;i<h.n;i++){
    const a=h.x[i]*u+h.z[i]*v;
    if(a<lo)lo=a;
    if(a>hi)hi=a;
  }
  h.lo=lo;h.hi=hi;
}
function featureSpan(h,u,v,bound,side){
  let lo=1e6,hi=-1e6;
  // Average across a flat contact, including small curvature in bumper
  // skins. A single extreme vertex otherwise spins a square-on impact.
  for(let i=0;i<h.n;i++){
    let x=h.x[i],z=h.z[i];
    if((x*u+z*v-bound)*side>.012)continue;
    const a=z*u-x*v;
    lo=min(lo,a);hi=max(hi,a);
  }
  h.t0=lo;h.t1=hi;
}
function hullPatch(A,B,rx,rz){
  let depth=1e6,nx=0,nz=0,face=0;
  function axis(u,v){
    const len=u*u+v*v;
    if(len<1e-14)return true;
    const inv=1/sqrt(len);u*=inv;v*=inv;
    spanOn(A,u,v);spanOn(B,u,v);
    const p=u*rx+v*rz;
    const pos=B.hi-A.lo-p+A.r+B.r,neg=A.hi-B.lo+p+A.r+B.r;
    if(pos<=0||neg<=0)return false;
    if(pos<depth-1e-9){depth=pos;nx=u;nz=v;face=A.lo;}
    if(neg<depth-1e-9){depth=neg;nx=-u;nz=-v;face=-A.hi;}
    return true;
  }
  // Begin with face normals. Segment and point obstacles are the same
  // shape with a degenerate two or one point core plus a circular radius.
  for(let j=0;j<2;j++){
    const h=j?B:A;
    for(let i=0,t=h.n-1;i<h.n;t=i++){
      if(!axis(h.z[t]-h.z[i],h.x[i]-h.x[t]))return null;
    }
  }
  // If the closest pair are both vertices, the radial normal is the
  // missing axis. Test the shortest pair rather than every radial axis.
  let d=1e12,x=0,z=0;
  for(let i=0;i<A.n;i++){
    const ax=A.x[i]+rx,az=A.z[i]+rz;
    for(let j=0;j<B.n;j++){
      const vx=ax-B.x[j],vz=az-B.z[j],q=vx*vx+vz*vz;
      if(q<d){d=q;x=vx;z=vz;}
    }
  }
  if(!axis(x,z))return null;
  featureSpan(A,nx,nz,face,1);
  const faceB=face+nx*rx+nz*rz+depth-A.r-B.r;
  featureSpan(B,nx,nz,faceB,-1);
  const t=rx*nz-rz*nx;
  const along=(max(A.t0,B.t0+t)+min(A.t1,B.t1+t))*.5;
  const normal=face-A.r+.5*depth;
  const dx=nx*normal-nz*along,dz=nz*normal+nx*along;
  return {nx,nz,dx,dz,ex:dx+rx,ez:dz+rz,depth};
}
