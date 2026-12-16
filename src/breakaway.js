'use strict';
// Broken body fittings persist until repair. One body per original mounting.
// Centre and half extents are in body metres. A release mask is part of every pose.
const fixtures=[
  ['L mirror',V(-1.019,.847,-.557),V(.141,.066,.097),.49],
  ['R mirror',V( 1.019,.847,-.557),V(.141,.066,.097),.49],
  ['airfoil',V(0,1.118,2.006),V(.934,.052,.153),.69],
  ['splitter',V(0,.137,-2.189),V(.902,.029,.203),.62],
  ['plate',V(0,.533,2.259),V(.284,.077,.022),.38],
  ['L exhaust',V(-.647,.36,2.176),V(.182,.113,.073),.205],
  ['R exhaust',V( .647,.36,2.176),V(.182,.113,.073),.205]
];
const bay=new Array(fixtures.length);
const slipMount=new T.Quaternion(),partStep=new T.Quaternion(),vehicleAxes=new T.Euler(0,0,0,'YXZ');
const armPoint=V(),hitPoint=V(),deltaPart=V(),pushPart=V(),bodyStep=V(),axisPart=V(),localSpin=V();
function crushState(){
  return {load:new Float32Array(6),speed:new Float32Array(6),pieces:[],timer:0,nextClink:0,lastClick:0,revision:-1,active:0};
}
function release(c,index){
  const data=c.coach,bit=1<<index;
  if(c.damageMask&bit||c.spec===2||index===2&&c.spec!==1)return;
  const spec=fixtures[index],center=spec[1],e=spec[2];
  const hit=c.strike;
  let normal=hit?V(hit.nx,0,hit.nz):V();
  const roll=(c.barrel||0)+c.bank;
  const root=new T.Quaternion().setFromEuler(vehicleAxes.set(c.pitch,-c.h,roll));
  const angle=root.clone().multiply(slipMount.setFromAxisAngle(axisPart.set(0,0,1),c.roll-c.bank));
  const origin=V(c.x+.61*cos(c.h)*sin(roll),c.y+(c.tilt||0)+.005+.61*(1-cos(roll)),c.z+.61*sin(c.h)*sin(roll));
  origin.add(bodyStep.set(0,c.spring+.014,0).applyQuaternion(root));
  const pos=center.clone().applyQuaternion(angle).add(origin);
  const s=Math.sign(center.x)||Math.sign(hit?.side||0)||1;
  const force=clamp((hit?.force||10)/22,.4,1.76);
  const toss=index<2?V(s*(2.2+force),2.36,2.54):
    index===2?V(s*1.34,3.78,3.125):index===3?V(s*1.58,1.24,-1.64):
    index===4?V(-s*1.66,2.18,2.85):V(s*1.49,1.195,2.23);
  const q=V(c.vx,c.vy,c.vz).multiplyScalar(.848);
  q.addScaledVector(toss.applyQuaternion(angle),force);
  if(normal.lengthSq()>.2)q.addScaledVector(normal,.918*force);
  const omega=V((index===3?-1:1)*(3.26+index*.63),s*(index===2?1.68:5.42),s*(index===2?2.09:4.23)).multiplyScalar(force);
  omega.applyQuaternion(angle);
  const inertia=V(3/(e.y*e.y+e.z*e.z),3/(e.x*e.x+e.z*e.z),3/(e.y*e.y+e.x*e.x));
  data.pieces[index]={pos,angle,q,omega,inertia,active:true,age:0,bounces:0,wallHits:0,nextTink:0,gnd:c.y,quiet:0,counter:0};
  c.damageMask|=bit;
}
function mountMask(spec,d){
  if(spec===2)return 0;
  let bits=0;
  if(d[2]>.61||d[0]>.96&&d[2]>.21)bits|=1;
  if(d[3]>.61||d[1]>.96&&d[3]>.21)bits|=2;
  if(spec===1&&(max(d[4],d[5])>.868||d[4]+d[5]>1.293))bits|=4;
  if(max(d[0],d[1])>.79||d[0]+d[1]>1.325)bits|=8;
  if(d[4]+d[5]>1.218)bits|=16;
  if(d[4]>.916)bits|=32;
  if(d[5]>.916)bits|=64;
  return bits;
}
function mounts(c,d){
  const pending=mountMask(c.spec,d)&~c.damageMask;
  if(pending)for(let i=0;i<fixtures.length;i++)if(pending&(1<<i))release(c,i);
}
// I_world^-1 * (r x impulse), with unit mass and diagonal box inertia.
function turnPart(a,v){
  slipMount.copy(a.angle).conjugate();
  return localSpin.crossVectors(armPoint,v).applyQuaternion(slipMount).multiply(a.inertia).applyQuaternion(a.angle);
}
function partClick(c,a,index,v,metal){
  if(v<1.16||a.age<a.nextTink)return;
  const level=clamp((v-.55)*.18);
  // One strong transient per time window. Replays retain the event by
  // identity so holding a highlight frame cannot machine-gun the sound.
  a.nextTink=a.age+.089;
  const m=c.coach;
  if(m.timer<m.nextClink&&m.lastClick>=level)return;
  m.lastClick=level;m.nextClink=m.timer+.054;
  c.clink={x:a.pos.x,z:a.pos.z,index,level,age:a.age,metal};
}
const partAxis=V(),partPlane=V();
function hardwareWalls(c,a,index,half){
  const p=a.pos,list=obstacles.get(key(p.x,p.z));
  if(!list)return;
  // All seven parts are longest along local X. Test a swept circular
  // section along that rail against the same barrier index as the chassis.
  const r=.76*half.y+.54*half.z,arm=max(.002,half.x-r*.67);
  let ready=false;
  for(let o of list){
    const rx=p.x-o.x,rz=p.z-o.z;
    const b=(o.len||0)+o.r+arm+r;
    if(abs(rx)>b||abs(rz)>b||p.y+arm+r<o.bottom||p.y-arm-r>o.top)continue;
    if(!ready){
      partAxis.set(arm,0,0).applyQuaternion(a.angle);
      const h=footprintA;h.r=r;h.n=2;
      h.x[0]=partAxis.x;h.x[1]=-partAxis.x;
      h.z[0]=partAxis.z;h.z[1]=-partAxis.z;
      ready=true;
    }
    const k=hullPatch(footprintA,fenceShape(footprintB,o),rx,rz);
    if(!k||k.depth>1e4)continue;
    const x=partAxis.x,z=partAxis.z,n=partPlane.set(k.nx,0,k.nz);
    const u=clamp(((k.dx+k.nx*(r-.5*k.depth))*x+(k.dz+k.nz*(r-.5*k.depth))*z)/max(x*x+z*z,.000001),-1,1);
    armPoint.copy(partAxis).multiplyScalar(u).addScaledVector(n,-r);
    const y=p.y+armPoint.y;
    if(y-r>o.top||y+r<o.bottom)continue;
    p.addScaledVector(n,min(k.depth+.0001,.296));
    hitPoint.crossVectors(a.omega,armPoint).add(a.q);
    let vn=-n.dot(hitPoint);
    if(vn<=0)continue;
    const w=turnPart(a,n);
    const j=vn*(vn>1?1.278:1)/(1+deltaPart.crossVectors(w,armPoint).dot(n));
    a.q.addScaledVector(n,j);a.omega.addScaledVector(w,j);
    a.omega.multiplyScalar(.943);
    if(vn>.61)a.wallHits++;
    partClick(c,a,index,vn,o.kind==='steel');
  }
}
function flyHardware(c,a,index,dt){
  if(!a.active)return;
  const half=fixtures[index][2];
  a.age+=dt;
  a.q.multiplyScalar(1/(1+fixtures[index][3]*dt));
  a.q.y-=9.81*dt;
  a.omega.multiplyScalar(1/(1+dt*.65));
  a.pos.addScaledVector(a.q,dt);
  partStep.set(dt*a.omega.x*.5,dt*a.omega.y*.5,dt*a.omega.z*.5,1).normalize();
  a.angle.premultiply(partStep).normalize();
  hardwareWalls(c,a,index,half);
  if(++a.counter===1||a.counter%4===0){
    const p=a.pos;
    let ground=terrainHeight(p.x,p.z,nearest(p.x,p.z),p.y);
    a.gnd=max(-.19,min(ground,a.gnd+.35));
  }
  // Box support in the road normal. Use the downward-facing corner, not
  // a single centre height. The long wing can catch an edge as it rolls.
  axisPart.set(0,1,0).applyQuaternion(slipMount.copy(a.angle).conjugate());
  armPoint.set(axisPart.x>0?-half.x:half.x,axisPart.y>0?-half.y:half.y,axisPart.z>0?-half.z:half.z).applyQuaternion(a.angle);
  let depth=a.gnd-a.pos.y-armPoint.y;
  if(depth>0){
    a.pos.y+=depth;
    hitPoint.crossVectors(a.omega,armPoint).add(a.q);
    if(hitPoint.y<0){
      const vn=-hitPoint.y,mu=.57;
      const angular=turnPart(a,pushPart.set(0,1,0));
      const mass=1+angular.z*armPoint.x-angular.x*armPoint.z;
      const j=vn*(vn>1?.217+1:1)/mass;
      a.q.y+=j;a.omega.addScaledVector(angular,j);
      if(vn>.61)a.bounces++;
      partClick(c,a,index,vn,false);
      hitPoint.crossVectors(a.omega,armPoint).add(a.q);hitPoint.y=0;
      const vt=hitPoint.length();
      if(vt>.0001){
        const t=hitPoint.multiplyScalar(-1/vt);
        const w=turnPart(a,t);
        const jt=min(mu*j,vt/(1+deltaPart.crossVectors(w,armPoint).dot(t)));
        a.q.addScaledVector(t,jt);a.omega.addScaledVector(w,jt);
      }
    }
    a.omega.multiplyScalar(.933);a.q.multiplyScalar(.977);
    if(a.q.lengthSq()<.089&&a.omega.lengthSq()<3.4)a.quiet+=dt;
    else a.quiet=0;
    if(a.quiet>.154||a.age>6){a.active=false;a.q.set(0,0,0);a.omega.set(0,0,0);}
  }
  if(a.age>12)a.active=false;
}

