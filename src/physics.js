'use strict';
let surfaceWater=0,fallingRain=0;
const ratios = [0, 114, 81, 62, 49, 41, 35.5]; // rpm per km/h
function vehicle(s = 0, t = 1.85, id = 0) {
  let p=roads[id].point(s,t);p.y=surface(p.x,p.z);
  return {
    ...p,
    vx: 0,
    vz: 0,
    w: 0,
    steer: 0,
    roll: 0,
    pitch: Math.asin(p.grade),
    spring: 0,rotorFront:0,rotorRear:0,
    bounce: 0,
    wheelsY: [0, 0, 0, 0],
    heights:new Float64Array(4), patchVy:new Float64Array(4), compression:new Float64Array(4),
    normal:new Float64Array([.25,.25,.25,.25]),footing:new Float64Array([1,1,1,1]),
    groundPitch:Math.asin(p.grade),groundBank:0,ax:0,ay:0,tires:4,
    roofRide:0,supported:0,travelRate:0,wheelAngle:0,slideFront:0,slideRear:0,gripFront:1,gripRear:1,spinForce:0,
    combined:0,reverseHold:0,grindKind:0,launchId:-1,landingSpeed:0,landingPitch:0,
    bank: 0,
    travel: 0,
    speed: 0,
    slip: 0,
    rpm: 950,
    gear: 1,
    shift: 0,
    feather:false,burnout:false,revHold:false,limiter:0,blip:0,
    spin: 0,
    brake: 0,
    gas: 0,
    impact: 0,
    wreck: 0, wreckForce: 0,
    hit: 0,
    q: nearest(p.x, p.z),
    safe: [s, t, id],
    off: 0,
    respawns:0, safePoint:{x:p.x,z:p.z},vy:0,air:0,clearance:0,wet:false,beach:null,
    takeoffSpeed:0,takeoffY:0,flight:0,drop:0,landing:0,
    initializedGround:false,unload:0,launchVy:-49,pitchRate:0,rollRate:0,spinRear:0,spinDiff:0,slide:0,flightTime:0,
    turnOver:0,barrel:0,barrelRate:0,roof:false,tilt:0,rebound:0,load:0,
    twist:0,shock:0,grind:0,rub:null,kick:0,kickX:0,kickZ:0,
    pedal:0,lastForce:0,strike:null,cascade:null,clink:null,strikes:0,dents:new Float32Array(6),abrasion:null,swatch:null,revision:0,coach:null,damageMask:0,airBrake:0,
  };
}
function recover(c) {
  let { safe, respawns } = c;
  Object.assign(c, vehicle(...safe), { respawns: respawns + 1 });
}
// An assisted sequential gearbox. Reverse remains on the brake and the
// clutch engages automatically. Reject a downshift above the redline.
function paddle(c,dir){
  let forward=c.vx*sin(c.h)-c.vz*cos(c.h),target=c.gear+dir;
  if(c.shift>0.027 || target<1 ||target>=ratios.length || forward<-.4)return 'Unavailable';
  if(target>1&&forward<2.35)return 'Launch in first gear';
  let requested=forward*3.6*ratios[target];
  if(requested>7790)return 'Downshift blocked   /   RPM';
  c.gear=target;c.shift=.142;
  if(dir<0)c.blip=.13;
  return '';
}
function wheelWear(c,i){return smooth((c.dents[i]-.45)/.55);}
function stepCar(c, dt, input, movingContact = null, film = 0) {
  let { gas = 0, brake = 0, steer = 0, hand = false } = input;
  const modeDrive=input.handling??1,free=modeDrive!==0,drift=modeDrive===2;
  if(c.wreck){gas=steer=0;brake=hand=false;}
  if(c.roof||(c.turnOver&&!c.air)){gas=steer=0;brake=hand=false;}
  c.supported=max(0,c.supported-dt);c.roofRide=max(0,c.roofRide-dt);
  c.impact=max(0,c.impact-dt*3);
  c.shock=max(0,c.shock-dt);
  c.grind=max(0,c.grind-dt*6.4);
  c.kick*=exp(-dt*9.3);
  c.twist*=exp(-dt*(c.air?.78:3.3));
  // Decaying brake work in kJ per axle. Use the post-saturation force,
  // with faster cooling in moving air and rain. No calibrated temperatures.
  if(c.rotorFront+c.rotorRear>.003){
    const cooling=1/(1+dt*(.015+.00079*c.speed+.032*film));
    c.rotorFront*=cooling;c.rotorRear*=cooling;
  }
  let fx = sin(c.h),
    fz = -cos(c.h),
    rx = -fz,
    rz = fx,
    v = c.vx * fx + c.vz * fz,
    lat = c.vx * rx + c.vz * rz,
    sp = abs(v),
    km = sp * 3.6;
  let dirt = onLoose(c.q),
    grip = (dirt ? (dirtRoad(c.q.id)&&c.q.d<4.3?.81:.635) : 1) * (c.spec === 2 ? 0.93 : c.spec ? 1.07 : 1);
  // Wetness changes tire force in free drive. Both timekeeping modes use
  // the same dry baseline so stored split times stay comparable.
  if(film>0&&!(c.q.id===0&&inSpan(c.q.s,tunnel))){
    grip*=1-film*(dirt?.115:.056+.091*smooth(sp/32));
  }
  // Smooth rack response. The angle limit tapers with speed so a keyboard
  // press can still use the full tire envelope without immediately plowing.
  const steeringSpeed=c.speed;
  let rack=.043+.51/(1+(steeringSpeed/10.9)**2);
  if(drift)rack+=.049*smooth(steeringSpeed/11);
  if(steer*lat>0)rack+=.196*smooth((abs(lat)-1.26)/6.4);
  const rate=steer*c.steer<0?19:!steer?15:input.digital?(free?10.7:9.2):14;
  c.steer=damp(c.steer,steer,rate,dt);
  // A crushed corner changes toe, rolling drag and load capacity. Only the
  // small residual alignment error reaches the steering rack. Keep the
  // effect repairable, and disable it for timed and opponent runs.
  const wear=!!input.wear&&c.revision>0;
  const lf=wear?wheelWear(c,0):0,rf=wear?wheelWear(c,1):0;
  const lr=wear?wheelWear(c,4):0,rr=wear?wheelWear(c,5):0;
  const alignment=.012*(rf-lf)+.004*(lr-rr);
  c.wheelAngle=damp(c.wheelAngle,c.steer*rack+alignment,25,dt);
  let manual=!!input.manual;
  c.limiter=max(0,c.limiter-dt);
  c.blip=max(0,c.blip-dt);
  c.revHold=!!(!c.air&&hand&&c.speed<1.08&&(c.revHold||gas>.05));
  c.burnout=!!(drift&&!hand&&brake>.64&&gas>.56&&!c.air&&!c.roof&&!c.turnOver&&!c.wet&&c.speed<(c.burnout?12.7:2.81));
  if(c.burnout)c.gear=1;
  c.feather=!!(input.feather&&drift&&gas&&!brake&&!hand&&!c.air&&!c.burnout);
  if(c.feather)gas=min(gas,featherThrottle(c,film));
  if((manual||c.revHold||c.burnout)&&c.rpm>7650&&c.limiter===0&&gas>.78)c.limiter=.068;
  c.pedal=gas;
  if(c.limiter>0)gas*=.14;
  c.gas = c.blip>.048?max(.67,gas):gas;
  c.brake = brake || hand;
  c.shift = max(0, c.shift - dt);
  if(manual && sp < 1.7 && c.gear>1){c.gear=1;c.shift=0;}
  if (c.shift === 0 && !manual && !c.revHold && !c.air) {
    let old = c.gear;
    if (km * ratios[c.gear] > 7350 && c.gear < 6) c.gear++;
    if (km * ratios[c.gear] < 3940 && c.gear > 1) c.gear--;
    if (old !== c.gear) c.shift = 0.15;
  }
  // Once unloaded, the driven wheels can outrun road speed. Inertia
  // and fuel cut set the pitch until the clutch takes up on touchdown.
  if(c.air>.052&&!c.roof){
    if(c.rpm>7750&&!c.limiter&&gas>.82)c.limiter=.035+.007*sin(c.air*34.+c.gear);
    const demand=(c.limiter?0:gas)*(1-.86*clamp(+brake));
    const friction=2220+.291*c.rpm;
    const torque=demand*(10260-.286*c.rpm);
    c.rpm=clamp(c.rpm+dt*(torque-friction),947,7910);
  }else c.rpm = damp(
    c.rpm,
    c.burnout?clamp(1430+6470*gas-271*abs(c.w),1020,7830):c.revHold?min(7940,940+gas*7030):clamp(max(940+gas*1280,km*ratios[c.gear])+(hand?gas*2100:0)+(c.blip/.13)*448,920,7980),
    c.burnout?4.88:c.revHold?(gas>.5?5.8:2.85):c.blip>0?29:13,
    dt
  );
  // All forces below are per unit mass. Resolve the two axles in their
  // respective wheel frames. The normal loads come from the four springs.
  const tipped=c.turnOver||c.roof;
  let accel=0,sideAccel=0,wheelSlip=0;
  if(c.air||tipped){
    let drag=exp(-dt*(c.air?.00078*c.speed:c.roof?1.51:.64));
    v*=drag;lat*=drag;
    if(c.supported&&!tipped&&abs(c.vy)<.94)v+=dt*(5.38*gas-3.7*brake);
    c.w*=exp(-dt*(c.air?.155:1.35));
    c.slideFront=c.slideRear=0;
    c.revHold=false;
    if(c.air&&c.air<=.052)c.rpm=damp(c.rpm,gas*6740+1020,7,dt);
  }else if(c.revHold){
    v=lat=c.w=0;
  }else if(c.burnout){
    // Front brake hold. Opposing pedals spin the driven rear tires. With
    // steering, bleed off brake pressure to let the front axle follow the
    // steering angle. A power circle has no prescribed path or yaw rate.
    let cf=cos(c.wheelAngle),sf=sin(c.wheelAngle);
    let front=clamp((c.normal[0]+c.normal[1])*12.6*grip,1.2,8);
    let rear=clamp((c.normal[2]+c.normal[3])*10.1*grip,1.2,7);
    let omega=c.w+c.twist,across=lat+1.398*omega,tail=lat-1.395*omega;
    let side=cf*across-sf*v,along=cf*v+sf*across;
    const tread=c.rpm/(ratios[1]*3.6),delta=max(.1,tread-v);
    const wheelForce=rear/hypot(delta,tail);
    let drive=wheelForce*delta,ry=-wheelForce*tail;
    const open=smooth(abs(c.steer)/.85);
    const stop=min(.94*front,drive*(1-.91*open)+max(0,along)*.46);
    let fy=-sqrt(max(0,front**2-stop**2))*Math.tanh(side*1.61);
    accel=drive-stop*cf-fy*sf-.093*v-9.81*sin(c.groundPitch);
    sideAccel=fy*cf-stop*sf+ry-.09*lat;
    let yawAcc=(1.398*(sideAccel-ry+.09*lat)-1.395*ry)/2.07;
    c.w=clamp(c.w+dt*(yawAcc-.161*omega),-3.34,3.34);
    v+=accel*dt;lat+=sideAccel*dt;
    if(abs(c.steer)<.025&&sp<.35&&abs(lat)<.35){v=lat=c.w=0;}
    c.slideFront=atan2(side,max(1,abs(along)));c.slideRear=atan2(tail,max(1,abs(v)));
    wheelSlip=smooth((tread-sp)/9);
    c.slide=damp(c.slide,wheelSlip,13,dt);
  }else{
    const cf=cos(c.wheelAngle),sf=sin(c.wheelAngle),omega=c.w+c.twist;
    const lateralF=lat+1.398*omega,lateralR=lat-1.395*omega;
    const alongF=cf*v+sf*lateralF,acrossF=cf*lateralF-sf*v;
    // Finite creep stiffness avoids a slip ratio singularity near zero.
    const af=atan2(acrossF,sqrt(alongF*alongF+5.4));
    const ar=atan2(lateralR,sqrt(v*v+5.4));
    const tireResponse=clamp(24+sp*1.31,26,79);
    c.slideFront=damp(c.slideFront,af,tireResponse,dt);
    c.slideRear=damp(c.slideRear,ar,tireResponse,dt);
    let gripCar=grip/(dirt?(dirtRoad(c.q.id)&&c.q.d<4.3?.81:.635):1);
    const tire=12.61*gripCar*(1+min(.188,v*v*.000065));
    const normal=c.normal,road=c.footing;
    const weightF=normal[0]*road[0]+normal[1]*road[1];
    const weightR=normal[2]*road[2]+normal[3]*road[3];
    let front=tire*clamp(weightF,.018,.72);
    let rear=tire*clamp(weightR,.018,.78);
    if(c.wet){front=rear=3.33;}
    if(wear){
      front*=1-.071*(lf+rf);
      rear*=1-.067*(lr+rr);
      if(c.damageMask&4)rear*=1-.074*smooth(sp/49);
    }
    const wingStop=c.spec===1&&!((c.damageMask||0)&4)?(c.airBrake||0):0;
    rear*=1+wingStop*.045*smooth(sp/40);
    const atSpeed=smooth(sp/6.7);
    const torque=gas*(c.spec===1?10.48:c.spec===2?8.67:9.66);
    const peak=.78+.22*sin(c.rpm*.000408);
    let drive=torque*peak/(1+.0143*sp);
    if(c.shift)drive*=.18;
    const held=km*ratios[c.gear];
    if(manual&&v>=0){
      drive*=(c.gear===1?1:mix(.41,1,smooth((held-1070)/2610)))*(1-smooth((held-7550)/235));
      drive-=smooth((held-7690)/185)*3.21;
    }else if(c.gear===6)drive*=1-smooth((held-7310)/466);
    // Hold zero briefly before engaging reverse when braking from speed.
    if(v>1.3)c.reverseHold=.32;
    else if(!brake)c.reverseHold=0;
    else c.reverseHold=max(0,c.reverseHold-dt);
    let braking=0;
    if(brake>0){
      if(v>.09||c.reverseHold>0){
        drive=0;braking=brake*min(13.86,max(0,v)/dt);
      }else drive=-brake*5.52*clamp((11+v)/2.6);
    }
    if(v<-.08&&gas){drive=gas*min(-v/dt,12.86);}
    const differential=drift?.067:free?(c.spec===1?.34:.283):.45;
    let longF=drive*differential-braking*.642;
    let longR=drive*(1-differential)-braking*.358;
    if(hand){
      longF=0;longR=-Math.sign(v)*min(sp/dt,rear*.98);
    }
    let angleF=c.slideFront,angleR=c.slideRear;
    const skid=hand?1:drift?clamp((abs(angleR)*2.2+abs(c.wheelAngle)*1.25)*gas):0;
    c.slide=damp(c.slide,skid*atSpeed,hand?17:6.2,dt);
    const loadUse=clamp((abs(angleF)+abs(angleR)-.025)*4);
    const limitF=front*(braking?.94:1-.37*loadUse);
    const limitR=rear*(braking?.94:hand?.986:drift?.965-.18*smooth((abs(angleR)-.23)/.19):1-.43*loadUse);
    wheelSlip=hand?1:clamp((abs(longR)-limitR)/max(1,rear));
    longF=clamp(longF,-limitF,limitF);longR=clamp(longR,-limitR,limitR);
    if(braking&&!hand&&v>0){
      const w=bodyMass(c)*min(sp,abs(v))*dt*.91;
      c.rotorFront+=w*max(0,-longF);
      c.rotorRear+=w*max(0,-longR);
    }
    const fyMax=sqrt(max(0,front*front-longF*longF));
    const ryMax=sqrt(max(0,rear*rear-longR*longR));
    let fLat=-fyMax*sin(1.39*Math.atan(8.44*angleF));
    let rLat=-ryMax*sin(1.37*Math.atan(9.83*angleR));
    rLat*=1-(hand?.89:drift?.415:.17)*c.slide;
    // Longitudinal resistance, gravity and tire work. Grip cannot create
    // thrust while the wheels are disconnected from the pavement.
    let slope=c.groundPitch,grade=9.81*sin(slope)*clamp(c.load||1,.19,2.5);
    let roll=(c.wreck?6:0)+(dirt?.59:.24)+(!gas&&!brake?.41:0);
    let drag=.000955*v*sp+v*(dirt?.078:.012)+Math.sign(v)*min(sp/dt,roll);
    drag+=.000464*v*sp*wingStop;
    if(wear)drag+=(lf+rf+lr+rr)*.019*v;
    accel=longF*cf-fLat*sf+longR-drag-grade;
    sideAccel=fLat*cf+sf*longF+rLat-9.81*sin(c.groundBank);
    let yawAcc=(1.398*(fLat*cf+sf*longF)-1.395*rLat)/2.07;
    // Stability control applies a bounded corrective moment. Its authority
    // falls in Drift and during handbrake turns. Preserve collision spin.
    const beta=atan2(lat,max(4,sp)),amount=smooth(sp/10);
    // Progressive assistance when countersteering. Reducing the power
    // request lets the rear hook up again instead of trapping it at peak slip.
    let assist=hand?.066:drift?.34+.51*smooth((abs(beta)-.235)/.315):free?.77:1.32;
    let yawRef=v*Math.tan(c.wheelAngle)/2.793;
    let maxYaw=min(2.6,(front+rear)/max(4,sp));
    let target=clamp(yawRef,-maxYaw,maxYaw);
    const correction=clamp(beta*10.5+(target-c.w)*2.94,-6.6,6.6);
    yawAcc+=assist*amount*correction*clamp(c.load||1,.12,1);
    // Low-speed slip is blended into rolling constraints smoothly to
    // eliminate lateral oscillation when parking or changing direction.
    let mixToRoad=1-smooth((c.speed-1.1)/4.4);
    if(c.shock>.003)mixToRoad*=.06;
    c.w=clamp(c.w+yawAcc*dt,-3.95,3.95);
    v+=accel*dt;lat+=sideAccel*dt;
    if(brake&&c.reverseHold>0&&v<.1)v=0;
    if(!gas&&!brake&&abs(v)<.1&&abs(slope)<.172&&abs(lat)<.56)v=0;
    if(hand&&abs(v)<.12)v=0;
    c.w=damp(c.w,yawRef,27*mixToRoad,dt);
    lat=damp(lat,c.w*1.393,22*mixToRoad,dt);
    if(sp<.06&&abs(lat)<.035&&abs(c.w)<.015)lat=c.w=0;
    c.gripFront=front;c.gripRear=rear;
    c.combined=loadUse;
  }
  c.ax=damp(c.ax,accel,16,dt);c.ay=damp(c.ay,sideAccel,15,dt);
  c.spinForce=damp(c.spinForce,wheelSlip,12,dt);
  c.spinDiff=damp(c.spinDiff,c.burnout?c.rpm/(ratios[1]*3.6)-v:c.air?(gas-.24)*9:hand?-v:gas*c.spinForce*(drift?16:6.2),c.air?2:12.7,dt);
  c.spinRear+=dt*c.spinDiff/.346;
  if(!c.air&&!hand&&!c.burnout)c.rpm=min(7990,c.rpm+c.spinForce*gas*dt*4280);
  c.h=angle(c.h+(c.w+c.twist)*dt);
  c.vx=fx*v+rx*lat;c.vz=fz*v+rz*lat;
  c.slip=c.air||tipped?0:c.burnout?c.spinForce:clamp(smooth(c.speed/8)*(
    smooth((max(abs(c.slideRear),.7*abs(c.slideFront))-.077)/.31)+
    c.spinForce*(hand?.87:drift?.72:.41)+abs(lat)*.017));
  let oldX=c.x,oldZ=c.z;
  c.x+=c.vx*dt;c.z+=c.vz*dt;
  limitRegion(c,dt);
  collide(c);
  if(movingContact)movingContact(c);
  // Several overlapping roots may press at the same instant. Spread any
  // remaining separation over subsequent contact steps instead of popping.
  let delta=hypot(c.x-oldX,c.z-oldZ),allowed=dt*max(sp,c.speed,hypot(c.vx,c.vz))+.078;
  if(delta>allowed){c.x=oldX+(c.x-oldX)*allowed/delta;c.z=oldZ+(c.z-oldZ)*allowed/delta;}
  resolveTerrain(c,dt,oldX,oldZ,dirt,accel,v);
}
// Keep the rival inside its grip budget. Scan one lap backwards to
// propagate braking requirements and sample a continuous speed envelope.
// One small array per model and lane, built on demand.
const raceEnvelopes=new Map();
function linePlan(spec,lane){
  const key=spec*2+(lane<0),m=main.n,step=main.step;
  if(raceEnvelopes.has(key))return raceEnvelopes.get(key);
  const curve=new Float32Array(m),limit=new Float32Array(m);
  const grip=spec===2?.87:spec===1?1.045:1;
  let pt=main.pts;
  for(let j=0;j<m;j++){
    let a=pt[(j+m-2)%m],b=pt[(j+2)%m];
    const bend=angle(b.h-a.h)/(4*step);
    curve[j]=bend/(1-lane*bend);
    limit[j]=sqrt(7.96*grip/max(.002,abs(curve[j])));
  }
  for(let j=m*2-1;j>=0;j--){
    let k=j%m,flat=clamp(7.5*grip+9.81*pt[k].grade,4.8,8.8);
    limit[k]=min(limit[k],sqrt(limit[(k+1)%m]**2+step*2*flat));
  }
  // Ramp throttle back in as the wheel unwinds. Advancing the target
  // alone makes the car ask for full throttle while still at the apex.
  for(let j=0;j<m*2;j++){
    let k=j%m;
    limit[k]=min(limit[k],sqrt(limit[(k+m-1)%m]**2+step*7.65*grip));
  }
  raceEnvelopes.set(key,limit);
  return limit;
}
function pilot(c,cap=39,lane=1.25){
  let s=nearest(c.x,c.z,0).s,v=c.speed;
  let lead=clamp(4.9+v*.412,5,19),p=main.point(s+lead,lane);
  const path=linePlan(c.spec||0,lane),u=wrap(s+1.1+.19*v,L)/main.step;
  let i=floor(u);
  let target=min(cap,mix(path[i],path[(i+1)%main.n],u-i),path[clamp(floor(s/main.step),0,main.n-1)]);
  let err=angle(atan2(p.x-c.x,c.z-p.z)-c.h);
  return {
    steer:clamp(err*4.41+c.w*.195,-1,1),
    gas:clamp((target-v)*.75),
    brake:clamp((v-target-.33)*.72),
  };
}
