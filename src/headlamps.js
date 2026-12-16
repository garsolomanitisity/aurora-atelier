'use strict';
// The closest oncoming pair and tail lamps can light the road. Small,
// depth-tested additive sprites supply a lens response at the lamps.
let vehicleGlow,glowPositions,glowPower;
const lensPoint=V(),lensView=V(),lensInverse=new T.Matrix4();
const nereaLens={front:V(.67,.511,-2.427),back:V(.676,.593,2.266)};
function makeLamps(){
  const count=24;
  let g=new T.BufferGeometry();
  glowPositions=new Float32Array(3*count);glowPower=new Float32Array(4*count);
  g.setAttribute('position',new T.BufferAttribute(glowPositions,3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('power',new T.BufferAttribute(glowPower,4).setUsage(T.DynamicDrawUsage));
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{height:U(720)},
    vertexShader:`uniform float height;
    attribute vec4 power;varying vec3 tint;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(height*power.a/max(1.,-eye.z),6.,226.);
      tint=power.rgb*(1.-smoothstep(46.,113.,-eye.z));
    }`,
    fragmentShader:`varying vec3 tint;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float r=length(p);
      float halo=.47*exp(-r*10.)+.385*exp(-r*r*138.);
      float optical=.214*exp(-abs(p.y)*100.-abs(p.x)*4.);
      gl_FragColor=vec4(tint,(halo+optical)*(1.-smoothstep(.31,.5,r)));
    }`
  });
  vehicleGlow=new T.Points(g,m);vehicleGlow.frustumCulled=false;vehicleGlow.renderOrder=7;
  scene.add(vehicleGlow);vehicleGlow.visible=false;
}
function movingLights(c,vehicles){
  let count=0,best=null,closest=56*56,coefficient=headlight.value.z;
  function light(v,local=-1,mount=null){
    let x=camera.position.x-v.x,z=camera.position.z-v.z;
    if(x*x+z*z>111*111||count>=22)return;
    let face=(x*sin(v.h)-z*cos(v.h))/max(.05,hypot(x,z));
    if(mount){
      mount.updateWorldMatrix(true,false);
      lensInverse.copy(mount.matrixWorld).invert();
      lensView.copy(camera.position).applyMatrix4(lensInverse);
      face=-lensView.z/max(.1,lensView.length());
    }
    let front=face>0,classic=v.spec===2;
    const reverse=!front&&!classic&&local<0&&isBacking(v);
    let point=(classic?nereaLens:velaLens)[front?'front':'back'];
    let length=local>=0?(local%2?2.253:2.012):classic?(front?2.45:2.312):front?2.362:2.285;
    let y=local>=0?front?.59:.84:classic?(front?.509:.601):front?.524:.761;
    let spread=local>=0?(front?.468:.567):classic?(front?.67:.561):.646;
    let strength=smooth((abs(face)-.28)/.62);
    strength*=front?coefficient*1.14:coefficient*.43+(v.brake?.42:.016);
    if(strength<.021)return;
    for(let side of [-1,1]){
      let dent=v.dents?.[(front?0:4)+(side>0?1:0)]||(side>0?(front?v.rf:v.rr):(front?v.lf:v.lr))||0;
      let col=front?(classic?[1,.82,.61]:[.83,.925,1]):[1,.093,.026];
      let a=(front?1:-1)*(length-.143*dent),f=cos(v.h),l=sin(v.h);
      if(mount&&point){
        lensPoint.copy(point);
        lensPoint.x*=side*(1.-.087*dent);
        lensPoint.z+=(front?1:-1)*.237*dent;
        lensPoint.applyMatrix4(mount.matrixWorld);
        lensPoint.lerp(camera.position,.019/max(.25,camera.position.distanceTo(lensPoint)));
        lensPoint.toArray(glowPositions,count*3);
      }else{
        glowPositions.set([v.x+l*a+f*spread*side,v.y+y+(v.spring||0)+a*sin(v.pitch)+(v.bank||0)*spread*side,v.z-f*a+l*spread*side],count*3);
      }
      let energy=strength*(front&&!classic?bulbPower(dent):1-.79*dent);
      if(reverse){col=[.814,.89,1];energy*=.66;}
      glowPower.set([energy*col[0],energy*col[1],energy*col[2],front?1.422:1.013],count*4);count++;
    }
  }
  if(!driverView&&cam!==2)light(c,-1,model.body);
  if(mode===1&&rivalModel.car.visible){light(rival,-1,rivalModel.body);best=rival;}
  if(activeUnit(player)){
    const crew=replay?replay.stunt:unit.views;
    for(let i=0;i<crew.length;i++)if(locals[28+i].car.visible)light(crew[i],-1,locals[28+i].car);
  }
  if(!mode)for(let i=0;i<vehicles.length;i++){
    let v=vehicles[i],d=(c.x-v.x)**2+(c.z-v.z)**2;
    if(d<closest){closest=d;best=v;}
    if(d<12000)light(v,i);
  }
  common.uRoadCar.value.set(best?.x??9999,best?.z??9999,cos(best?.h||0),sin(best?.h||0));
  common.uRoadBrake.value=best?.brake?1:0;
  vehicleGlow.visible=count>0;
  if(!count)return;
  let g=vehicleGlow.geometry;
  g.setDrawRange(0,count);
  g.attributes.position.needsUpdate=g.attributes.power.needsUpdate=true;
  vehicleGlow.material.uniforms.height.value=gl.drawingBufferHeight;
}