// A short damped stroke separates peak compression from the residual set.
// All timing is simulation time, including when recording a replay at 30 Hz.
function stepHardware(c,dt,allowRelease=true){
  const target=c.spec===1&&(c.brake>0||c.hand)?smooth((c.speed-8)/14):0;
  if(c.airBrake||target){
    c.airBrake=damp(c.airBrake||0,target,target?8.8:5.6,dt);
    if(c.airBrake<.0002)c.airBrake=0;
  }
  if(c.spec===2||(!c.coach&&!c.revision))return;
  let a=c.coach;
  if(!a){
    if(!c.dents.some(x=>x>0))return;
    a=c.coach=crushState();
  }
  if(a.revision!==c.revision){a.active=.42;a.revision=c.revision;}
  if(a.active>0){
    a.active=max(0,a.active-dt);
    for(let i=0;i<6;i++){
      const hz=i===2||i===3?49:57;
      const error=c.dents[i]-a.load[i];
      a.speed[i]+=(error*hz*hz-1.044*hz*a.speed[i])*dt;
      a.load[i]=clamp(a.load[i]+dt*a.speed[i],0,1.084);
    }
    // Release after the mounts have started to move, even on slow-motion replays.
    if(allowRelease)mounts(c,a.load);
    if(!a.active){a.load.set(c.dents);a.speed.fill(0);}
  }
  a.timer+=dt;
  for(let i=0;i<a.pieces.length;i++)if(a.pieces[i])flyHardware(c,a.pieces[i],i,dt);
}
function initLooseParts(src){
  const surfaces=new Map();
  src.body.traverse(m=>{if(m.isMesh)surfaces.set(m.geometry,m.material);});
  const coatings=new Map();
  for(let [bit,parts] of islandParts){
    let index=Math.log2(bit),group=new T.Group();
    group.visible=false;group.name=fixtures[index][0];scene.add(group);bay[index]=group;
    for(let {island,source,kit} of parts){
      const m=surfaces.get(source);
      if(!coatings.has(m)){
        const coat=new T.ShaderMaterial({
          uniforms:{...m.uniforms,hasDent:U(0),detached:U(0)},
          vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,side:m.side
        });
        coatings.set(m,coat);
      }
      let o=new T.Mesh(island,coatings.get(m));
      o.position.copy(fixtures[index][1]).multiplyScalar(-1);
      o.userData.kit=kit;
      group.add(o);
    }
  }
}
function displayLooseParts(c){
  for(let i=0;i<bay.length;i++){
    const group=bay[i];if(!group)continue;
    const p=c.coach?.pieces[i];
    group.visible=!!(c.spec!==2&&p&&(c.damageMask&(1<<i)));
    if(!group.visible)continue;
    group.position.copy(p.pos);group.quaternion.copy(p.angle);
    for(let o of group.children)o.visible=!o.userData.kit||c.spec===1;
  }
}
// Seven floats for a released fitting. Allocate only for frames that need it.
function rememberHardware(c,f){
  f.damageMask=c.damageMask||0;
  if(!c.coach){f.hasFlex=false;return;}
  f.hasFlex=true;
  (f.flex??=new Float32Array(6)).set(c.coach.load);
  if(!f.damageMask)return;
  const v=f.shed??=new Float32Array(7*fixtures.length);
  for(let i=0;i<fixtures.length;i++)if(f.damageMask&(1<<i)){
    const item=c.coach.pieces[i];
    item.pos.toArray(v,7*i);item.angle.toArray(v,7*i+3);
  }
}
function replayHardware(c,a,b,f){
  const state=f<.5?a:b;
  c.damageMask=state.damageMask||0;
  if(!a.hasFlex&&!b.hasFlex){c.coach=null;return;}
  let rig=c.coach??=crushState();
  for(let i=0;i<6;i++)rig.load[i]=mix(a.hasFlex?a.flex[i]:a.dents[i],b.hasFlex?b.flex[i]:b.dents[i],f);
  for(let i=0;i<fixtures.length;i++)if(c.damageMask&(1<<i)){
    const p=rig.pieces[i]??={pos:V(),angle:new T.Quaternion()},at=7*i;
    const first=a.damageMask&(1<<i)?a:b,last=b.damageMask&(1<<i)?b:a;
    p.pos.fromArray(first.shed,at).lerp(bodyStep.fromArray(last.shed,at),f);
    p.angle.fromArray(first.shed,at+3).slerp(slipMount.fromArray(last.shed,at+3),f);
  }
}
