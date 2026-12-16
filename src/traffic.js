'use strict';
// Road traffic has its own lane distances. Sample the road network once and
// round off junctions with quadratic arcs before generating the two lanes.
// Direction is built into the path. Its unit is the metre, including bends.
const commuterCoats=[0xedc083,0x568297,0x8d2421,0xe1e0df,0x99b2b0,0x243843,0x668c9a,0x863325,0x47604c,0xddd9cb,0x3e4048];
const clubCoats=[0xc52314,0xf5b421,0x089884];
function localCoat(i){return i>=28?clubCoats[i-28]:commuterCoats[i%commuterCoats.length];}
function drivingLane(useBranch,dir){
  let legs=[[0,0,L]];
  if(useBranch===2)legs=[[0,0,197],[2,0,roads[2].length],[0,491,L]];
  if(useBranch===6)legs=[[0,0,1911],[6,0,roads[6].length],[0,2570,L]];
  let centres=[];
  for(let j=0;j<legs.length;j++){
    const [id,s,e]=legs[j],r=roads[id],end=j===legs.length-1;
    const approach=j?(useBranch===6&&j===2?13.1:9.6):0,exit=end?0:(id===6?13.1:9.6);
    let length=e-s-approach-exit,m=Math.ceil(length/1.64);
    for(let k=0;k<m;k++)centres.push(r.point(s+approach+length*k/m));
    if(end)continue;
    let [next,station]=legs[j+1],a=r.point(e-exit),b=r.point(e),c=roads[next].point(station+exit);
    for(let i=0;i<18;i++){
      let t=i/18,u=1-t;
      centres.push({x:a.x*u*u+2*u*t*b.x+c.x*t*t,z:a.z*u*u+2*u*t*b.z+c.z*t*t,corner:true,narrow:id===6?4*u*t:0});
    }
  }
  if(dir<0)centres.reverse();
  const N=centres.length,pt=i=>centres[wrap(i,N)];
  let length=0;
  const lane=centres.map((p,i)=>{
    let a=pt(i-1),b=pt(i+1);
    let h=atan2(b.x-a.x,a.z-b.z);
    let track=2.17-(p.narrow||0)*.83;
    let x=p.x+track*cos(h),z=p.z+track*sin(h);
    let q=p.corner?nearest(x,z):p;
    let y=q.id===0?q.y:atGrade(q,x,z);
    let limit=p.corner?5.6:inTown(q.id,q.s)?10.7:q.id===2?13.5:q.id===6?14.7:17.5;
    return {x,z,h,y,limit,id:q.id,s:q.s};
  });
  const get=i=>lane[wrap(i,N)];
  for(let i=0;i<N;i++){
    let a=get(i),b=get(i+1),from=get(i-1),to=get(i+1);
    a.d=length;
    a.len=hypot(b.x-a.x,b.z-a.z,b.y-a.y);
    a.pitch=atan2(to.y-from.y,hypot(to.x-from.x,to.z-from.z));
    length+=a.len;
    let curve=abs(angle(to.h-from.h))/max(.65,hypot(to.x-from.x,to.z-from.z));
    a.limit=min(a.limit,sqrt(3.21/(curve+.00001)));
    a.bank=clamp(angle(to.h-from.h)*a.limit*a.limit*.0018,-.024,.024);
    a.cos=cos(a.h);a.sin=sin(a.h);
  }
  // Propagate a braking envelope backwards, including the seam.
  for(let i=N+48;i>=0;i--){
    let a=get(i),b=get(i+1);
    a.limit=min(a.limit,sqrt(b.limit*b.limit+5.42*a.len));
  }
  function sample(v){
    let d=v.d=wrap(v.d,length),j=v.cell||0;
    if(abs(d-lane[j].d)>length*.5)j=d<length*.5?0:N-1;
    while(j>0&&lane[j].d>d)j--;
    while(j<N-1&&lane[j+1].d<=d)j++;
    v.cell=j;
    let a=lane[j],b=lane[j===N-1?0:j+1],k=(d-a.d)/a.len;
    let h=a.h+angle(b.h-a.h)*k;
    v.limit=mix(a.limit,b.limit,k)*v.style;
    v.h=h+v.yaw;
    v.fx=sin(h);v.fz=-cos(h);
    v.x=mix(a.x,b.x,k)-v.fz*v.offset;
    v.y=mix(a.y,b.y,k);
    v.z=mix(a.z,b.z,k)+v.fx*v.offset;
    v.pitch=mix(a.pitch,b.pitch,k);
    v.bank=mix(a.bank,b.bank,k);
    v.vx=v.fx*v.v-v.fz*v.lateral;
    v.vz=v.fz*v.v+v.fx*v.lateral;
    v.rpm=874+abs(v.v)*134;
    v.gas=clamp(.23+(v.limit-v.v)*.23);
  }
  let joins=[197,491,1911,2570].map(st=>{
    let p=main.point(st),best=Infinity,station=0;
    for(let a of lane){
      let sq=(p.x-a.x)**2+(p.z-a.z)**2;
      if(sq<best){best=sq;station=a.d;}
    }
    return station;
  });
  return {sample,length,lane,dir,useBranch,joins};
}
const densityNames=['None','Local','Busy'];
const crossings=[null,null,null,null];
let density=1,traffic=[],trafficClock=0,lanes=[],nearestMotor=null;
function seedTraffic(){
  if(!lanes.length)for(let road of [0,2,6])for(let dir of [1,-1])lanes.push(drivingLane(road,dir));
  let count=density===1?16:density===2?28:0;
  traffic.length=0;crossings.fill(null);
  nearestMotor=null;trafficClock=0;
  const random=randomSource(3879);
  // The first pair pass the overlook and the next pair start in the marina.
  let stops=[[1,0,85],[0,0,168],[2,2,253],[3,2,351],[5,6,751],[4,6,1358],
     [0,0,882],[1,0,1190],[2,0,1440],[5,0,1792],[4,0,2648],[3,0,2891],
     [0,0,3225],[1,0,3480],[4,0,4034],[3,0,4352],
     [0,0,398],[1,0,577],[2,0,1102],[3,0,1552],[1,0,2321],[0,0,2100],
     [5,6,243],[4,6,1023],[3,0,3118],[5,0,3779],[0,0,4217],[2,2,46]];
  for(let i=0;i<count;i++){
    let [which,id,s]=stops[i],path=lanes[which],p=path.lane;
    let j=p.findIndex(a=>a.id===id&&abs(a.s-s)<1.21);
    if(j<0)throw Error('Unknown traffic start '+id+' / '+s);
    let v={index:i,path,cell:j,guard:true,body:null,side:0,lift:0,d:p[j].d,style:.83+.175*random(),v:0,
      lf:0,rf:0,ls:0,rs:0,lr:0,rr:0,
      yaw:0,spinRate:0,offset:0,lateral:0,hold:0,target:100,brake:0,spin:0};
    path.sample(v);v.v=v.limit;path.sample(v);
    traffic.push(v);
  }
}
function clearDriveway(p){
  // A deliberate travel or vehicle recovery must land in an empty space.
  // Let the affected driver start further along its own loop, off camera.
  for(let v of traffic){
    if(hypot(p.x-v.x,p.z-v.z)>8)continue;
    v.body=null;v.lift=v.side=v.w0=v.w1=v.w2=v.w3=0;
    for(let n=0;n<8;n++){
      v.d+=n?49:284;v.lateral=v.yaw=v.spinRate=v.offset=v.hold=0;v.path.sample(v);
      v.v=v.limit;
      if(!traffic.some(a=>a!==v&&hypot(a.x-v.x,a.z-v.z)<29))break;
    }
  }
  trafficClock=0;
}
function changeDensity(dir=1){
  density=wrap(density+dir,densityNames.length);
  save('traffic',density);seedTraffic();clearDriveway(player);
  clearHistory();
  say('Free drive traffic   /   '+densityNames[density]);
}
function anticipate(v,other,driver=false){
  let dx=other.x-v.x,dz=other.z-v.z;
  if(abs(dx)>45||abs(dz)>45||abs(other.y-v.y)>6||other===v)return;
  let along=dx*v.fx+dz*v.fz,cross=-dx*v.fz+dz*v.fx;
  let parallel=v.fx*sin(other.h)-v.fz*cos(other.h);
  if(along<=.05)return;
  // Look along a shared curve when two lane headings differ on a bend.
  if(!driver&&v.path===other.path){
    let gap=wrap(other.d-v.d,v.path.length);
    if(gap<44){along=gap;cross=other.offset-v.offset;}
  }
  let front=other.vx*v.fx+other.vz*v.fz;
  let side=-other.vx*v.fz+other.vz*v.fx;
  let crossing=abs(parallel)<.64;
  let projected=cross+side*clamp((along-2)/max(3,v.v-front),0,.84);
  if(abs(cross)>(crossing?2.94:2.14)&&
    !(crossing&&abs(projected)<2.52&&along<18))return;
  if(!driver&&crossing&&along>4.5&&v.index<other.index)return;
  // A stopped driver needs clear space in which to reverse away.
  let available=max(0,along-(driver?6.34:5.31)),lead=max(0,front);
  let pace=min(sqrt(lead*lead+10.54*available),available*.81);
  v.target=min(v.target,pace);
}
function giveWay(){
  // Reserve one continuous passage through each complex junction. Once
  // committed, finish turning before admitting a conflicting approach.
  for(let i=0;i<crossings.length;i++){
    let first=crossings[i],best=Infinity;
    for(let v of traffic){
      let gap=v.path.joins[i]-v.d;v.toTurn=gap;
      if(gap< -8||gap>38)continue;
      let eta=v===first?-99:gap/max(6,v.v);
      if(eta<best){best=eta;crossings[i]=v;}
    }
    if(best===Infinity){crossings[i]=null;continue;}
    let lead=crossings[i],branch=i<2?2:6;
    for(let v of traffic){
      if(v===lead||v.toTurn<0||v.toTurn>38)continue;
      if(lead.path.useBranch!==branch&&v.path.useBranch!==branch)continue;
      let room=max(0,v.toTurn-9.1);
      v.target=min(v.target,sqrt(8.7*room),room*1.25);
    }
  }
}
function driveTraffic(dt,p){
  trafficClock-=dt;
  if(trafficClock<=0){
    trafficClock=.091;
    for(let v of traffic){
      v.target=99;
      anticipate(v,p,true);
      for(let other of traffic)anticipate(v,other);
    }
    giveWay();
  }
  let best=76*76;nearestMotor=null;
  for(let v of traffic){
    v.hold=max(0,v.hold-dt);
    if(v.body){
      driveMotorBody(v,dt,p);
      let d=(p.x-v.x)**2+(p.z-v.z)**2+(p.y-v.y)**2;
      if(d<best){best=d;nearestMotor=v;}
      continue;
    }
    let target=v.hold?0:min(v.limit,v.target);
    let accel=clamp((target-v.v)*3.8,v.hold?-8.2:-7.8,v.v<0?7.3:2.36);
    v.brake=v.hold||accel<-.78||v.v<.65?1:max(0,v.brake-dt*3.1);
    v.v+=dt*accel;v.d+=dt*v.v;v.spin+=v.v*dt/.316;
    // A short damped excursion preserves impact momentum and lets the driver
    // straighten up, brake and resume when the player has moved away.
    let recovery=v.hold?.13:1;
    v.spinRate+=dt*(-v.yaw*12*recovery-v.spinRate*4.54);
    v.lateral+=dt*(-v.offset*5.1*recovery-v.lateral*3.07);
    v.yaw=clamp(v.yaw+dt*v.spinRate,-1.12,1.12);
    v.offset=clamp(v.offset+dt*v.lateral,-2.02,2.04);
    v.path.sample(v);
    let d=(p.x-v.x)**2+(p.z-v.z)**2+(p.y-v.y)**2;
    if(d<best){best=d;nearestMotor=v;}
  }
  for(let v of traffic){
    if(!v.body)continue;
    for(let o of traffic){
      if(v===o||o.body&&o.index<v.index||(v.x-o.x)**2+(v.z-o.z)**2>25)continue;
      bumpMotor(v.body,o);readMotor(v);
    }
  }
}
// On impact, promote a lane follower into a full four-corner vehicle. It
// stays physical through the slide and steers itself back onto its original
// path. Intact, distant traffic keeps its inexpensive distance integrator.
function detachMotor(v){
  if(v.body)return v.body;
  const q=nearest(v.x,v.z);
  let c=vehicle(q.id<0?0:q.s,0,max(0,q.id));
  Object.assign(c,{x:v.x,y:v.y,z:v.z,h:v.h,pitch:v.pitch,roll:v.bank,bank:v.bank,
    w:v.spinRate,spin:v.spin,q,rpm:v.rpm,vx:v.vx,vz:v.vz,speed:hypot(v.vx,v.vz),
    spec:2,swatch:localCoat(v.index),carMass:v.index%2?1.55:1.17,guard:true});
  c.dents.set([v.lf,v.rf,v.ls,v.rs,v.lr,v.rr]);
  v.body=c;v.stall=0;v.reversing=0;
  return c;
}
function readMotor(v){
  let c=v.body;
  const a=v.path.lane,N=a.length;
  // Local orthogonal projection onto a polyline. Unlike nearest road,
  // the reference lane knows the turn the driver was trying to make.
  let best=Infinity,j=v.cell,t=0;
  for(let i=-5;i<=5;i++){
    let n=wrap(v.cell+i,N),p=a[n],b=a[(n+1)%N];
    let x=b.x-p.x,z=b.z-p.z;
    let u=clamp(((c.x-p.x)*x+(c.z-p.z)*z)/max(.00001,x*x+z*z));
    let delta=(c.x-p.x-u*x)**2+(c.z-p.z-u*z)**2;
    if(delta<best){best=delta;j=n;t=u;}
  }
  const p=a[j],b=a[(j+1)%N],h=p.h+t*angle(b.h-p.h);
  v.cell=j;v.d=p.d+t*p.len;v.limit=mix(p.limit,b.limit,t)*v.style;
  v.fx=sin(h);v.fz=-cos(h);
  v.v=c.vx*v.fx+c.vz*v.fz;v.lateral=-c.vx*v.fz+c.vz*v.fx;
  v.yaw=angle(c.h-h);
  v.offset=-(c.x-mix(p.x,b.x,t))*v.fz+(c.z-mix(p.z,b.z,t))*v.fx;
  v.spinRate=c.w+c.twist;
  motorPose(v,c);
}
function motorPose(v,c){
  v.x=c.x;v.z=c.z;v.y=c.y;v.h=c.h;v.pitch=c.pitch;
  v.bank=c.roll+c.barrel;v.lift=c.tilt+.615*(1-cos(v.bank));v.side=.615*sin(v.bank);
  v.spin=c.spin;v.brake=c.brake?1:0;v.vx=c.vx;v.vz=c.vz;v.rpm=c.rpm;v.gas=c.gas;
  v.w0=c.wheelsY[0];v.w1=c.wheelsY[1];v.w2=c.wheelsY[2];v.w3=c.wheelsY[3];
  const d=c.coach?.load||c.dents;
  v.lf=d[0];v.rf=d[1];v.ls=d[2];v.rs=d[3];v.lr=d[4];v.rr=d[5];
}
function driveMotorBody(v,dt,p){
  const c=v.body,lane=v.path.lane;
  let lead=clamp(round(3.18+c.speed*.24),3,9);
  let at=lane[(v.cell+lead)%lane.length];
  const err=angle(atan2(at.x-c.x,c.z-at.z)-c.h);
  let target=min(v.limit,v.target,clamp(16-abs(err)*10,4.3,15));
  v.stall=target>2.6&&v.hold===0&&c.speed<1.4?v.stall+dt:0;
  if(v.stall>.95){v.stall=0;v.reversing=1.27;}
  if(v.reversing>0)v.reversing-=dt;
  let throttle=clamp((target-c.speed)*.37,0,.58);
  let brake=clamp((c.speed-target-.25)*.49);
  let steer=clamp(err*2.4+.1*c.w,-1,1);
  if(v.hold>0){
    throttle=0;brake=c.speed>.67?.47:0;steer=0;
  }else if(v.reversing>0){throttle=0;brake=.54;steer=-steer;}
  if(target<.24&&c.speed<.38&&!v.reversing)brake=0;
  stepCar(c,dt,{gas:throttle,brake,steer,hand:v.hold>0&&c.speed<.71,handling:0},null,surfaceWater);
  readMotor(v);
  if(v.hold===0&&!c.roof&&!c.turnOver&&!c.air&&abs(v.offset)<.12&&abs(v.yaw)<.029&&abs(v.lateral)<.46&&v.v>0){
    v.body=null;v.lift=v.side=v.w0=v.w1=v.w2=v.w3=0;
  }
}
// Pressed bumper contacts, using the minimum separating axis and the
// tangent interval of each supporting face. A flat bumper makes a centred
// hit. A corner or a scrape produces a torque about the common contact.
function contactPatch(a,b){
  const rx=a.x-b.x,rz=a.z-b.z;
  if(rx*rx+rz*rz>25||abs(a.y-b.y)>2.41)return null;
  const top=a.y>b.y?a:b,bottom=top===a?b:a;
  const over=top.roofRide>0&&(top.air>0||top.supported>0||top.y-bottom.y>.162)||top.y-bottom.y>.586&&top.air>.018;
  if(!over&&(a.y>b.y+1.31||b.y>a.y+1.23))return null;
  const patch=hullPatch(vehicleShape(footprintA,a),vehicleShape(footprintB,b),rx,rz);
  if(patch&&over){
    const roof=verticalPatch(top,bottom,patch.depth);
    if(roof!==false)return roof;
  }
  return patch;
}
function bodyMass(c){return c.carMass||(c.spec===1?1.414:c.spec===2?1.729:1.526);}
function collisionEnergy(c){
  return bodyMass(c)*.5*(c.vx*c.vx+c.vz*c.vz+(c.guard?1.89:2.07)*(c.w+c.twist)**2);
}
function meetVehicles(a,b,patch){
  if(patch.vertical)return meetRoof(a.y>b.y?a:b,a.y>b.y?b:a,patch);
  const {nx,nz,dx,dz,ex,ez,depth}=patch;
  const ma=1/bodyMass(a),mb=1/bodyMass(b);
  const ia=ma/(a.guard?1.89:2.07),ib=mb/(b.guard?1.89:2.07);
  const an=dx*nz-dz*nx,bn=ex*nz-ez*nx;
  const at=dx*nx+dz*nz,bt=ex*nx+ez*nz;
  let sep=clamp((depth-.00045)*.83,0,depth>.42?.083:.193)/(ma+mb);
  a.x+=nx*sep*ma;a.z+=nz*sep*ma;
  b.x-=nx*sep*mb;b.z-=nz*sep*mb;
  let wa=a.w+a.twist,wb=b.w+b.twist;
  let vx=a.vx-b.vx,vz=a.vz-b.vz;
  let closing=-(vx*nx+vz*nz+wa*an-wb*bn);
  if(closing<=0)return 0;
  let restitution=.206*smooth(closing/4)/(1+.029*closing);
  const j=closing*(1+restitution)/(ma+mb+ia*an*an+ib*bn*bn);
  wa+=an*j*ia;wb-=bn*j*ib;
  const slip=-vx*nz+vz*nx+wa*at-wb*bt;
  deposit(a,dx,dz,nx,nz,closing,slip,'vehicle',b.swatch);
  deposit(b,ex,ez,-nx,-nz,closing,slip,'vehicle',a.swatch);
  const f=clamp(-slip/(ma+mb+ia*at*at+ib*bt*bt),-.34*j,.34*j);
  const ix=nx*j-nz*f,iz=nz*j+nx*f;
  a.vx+=ix*ma;a.vz+=iz*ma;b.vx-=ix*mb;b.vz-=iz*mb;
  setYaw(a,wa+at*f*ia);setYaw(b,wb-bt*f*ib);
  const vNormal=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
  const residual=vNormal+(a.w+a.twist)*an-(b.w+b.twist)*bn;
  if(residual<0){
    const project=-residual/(ma+mb+ia*an*an+ib*bn*bn);
    setYaw(a,a.w+a.twist+an*project*ia);
    setYaw(b,b.w+b.twist-bn*project*ib);
    const corr=-(vNormal+(a.w+a.twist)*an-(b.w+b.twist)*bn)/(ma+mb);
    a.vx+=nx*corr*ma;a.vz+=nz*corr*ma;b.vx-=nx*corr*mb;b.vz-=nz*corr*mb;
  }
  let strength=min(50,closing*.486+j*.421);
  for(let c of [a,b]){
    let sign=c===a?1:-1;
    let across=abs(vx*cos(c.h)+vz*sin(c.h));
    crashEvent(c,strength*(c===a?ma:mb)*1.405,'vehicle',c===a?dx:ex,c===a?dz:ez,nx*sign,nz*sign,across*.8);
    if(abs(slip)>3.5&&closing<10){
      c.grind=max(c.grind,clamp(abs(slip)/21));
      c.rub={x:a.x+dx,z:a.z+dz,y:c.y+.42,nx:nx*sign,nz:nz*sign,kind:'steel'};
    }
  }
  return closing;
}
function bumpMotor(c,v){
  if((c.x-v.x)**2+(c.z-v.z)**2>25)return;
  const patch=contactPatch(c,v);
  if(!patch)return;
  let body=detachMotor(v);
  let closing=meetVehicles(c,body,patch);
  if(closing>.55){v.hold=max(v.hold,clamp(closing*.087,.59,3.6));v.reversing=0;}
  readMotor(v);
}
function contactTraffic(c){
  for(let v of traffic)bumpMotor(c,v);
}

