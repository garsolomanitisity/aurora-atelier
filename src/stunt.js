'use strict';
// Volare's film unit. All cars use the live four-corner physics and
// collision models. They have a throttle and brakes, no path constraint.
let unit=null;
function unitStart(n){
  unit=null;
  if(n!==5&&n!==6)return;
  const cars=[],views=[],cross=n===5;
  for(let i=0;i<3;i++){
    const pos=cross?runway(-50.12-i*1.79,9+i*5.26):runway(0,57-i*7.53);
    const car=Object.assign(vehicle(field.start,0,13),pos,{
      h:field.h+(cross?PI/2:PI),pitch:0,q:nearest(pos.x,pos.z),
      spec:1,guard:false,swatch:localCoat(28+i),carMass:i===1?1.53:1.24,
      marked:false,bumped:false,parking:false,initialV:alongRun(pos.x,pos.z)
    });
    let view={};motorPose(view,car);
    cars.push(car);views.push(view);
  }
  unit={cars,views,cross,elapsed:0,total:0,touches:0,direct:0,closest:99,
    peak:0,complete:false,grade:0,result:0,attempted:false,quiet:0};
}
function activeUnit(c){return unit&&!event&&c.launchId>=5;}
function closeToUnit(c){
  return activeUnit(c)&&abs(alongRun(c.x,c.z))<189&&abs(crossRun(c.x,c.z))<110;
}
function stepUnit(p,dt,film=0){
  const t=unit;
  if(!closeToUnit(p))return;
  if(!t.attempted&&p.speed>.62)t.attempted=true;
  if(!t.attempted)return;
  t.elapsed+=dt;
  const u=crossRun(p.x,p.z),v=alongRun(p.x,p.z);
  const around=t.cars;
  for(let i=0;i<3;i++){
    const c=around[i],x=crossRun(c.x,c.z);
    if(t.cross&&!c.bumped&&!c.parking){
      // Offset the grid by one car-width for each successive crossing.
      // Match driver classes at the start. Imperfect runs miss the window.
      const limit=(p.spec===1?9.88:p.spec===2?8.88:9.44);
      const speed=min(limit,sqrt(max(0,12*(31-x))));
      stepCar(c,dt,{gas:clamp(.037+(speed-c.speed)*.61),brake:clamp((c.speed-speed)*.27),handling:0},null,film);
      if(x>30.9)c.parking=true;
    }else if(c.bumped||c.parking){
      const braking=c.parking&&!c.bumped||c.bumped&&t.elapsed>t.last+.82;
      if(c.speed>.005||c.turnOver||c.air||abs(c.vy)>.006||abs(c.pitchRate)+abs(c.rollRate)>.02||abs(c.twist)+abs(c.w)>.01){
        stepCar(c,dt,{gas:0,brake:braking&&c.speed>1.3&&c.vx*sin(c.h)-c.vz*cos(c.h)>1?.58:0,
          hand:braking&&c.speed<=1.3,handling:0},null,film);
      }
    }
    if(t.cross&&!c.marked&&!t.complete&&p.air>.12&&p.vy<5.8&&p.launchId===5&&v>=c.initialV-.19&&v<c.initialV+.19){
      const gap=p.y-c.y-1.42-abs(sin(p.pitch))*1.84;
      if(abs(u-x)<2.08&&gap>.08){
        c.marked=true;t.closest=min(t.closest,gap);t.total++;
      }
    }
    if(!t.cross){
      let dist=c.initialV-alongRun(c.x,c.z);
      if(i===2)t.peak=max(t.peak,dist);
    }
  }
  // Multiple passes transmit a shove through a row of cars without ever
  // repositioning a vehicle between input samples.
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<3;i++){
      const b=around[i];
      for(let j=-1;j<i;j++){
        const a=j<0?p:around[j];
        const patch=contactPatch(a,b);
        if(!patch)continue;
        const closure=meetVehicles(a,b,patch);
        if(closure>.19){
          // A separate cue for impacts further down the line. The first
          // car's shock cooldown must not hide a strike at its other end.
          if(j>=0&&closure>2.92&&!patch.vertical&&t.elapsed-(a.lastCue??-1)>.148){
            a.lastCue=t.elapsed;
            const {dx,dz,nx,nz}=patch;
            p.cascade={x:a.x+dx,y:a.y+.43,z:a.z+dz,nx,nz,kind:'vehicle',by:j,
              force:min(27,closure*.813),front:dx*sin(a.h)-dz*cos(a.h),side:dx*cos(a.h)+dz*sin(a.h)};
          }
          b.bumped=true;b.parking=false;
          if(j>=0){a.bumped=true;a.parking=false;}
          if(closure>1.31){
            t.last=t.elapsed;t.direct+=+(j<0);
            t.touches=around.reduce((s,m)=>s+Number(m.bumped),0);
          }
        }
      }
    }
  }
  let nearby=nearestMotor,near=nearby?min(64**2,(nearby.x-p.x)**2+(nearby.z-p.z)**2):64**2;
  for(let i=0;i<3;i++){
    const m=t.views[i],c=around[i];
    if(c.revision)stepHardware(c,dt,false);
    motorPose(m,c);
    let delta=(p.x-c.x)**2+(p.z-c.z)**2;
    if(delta<near){nearby=m;near=delta;}
  }
  nearestMotor=nearby;
  if(t.complete)return;
  if(t.cross){
    if(v>22&&!p.air||t.direct||t.elapsed>11.5){
      t.complete=true;t.grade=t.direct?0:t.total;
    }
  }else if(t.direct){
    t.quiet=around.every(c=>c.speed<.2)?t.quiet+dt:0;
    if(t.quiet>.39||t.elapsed>11.25){
      t.complete=true;t.grade=t.touches;
    }
  }else if(t.elapsed>14||v<31)t.complete=true;
  if(t.complete){
    t.result=t.elapsed;
    let key=t.cross?'flyby':'domino';
    const best=+readSave(key,0)||0,score=t.grade===3?(t.cross?t.closest:t.peak):0;
    t.record=score>best;
    if(t.record)save(key,score);
  }
}
function unitInfo(){
  let t=unit;
  if(!t||t.elapsed>t.result+4&&t.complete)return false;
  let title=t.cross?'FLYOVER':'DOMINO';
  let headline=t.cross?'CLEAR THE FORMATION':'MOVE ALL THREE CARS';
  let sub=t.cross?'HOLD W    ·    JUMP STRAIGHT':'HOLD W    ·    KEEP IT STRAIGHT';
  if(t.complete){
    headline=t.grade===3?(t.record?'NEW BEST':'COMPLETE'):t.direct&&t.cross?'CONTACT':'MISSED';
    sub=t.cross?t.grade===3?'3 OF 3    ·    '+t.closest.toFixed(1)+' m CLEARANCE':t.total+' OF 3    ·    R TO RETRY':
        t.touches+' OF 3    ·    LAST CAR   '+t.peak.toFixed(1)+' m';
  }else if(t.cross&&t.elapsed>.13){
    headline=t.total+' OF 3';
    sub=player.air?'AIRBORNE    ·    '+player.flight.toFixed(1)+' m':'HOLD THROTTLE TO CLEAR';
  }else if(!t.cross&&t.touches){
    headline=t.touches+' OF 3';sub='LAST CAR   /   '+t.peak.toFixed(1)+' m';
  }
  sportBanner(title+'    /    '+headline,sub,t.grade===3?aqua:amber,t.complete?1:(t.cross?t.total:t.touches)/3);
  if(t.complete)label('R    AGAIN      /      ENTER    HIGHLIGHT      /      5    FREE JUMP',W*.5,H-40,12,cream,850,'center',false,1.26);
  return true;
}
