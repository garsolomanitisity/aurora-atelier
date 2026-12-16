'use strict';
// The scissor must include every sample of the moving body. A single whole-
// car box wastes a large fraction on the empty roof corners. Enclose the
// longitudinal and height bands independently in the relevant local frame,
// including steering, tilt, flex and the real air brake pivot.
const bodyWindow={
  projection:new T.Matrix4(),plate:new T.Matrix4(),spin:new T.Matrix4(),hub:new T.Matrix4(),
  lohi:new Float64Array(4),box:new Float64Array(6)
};
function projectBand(out,e,p){
  for(let k=0;k<8;k++){
    const x=k&1?p[0]:p[3],y=k&2?p[1]:p[4],z=k&4?p[2]:p[5];
    const d=e[3]*x+e[7]*y+e[11]*z+e[15];
    if(d<.14)return false;
    const v=(e[0]*x+e[4]*y+e[8]*z+e[12])/d;
    const u=(e[1]*x+e[5]*y+e[9]*z+e[13])/d;
    if(v<out[0])out[0]=v;if(u<out[1])out[1]=u;
    if(v>out[2])out[2]=v;if(u>out[3])out[3]=u;
  }
  return true;
}
// A turning wheel fits inside two circular caps and their connecting hull.
// At a support point of t=(b+a.r)/(d+w.r), |r|<=R, the equation is
// (b-t*d)^2=R^2 |a-t*w|^2. Both extrema are roots if d>R|w|.
// Positive perspective division preserves line segments in the image.
function projectWheel(out,m,caps){
  const r=(caps[2]+1)*.0001,q=r*r;
  const w=m[7]*m[7]+m[11]*m[11];
  for(let j=0;j<2;j++){
    const x=(caps[j]+(j?1:-1))*.0001;
    const d=m[3]*x+m[15];
    if(d<.14+r*sqrt(w))return false;
    const A=d*d-q*w;
    for(let i=0;i<2;i++){
      const b=m[i]*x+m[12+i],y=m[4+i],z=m[8+i];
      const B=b*d-q*(y*m[7]+z*m[11]);
      const C=b*b-q*(y*y+z*z);
      const k=sqrt(max(0,B*B-A*C));
      out[i]=min(out[i],(B-k)/A);
      out[i+2]=max(out[i+2],(B+k)/A);
    }
  }
  return true;
}
function cropBody(c,cam,vehicle=model){
  const {projection,plate,spin,hub,lohi:out,box:p}=bodyWindow;
  projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const surface=plate.multiplyMatrices(projection,vehicle.body.matrixWorld).elements;
  const wing=spin.multiplyMatrices(projection,vehicle.wing.matrixWorld).elements;
  const kit=vehicle.kit.visible;
  const weights=c.coach?.load||c.dents;
  const bent=c.damageMask||weights.some(v=>v>0);
  out[0]=out[1]=1e5;out[2]=out[3]=-1e5;
  for(const row of eyeLists.bounds){
    if(row[0]&&!kit)break;
    if(bent){
      let l=weights[row[1]],r=weights[row[1]+1],side=weights[row[2]];
      // All weights are nonnegative, including the transient peak.
      for(let i=0;i<6;i++)p[i]=.0001*(row[3+i]+l*row[9+i]+r*row[15+i]+side*row[21+i]);
    }else{
      for(let i=0;i<6;i++)p[i]=.0001*row[3+i];
    }
    if(!projectBand(out,row[0]===2?wing:surface,p))return null;
  }
  for(let w of vehicle.wheels){
    const m=hub.multiplyMatrices(projection,w.hub.matrixWorld).elements;
    if(!projectWheel(out,m,w.front?eyeLists.axles.front:eyeLists.axles.back))return null;
  }
  return out;
}