// The sprint rival uses the same sprung body, two-axle solver and contact
// impulses as the player. Pick a line around a slow car and leave space
// during a pass. This driver has no teleport or direct control of velocity.
function rivalInput(e,c,p,dt){
  const q=nearest(c.x,c.z,0),cap=paceCaps[e.pace];
  const rx=p.x-c.x,rz=p.z-c.z;
  const ahead=rx*sin(q.h)-rz*cos(q.h),side=rx*cos(q.h)+rz*sin(q.h);
  const closing=c.speed-p.vx*sin(q.h)+p.vz*cos(q.h);
  const line=q.t+side;
  let wish=-1.79;
  if(ahead>-5&&ahead<clamp(7+closing*1.3,10,31)&&abs(p.y-c.y)<4&&abs(line)<4.8){
    if(line<-.32)wish=1.62;
    else if(line<.6&&q.t>.26)wish=2.23;
    else wish=min(-1.83,line-2.23);
  }
  if(abs(q.t)>3.71)wish=clamp(wish,-1.3,1.3);
  e.rivalLane=damp(e.rivalLane??-1.79,clamp(wish,-2.39,2.39),3.06,dt);
  const input=pilot(c,cap,e.rivalLane);
  if(ahead>1.2&&ahead<5.2+max(0,closing)*.96&&abs(side)<2.07&&abs(p.y-c.y)<2&&closing>.96){
    input.gas=0;
    input.brake=max(input.brake,clamp(.23+(closing*.91+5.2-ahead)*.14,0,.81));
  }
  const yaw=angle(q.h-c.h);
  let lost=abs(yaw)>.47||q.d>4.2;
  if(lost){
    let lead=clamp(8+c.speed*.4,8,16),goal=main.point(q.s+lead,clamp(e.rivalLane,-1.23,1.23));
    let err=angle(atan2(goal.x-c.x,c.z-goal.z)-c.h);
    let limit=clamp(14-abs(err)*6,5,12);
    input.steer=clamp(err*2.8,-1,1);
    input.gas=clamp((limit-c.speed)*.37,0,.81);
    input.brake=clamp((c.speed-limit)*.36);
    input.handling=0;
  }
  e.rivalStall=c.speed<1.3&&e.time>1&&input.gas>.2?(e.rivalStall||0)+dt:0;
  if((!e.rivalReverse||e.rivalReverse<=0)&&e.rivalStall>.77){
    e.rivalStall=0;e.rivalReverse=1.17;
  }
  if(e.rivalReverse>0){
    e.rivalReverse-=dt;
    input.gas=0;input.brake=.63;
    input.steer=-input.steer;
  }
  return input;
}
function sprintStep(e,c,p,dt){
  if(e.rivalTime&&c.speed<.1)return;
  stepCar(c,dt,rivalInput(e,c,p,dt));
  const patch=contactPatch(p,c);
  if(patch){
    let closing=meetVehicles(p,c,patch);
    if(closing>1.34){
      e.bumps=(e.bumps||0)+1;
      e.biggest=max(e.biggest||0,closing);
      e.lastBump=e.time;
    }
  }
  let current=nearest(c.x,c.z,0);
  // A reverse spin across station zero cannot be counted as a finish.
  let delta=wrap(current.s-(e.prevStation??e.start)+L*.5,L)-L*.5;
  if(abs(delta)<3)e.rivalS+=delta;
  e.prevStation=current.s;
  if(!e.rivalTime&&e.rivalS>=e.total&&current.d<6.2)e.rivalTime=e.time;
  e.retired=!!(c.wet||c.roof);
  if(hypot(c.x-p.x,c.z-p.z)<76)nearestMotor=c;else nearestMotor=null;
}

