'use strict';
// Weather swaps atmosphere, surface response and lighting together. The
// alternate panorama is decoded only on demand. There is no online fetch.
const climates=[
  {name:'Tramonto',sky:'gold',params:[0,0,0,0]},
  {name:'After rain',sky:'gold',params:[.92,0,0,0]},
  {name:'Mezzogiorno',sky:'day',params:[0,0,0,1]},
  {name:'Sunbreak',sky:'light',params:[.66,.24,0,0]},
  {name:'Squall',sky:'squall',params:[1,1,0,0]},
  {name:'Blue hour',sky:'dusk',params:[.68,.28,.68,0]},
  {name:'Luna',sky:'night',params:[.88,.51,1,0]}
];
let weather=0,weatherRequest=0,weatherPending=0,weatherReady=false,automaticLamps=true;
let stormFX,wetOn=true;
const lightLow=V(.48,.29,-.84).normalize(),lightHigh=V(.48,.76,-.84).normalize();
const atmosphere=U(new T.Vector4(0,0,0,0)),headlight=U(new T.Vector4(0,0,0,0));
Object.assign(common,{
  uClimate:atmosphere,uDriverLamp:headlight,uBulbs:U(new T.Vector3(1,1,0)),uPuddleMap:U(null),uWetMatrix:U(new T.Matrix4()),
  uRoadCar:U(new T.Vector4(9999,9999,1,0)),uRoadBrake:U(0),
  uPlanarWet:U(0),uLightPool:U(null),uShiftSky:U(0)
});
async function setWeather(id,announce=false){
  id=wrap(id,climates.length);
  let sample=climates[id],sequence=++weatherRequest;
  weatherPending=id;
  let sky=tex.cloud;
  try{
    if(sample.sky!==climates[weather].sky&&(sample.sky!=='gold'||stagingMode()>=3)){
      sky=await loadPhoto(sample.sky==='gold'?goldSource:weatherImages[sample.sky],sample.sky==='gold');
      sky.wrapS=T.RepeatWrapping;sky.wrapT=T.ClampToEdgeWrapping;
      sky.needsUpdate=true;
      if(sequence!==weatherRequest){sky.dispose();return;}
    }else if(sample.sky===climates[weather].sky)sky=common.cloud.value;
  }catch(e){
    weatherPending=weather;say('Sky unavailable');return;
  }
  if(sequence!==weatherRequest)return;
  if(common.cloud.value!==sky){
    common.cloud.value.dispose();common.cloud.value=sky;sky.needsUpdate=true;
    if(stagingMode()>=3)tex.cloud=sky;
  }
  weather=id;
  atmosphere.value.fromArray(sample.params);
  surfaceWater=sample.params[0];fallingRain=sample.sky==='squall'?1:0;
  sun.copy(sample.sky==='day'?lightHigh:lightLow);
  common.uShiftSky.value=sample.sky==='gold'?0:.013;
  common.uHills.value=sample.sky==='day'?dayHorizon:lowHorizon;
  shadowAt.x=1e6;probePos.x=1e6;previousSea.time=-1;
  previousWet.t=-10;
  if(cabin){cabin.last=-2;cabin.nextDash=-2;}
  if(announce){
    save('weather',id);say('Weather   /   '+sample.name);
    if(paused||!driving||event?.finish)draw(0);
  }
}
function cycleWeather(dir=1){
  setWeather(weatherPending+dir,true);
}
function reflectScenery(root){
  let layer=4;
  // A reflected view includes vertical scenery, the sky, traffic, and the
  // body itself. Exclude the receiving surfaces to avoid a feedback loop.
  root.traverse(o=>{
    if(!o.isMesh||o.material===mats.asphalt||o.material===mats.runway||o.material===mats.water||o.material===mats.land||
       o.material===mats.sky||o.material.transparent||o===lineMesh||o===skid)return;
    o.layers.enable(layer);
  });
}
function initWeather(){
  reflectScenery(scene);
  wetCamera.layers.set(4);
  initializeRain();makeLamps();
  weatherReady=true;
}
// Reverse is selected by holding brake through zero forward speed.
// Ignore tiny sign changes from the idle suspension or slope settling.
function isBacking(c){
  return !!c.brake&&c.vx*sin(c.h)-c.vz*cos(c.h)<-.4;
}
function bulbPower(dent){
  return 1-.922*smooth((dent-.347)/.541);
}
function updateWeather(c){
  const v=atmosphere.value,t=common.uTunnel.value;
  let lit=max(t,v.y*.77,v.z);
  headlight.value.set(c.y,c.pitch,automaticLamps?lit:0,clamp(c.steer*.13,-.065,.065));
  const damage=c.spec!==2&&c.dents;
  common.uBulbs.value.set(damage?bulbPower(damage[0]):1,damage?bulbPower(damage[1]):1,
    c.spec!==2&&isBacking(c)?1:0);
  updateLanterns();movingLights(c,replay?replay.motor:traffic);
  updateRain(c,v.y>.8?1-t:0);
  reflectAsphalt(c,v.x);
}
// A reflected eye, clipped to the tangent of the strip of pavement just ahead.
// Render a low-resolution set of local objects. Distorted sky and surface
// micro-roughness live in the road material and don't require a second sky draw.
const wetCamera=new T.PerspectiveCamera(67,2,.35,235);
const previousWet={pos:V(1e6),front:V(),t:-10};
let wetTarget=null,wetPasses=0;
function reflectAsphalt(c,wet){
  common.uPlanarWet.value=0;
  if(!wetOn||wet<.09||!quality||(!c.q.strip&&(c.q.id<0||c.q.d>11))||c.air>.15||c.wet||dirtRoad(c.q.id))return;
  let v=camera.getWorldDirection(V()),p=camera.position,old=previousWet;
  let distance=quality===1?2.38:1.58;
  let width=quality===1?384:quality===2?528:720;
  if(wetTarget&&wetTarget.width===width&&old.pos.distanceToSquared(p)<distance*distance&&old.front.dot(v)>.9956&&simTime>=old.t&&simTime-old.t<.142){
    common.uPlanarWet.value=1;return;
  }
  let q=c.q.strip?{id:field.id,s:field.start,d:0}:nearest(c.x+v.x*4,c.z+v.z*4,c.q.id);
  if(!Number.isFinite(q.d))q=c.q;
  let a=roads[q.id].point(q.s),g=a.grade;
  let n=V(-sin(a.h)*g,1,cos(a.h)*g).normalize(),anchor=V(a.x,atGrade(q,a.x,a.z),a.z);
  if(c.q.strip){n.set(0,1,0);anchor.set(c.x,field.y,c.z);}
  let height=p.clone().sub(anchor).dot(n);
  if(height<.32)return;
  let eye=wetCamera;
  eye.position.copy(p).addScaledVector(n,-2*height);
  let look=v.clone().reflect(n);
  eye.lookAt(eye.position.clone().add(look));
  eye.fov=camera.fov+12;
  eye.aspect=max(1.11,camera.aspect*1.05);
  eye.updateProjectionMatrix();eye.updateMatrixWorld();
  let plane=new T.Vector4(n.x,n.y,n.z,-n.dot(anchor)+.045).applyMatrix4(eye.matrixWorld.clone().transpose());
  let corner=new T.Vector4(Math.sign(plane.x),Math.sign(plane.y),1,1).applyMatrix4(eye.projectionMatrixInverse);
  let denominator=plane.dot(corner);
  if(denominator<.0001)return;
  plane.multiplyScalar(2/denominator);
  let m=eye.projectionMatrix.elements;
  m[2]=plane.x;m[6]=plane.y;m[10]=plane.z+1;m[14]=plane.w;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  if(!wetTarget){
    wetTarget=new T.WebGLRenderTarget(width,width/2);
    common.uPuddleMap.value=wetTarget.texture;
  }
  if(wetTarget.width!==width)wetTarget.setSize(width,width/2);
  common.uWetMatrix.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
  renderer.setRenderTarget(wetTarget);
  renderer.setClearColor(0,0);
  renderer.render(scene,eye);wetPasses++;
  renderer.setRenderTarget(null);
  renderer.setClearColor(0xc8c2c0,1);
  old.pos.copy(p);old.front.copy(v);old.t=simTime;
  common.uPlanarWet.value=1;
}
