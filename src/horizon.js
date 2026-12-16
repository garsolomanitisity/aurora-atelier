'use strict';
// Conservative, camera-local visibility. All rays in an angular cell are
// bounded by the lowest terrain sample they could touch at a given range.
// The same test works while reversing, travelling cross-country or orbiting.
// Run after the secondary cameras. They have different horizons.
const horizonCull=(()=>{
  const sectors=512,sector=tau/sectors;
  const w=480,h=832,empty=-800;
  const lower=new Float32Array(w*h).fill(empty);
  const dx=new Float32Array(sectors),dz=new Float32Array(sectors);
  const rings=[16,25,36,49,65,82,101,122,145,170,198,222,266,312,347];
  const horizon=rings.map(()=>new Float32Array(sectors));
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const targets=[],hidden=[];
  for(let i=0;i<sectors;i++){
    dx[i]=sin(sector*(i+.5));dz[i]=cos(sector*(i+.5));
  }
  function cell(x,z){
    return floor((x+1152)/3)+floor((z+1248)/3)*w;
  }
  function register(tile,b,m,step,x,z){
    let bottom=1e5,top=-1e5;
    for(let i=1;i<(m+1)**2*3;i+=3){
      bottom=min(bottom,b.p[i]);top=max(top,b.p[i]);
    }
    if(step===3){
      // First compute a floor for each 3 m quad, including all its corners.
      let start=cell(x,z);
      for(let j=0;j<m;j++)for(let i=0;i<m;i++){
        let a=(j*(m+1)+i)*3+1,d=a+(m+1)*3;
        // The same angular bound has to hold on both the 3 and 6 m meshes.
        let u=((j&~1)*(m+1)+(i&~1))*3+1,v=u+(m+1)*6;
        lower[start+i+j*w]=min(b.p[a],b.p[a+3],b.p[d],b.p[d+3],
          b.p[u],b.p[u+6],b.p[v],b.p[v+6])-.06;
      }
    }
    let box=new T.Box3(V(x,bottom-28.3,z),V(x+96,top+.06,z+96));
    targets.push({tile,box,top,x:x+48,z:z+48});
  }
  function seal(){
    // A ray anywhere in a bin deviates from its centre ray by at most
    // 347 * pi / 512 = 2.13 m. One adjacent cell in all directions suffices.
    let a=lower.slice();
    for(let p=1;p<w*h-1;p++)lower[p]=min(a[p],a[p-1],a[p+1]);
    a.set(lower);
    for(let p=w;p<w*(h-1);p++)lower[p]=min(a[p],a[p-w],a[p+w]);
  }
  let enabled=true,last=0;
  function test(c,threshold){
    if(!enabled)return;
    let p=camera.position,X=p.x,Z=p.z,Y=p.y;
    if(X< -1110||Z< -1190||Z>1190||X>234||Y<.19)return;
    if(Y-groundY(X,Z)<.36)return;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let n=0;
    let reach=threshold-74-hypot(X-c.x,Z-c.z);
    while(n<rings.length&&rings[n]<reach)n++;
    if(!n)return;
    for(let j=0;j<n;j++){
      let r=rings[j],field=horizon[j],prev=horizon[j-1];
      for(let i=0;i<sectors;i++){
        let a=X+dx[i]*r,b=Z+dz[i]*r;
        let H=a< -1146||a>=282||b< -1242||b>=1242?empty:lower[cell(a,b)];
        field[i]=max(j?prev[i]:-1e3,(H-Y)/r);
      }
    }
    last=0;
    for(let obj of targets){
      let t=obj.tile;
      if(!frustum.intersectsBox(obj.box))continue;
      let x=obj.x-X,z=obj.z-Z,d=sqrt(x*x+z*z),near=d-68;
      if(near<rings[0]+.2)continue;
      let k=n-1;
      while(k>0&&rings[k]>near-.15)k--;
      let slope=(obj.top-Y)/(obj.top>Y?near:d+68)+.0006;
      let a=atan2(x,z),arc=Math.asin(68/d),end=floor((a+arc)/sector);
      let visible=false,heights=horizon[k];
      for(let i=floor((a-arc)/sector);i<=end;i++){
        if(heights[i&(sectors-1)]<=slope){visible=true;break;}
      }
      if(!visible){
        if(t.batch)t.batch.setVisibleAt(t.active,false);
        else t.mesh.visible=false;
        hidden.push(t);last++;
      }
    }
  }
  function release(){
    for(let t of hidden){
      if(t.batch)t.batch.setVisibleAt(t.active,true);
      else t.mesh.visible=true;
    }
    hidden.length=0;
  }
  return {register,seal,test,release,get count(){return last;},set enabled(b){enabled=b;}};
})();