// An overflight can touch the roof before either bumper. Intersect the two
// footprints with a few alternating projections, downhill from the flying
// car's centre. Return false for a genuinely lateral hit, null for clearance.
function verticalPatch(top,low,horizontal){
  const ux=sin(top.h),uz=-cos(top.h),lx=sin(low.h),lz=-cos(low.h);
  // A single resultant at the nearest support is stable under resting
  // contact. Switching between isolated high corners rocked a resting car.
  let x=top.x,z=top.z,F,S,f,s;
  for(let j=0;j<3;j++){
    const a=x-low.x,b=z-low.z;
    f=clamp(lx*a+lz*b,-2.09,2.09);s=clamp(lx*b-lz*a,-.86,.86);
    const dx=low.x+lx*f-lz*s-top.x,dz=low.z+lz*f+lx*s-top.z;
    F=clamp(ux*dx+uz*dz,-1.98,1.98);S=clamp(ux*dz-uz*dx,-.89,.89);
    x=top.x+ux*F-uz*S;z=top.z+uz*F+ux*S;
  }
  const crown=.789+.464*(1-smooth((abs(f+.18)-.59)/1.06))-.093*smooth((abs(s)-.47)/.4);
  const lowerPlane=low.y+crown+f*sin(low.pitch||0)+s*sin(low.roll||low.bank||0);
  const depth=lowerPlane-top.y-F*sin(top.pitch)-S*sin(top.roll)*cos(top.pitch);
  if(depth<=0)return null;
  if(depth>max(.36,horizontal+.16)&&!top.roofRide)return false;
  return {vertical:true,x,z,F,S,f,s,depth};
}
function meetRoof(u,b,m){
  const {F,S,f,s,x,z}=m;
  const ma=1/bodyMass(u),mb=1/bodyMass(b);
  // A planted lower chassis passes most of the vertical impulse through
  // its tires. The rest compresses its springs. Rotation remains dynamic.
  const bracing=b.air?1:.18;
  const upperSpeed=u.vy+F*u.pitchRate+S*u.rollRate;
  const lowerSpeed=b.vy+f*b.pitchRate+s*b.rollRate;
  const closing=lowerSpeed-upperSpeed;
  const up=ma*(1+F*F/1.91+S*S/.676),down=mb*bracing*(1+f*f/1.91+s*s/.676);
  u.y+=min(.129,max(0,m.depth-.0011)*.84);
  u.supported=.028;u.roofRide=.53;
  if(abs(F)<.11&&abs(S)<.11&&abs(closing)<.29&&u.air){
    u.pitchRate=.933*u.pitchRate-.032*clamp(u.pitch-b.pitch,-.46,.46);
    u.rollRate=.926*u.rollRate-.04*clamp(u.roll-b.roll,-.39,.39);
  }
  if(closing<=0)return 0;
  const impulse=closing*(1+.147*smooth(closing/4.4))/(up+down);
  const J=impulse*ma,K=impulse*mb*bracing;
  u.vy+=J;u.pitchRate+=J*F/1.91;u.rollRate+=J*S/.676;
  b.vy-=K;b.pitchRate-=K*f/1.91;b.rollRate-=K*s/.676;
  // The tangential pair resists slipping but preserves horizontal momentum.
  const dx=x-u.x,dz=z-u.z,ex=x-b.x,ez=z-b.z;
  const ua=u.w+u.twist,ub=b.w+b.twist;
  const vx=u.vx-b.vx-ua*dz+ub*ez,vz=u.vz-b.vz+ua*dx-ub*ex;
  const mag=hypot(vx,vz);
  const nx=-vx/max(.00001,mag),nz=-vz/max(.00001,mag);
  const A=dx*nz-dz*nx,B=ex*nz-ez*nx;
  const ia=ma/(u.guard?1.89:2.07),ib=mb/(b.guard?1.89:2.07);
  const friction=min(impulse*(closing>1.7?.34:.153),mag/(ma+mb+A*A*ia+B*B*ib));
  u.vx+=friction*nx*ma;u.vz+=friction*nz*ma;setYaw(u,ua+friction*A*ia);
  b.vx-=friction*nx*mb;b.vz-=friction*nz*mb;setYaw(b,ub-friction*B*ib);
  if(closing>2.24){
    const severity=clamp(.74*closing+.48*impulse,0,42);
    const lastUpper=u.strike,lastLower=b.strike;
    crashEvent(u,severity,'vehicle',dx,dz,nx,nz,0,true);
    crashEvent(b,severity,'vehicle',ex,ez,-nx,-nz,0,true);
    if(u.strike!==lastUpper)u.strike.y=u.y+.08;
    if(b.strike!==lastLower)b.strike.y=b.y+1.07;
  }
  return closing;
}
