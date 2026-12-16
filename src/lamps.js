'use strict';
// Static lamps use a small map of warm irradiance and fixture height. Every
// material can sample it in the same world coordinates, even through glass.
let lanterns;
function streetLights(){
  const w=544,h=1024,tile=new Uint8Array(w*h*2),points=[];
  function pool(p,r=13,strength=.94,visible=true){
    let x=(p.x+832)*.5,z=(p.z+1024)*.5,R=r*.5;
    if(visible)points.push(p.x,p.y,p.z);
    for(let j=max(0,floor(z-R));j<min(h,z+R+1);j++)
      for(let i=max(0,floor(x-R));i<min(w,x+R+1);i++){
        let f=1-((x-i)**2+(z-j)**2)/(R*R);
        if(f<=0)continue;
        let k=(i+j*w)*2,val=clamp(round(strength*f*f*255),0,255);
        if(val>tile[k]){tile[k]=val;tile[k+1]=clamp(round(p.y),0,255);}
      }
  }
  // Apron lights use the same two-channel irradiance field as the towns.
  // Register mast and recessed landing lights, preserving their height.
  for(let a of apronLamps)pool(...a);
  // Use the same 13 m stations as the cast-iron lanterns in the old towns.
  for(let [a,end,r] of [[213,467,main],[3984,4192,main],[268,359,spur]]){
    for(let s=a;s<end;s+=13){
      if(junction(r.id,s,16))continue;
      let side=((s-a)/13)%2?1:-1;
      pool(r.point(s,side*6.41,4.76),12.49,.815);
    }
  }
  for(let [id,start,end,side,step] of [
    [0,bridge[0]+4,bridge[1],1,27],[2,189,336,1,18],[0,1157,1252,-1,28],[0,3,170,-1,44]]){
    let post=new Batch(),emitter=new Batch(),iron=rgb(0x28343a);
    for(let s=start,k=0;s<end;s+=step,k++){
      if(junction(id,s,12))continue;
      if(id===2){pool(roads[id].point(s,8.11,4.46),14,.843);continue;}
      let sideSign=k%2&&inTown(id,s)?-side:side;
      let p=roads[id].point(s,sideSign*(inTown(id,s)?6.62:6.058));
      let A=(x,y)=>offset(p,x*sideSign,y,0);
      let lamp=A(-1.61,5.02);
      post.beam(A(0,-.34),A(0,4.91),.069,iron,6,.046);
      post.beam(A(0,.02),A(0,.71),.136,iron,6,.093);
      post.beam(A(0,4.86),A(-.46,5.239),.048,iron,6,.044);
      post.beam(A(-.43,5.239),A(-1.65,5.239),.045,iron,6,.034);
      post.beam(A(-1.61,5.107),A(-1.61,5.27),.261,iron,8,.065);
      emitter.beam(lamp,A(-1.61,5.113),.139,[1.45,1.11,.69],8,.21);
      solid(p.x,p.z,.081,'steel',p.y-.28,p.y+5);
      pool(lamp,15.5);
    }
    post.mesh('flat',scene,'range',true);emitter.mesh('lit',scene,'range');
  }
  for(let i=0;i<main.n;i+=3){
    let p=main.pts[i];if(!inSpan(p.s,tunnel))continue;
    for(let sign of [-1,1])pool(offset(p,sign*4,4.61),9,.89);
  }
  for(let p of lots)pool(V(p.x,p.top-2,p.z),p.r+6.1,.396,false);
  let map=new T.DataTexture(tile,w,h,T.RGFormat);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  common.uLightPool.value=map;
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  let mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{shine:U(0),height:U(720)},
    vertexShader:`uniform float height;varying float fade;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_Position.z-=.00007;
      gl_PointSize=clamp(height*2.86/max(1.,-eye.z),2.,118.);
      fade=1.-smoothstep(90.,370.,-eye.z);
    }`,
    fragmentShader:`uniform float shine;varying float fade;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float k=(.95*exp(-r*r*117.)+.31*exp(-r*4.))*(1.-smoothstep(.6,1.,r));
      gl_FragColor=vec4(1.,.649,.304,k*shine*fade);
    }`});
  lanterns=new T.Points(g,mat);lanterns.renderOrder=6;scene.add(lanterns);
  lanterns.visible=false;
}
function updateLanterns(){
  let v=atmosphere.value;
  let shine=max(common.uTunnel.value*.56,v.z*1.19,v.y*.49);
  lanterns.visible=shine>.01;
  lanterns.material.uniforms.shine.value=shine;
  lanterns.material.uniforms.height.value=gl.drawingBufferHeight;
}
