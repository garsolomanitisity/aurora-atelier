'use strict';
// A local time series, not video. Only the renderer and synth see past
// samples. Never substitute a replay pose for the live simulation state.
const historySize=402, historyRing=new Array(historySize), historySpan=12;
let historyWrite=0,historyCount=0,replay=null;
const poseKeys='x y z h vx vz pitch roll bank w spring unload spin spinRear spinDiff vy ax ay barrel tilt steer wheelAngle speed slip gear shift limiter burnout gas pedal rpm brake kick kickX kickZ grind air clearance flight airBrake rotorFront rotorRear'.split(' ');
const motorKeys='x z y h pitch bank spin brake vx vz rpm gas lf rf ls rs lr rr lift side w0 w1 w2 w3'.split(' ');
function clearHistory(){
  lastJump=null;clearSkills();
  historyCount=historyWrite=0;
}
function pastSample(back=0){
  return back>=historyCount?null:historyRing[wrap(historyWrite-1-back,historySize)];
}
function keepMoment(force=false){
  if(event||replay)return;
  let last=pastSample();
  if(last&&simTime===last.t&&!force)return;
  if(!force&&last&&last.strike===player.strike&&simTime-last.t<1/30-.0001)return;
  let existing=force&&last&&last.t===simTime;
  let f=existing?last:historyRing[historyWrite]??(historyRing[historyWrite]={
    motor:new Float32Array(31*motorKeys.length),dents:new Float32Array(6),wheels:new Float32Array(4),
    mist:new Float32Array(smoke.length*10)
  });
  snapshotItems(f,last);
  f.t=simTime;
  for(let name of poseKeys)f[name]=+player[name]||0;
  rememberHardware(player,f);
  f.dents.set(player.dents);f.abrasion=player.abrasion;f.wheels.set(player.wheelsY);
  f.strike=player.strike;f.cascade=player.cascade;f.clink=player.clink;f.rub=player.rub;f.wet=player.wet;f.spec=player.spec;
  f.look=look;
  let m=0;
  for(let v of traffic)for(let k of motorKeys)f.motor[m++]=v[k]||0;
  f.motorCount=traffic.length;
  if(activeUnit(player)){
    m=28*motorKeys.length;
    for(let v of unit.views)for(let k of motorKeys)f.motor[m++]=v[k]||0;
  }
  f.tracks=last&&last.stroke===stroke?last.tracks:ink.slice();
  f.stroke=stroke;
  f.count=shardMesh.visible?shardMesh.geometry.instanceCount:0;
  if(f.count){
    f.shards??=new Float32Array(shardData.length*2);
    f.shards.set(shardData);f.shards.set(shardColor,shardData.length);
  }
  let i=0;
  for(let s of smoke){
    f.mist[i++]=+s.visible;
    if(!s.visible){i+=9;continue;}
    let a=s.material;
    s.position.toArray(f.mist,i);i+=3;
    f.mist[i++]=s.scale.x;f.mist[i++]=a.rotation;f.mist[i++]=a.opacity;
    a.color.toArray(f.mist,i);i+=3;
  }
  if(!existing){
    historyCount=min(historySize,historyCount+1);
    historyWrite=(historyWrite+1)%historySize;
  }
  while(historyCount>1&&simTime-pastSample(historyCount-1).t>historySpan+.0001)historyCount--;
}
function restoreFX(f){
  if(!f)return;
  ink.set(f.tracks);skid.geometry.attributes.position.needsUpdate=true;
  shardMesh.visible=!!f.count;
  if(f.count){
    shardData.set(f.shards.subarray(0,shardData.length));
    shardColor.set(f.shards.subarray(shardData.length));
    showFragments(f.count);
  }
  let i=0;
  for(let s of smoke){
    s.visible=!!f.mist[i++];
    if(!s.visible){i+=9;continue;}
    s.position.fromArray(f.mist,i);i+=3;
    s.scale.setScalar(f.mist[i++]);s.material.rotation=f.mist[i++];s.material.opacity=f.mist[i++];
    s.material.color.fromArray(f.mist,i);i+=3;
  }
}
const replayViews=['Orbit','Chase','Driver','Bonnet','High'];
const replayRates=[.25,.5,1];
function openReplay(shot=null){
  if(event||showMap||replay){say('Replay opens in free drive');return;}
  keepMoment(true);
  let first=pastSample(historyCount-1),last=pastSample();
  replay={
    first:first.t,last:last.t,t:last.t,playing:false,rate:2,view:0,
    yaw:cam===3?orbit:.72,elevation:.144,range:5.76,focal:43,hidden:false,
    fromPause:paused,fromDrive:driving,prev:0,pose:vehicle(0),
    motor:traffic.map(()=>({})),stunt:activeUnit(player)?unit.views.map(()=>({})):[],active:true
  };
  keys.clear();quiet();paused=true;
  if(shot){
    Object.assign(replay,{cut:shot,first:shot.first,last:shot.last,t:shot.first,view:5,playing:true,prime:true,prev:performance.now()});
    initSound();schedule();
  }
  presentReplay();
}
function endReplay(){
  let r=replay;
  if(!r)return;
  quiet();restoreFX(pastSample());
  replay=null;keys.clear();shadowAt.x=1e6;probePos.x=1e6;
  if(sound){
    sound.gear=player.gear;sound.gas=player.gas;sound.space.latest=player.strike;sound.space.chain=player.cascade;sound.space.clink=player.clink;
  }
  paused=r.fromPause;driving=false;
  if(!r.fromPause&&r.fromDrive)start();
  if(r.fromPause)driving=r.fromDrive;
  draw(0);
}
function stopReplay(){
  if(!replay)return;
  replay.playing=false;replay.active=false;
  quiet();keys.clear();
}
function samplesAt(r){
  let a=pastSample(0),b=a;
  for(let i=1;i<historyCount&&a.t>r.t;i++){b=a;a=pastSample(i);}
  let f=clamp((r.t-a.t)/max(.00001,b.t-a.t)),state=f<.5?a:b,c=r.pose;
  for(let name of poseKeys)c[name]=name==='h'?angle(a.h+angle(b.h-a.h)*f):mix(a[name],b[name],f);
  for(let i=0;i<4;i++)c.wheelsY[i]=mix(a.wheels[i],b.wheels[i],f);
  c.gear=state.gear;c.brake=state.brake;c.spec=state.spec;
  c.wet=state.wet;c.rub=state.rub;c.strike=state.strike;c.cascade=state.cascade;c.clink=state.clink;
  replayHardware(c,a,b,f);
  c.dents.set(state.dents);c.abrasion=state.abrasion;c.q=nearest(c.x,c.z);
  c.hit=state.strike&&state.strike!==r.lastStrike?state.strike.force:0;
  let best=76*76; {
    let j=0;r.near=null;
    function sampleMotor(v){
      for(let k of motorKeys){
        let A=a.motor[j],B=b.motor[j++];
        v[k]=k==='h'?angle(A+angle(B-A)*f):mix(A,B,f);
      }
      let d=(c.x-v.x)**2+(c.z-v.z)**2+(c.y-v.y)**2;
      if(d<best){r.near=v;best=d;}
    }
    for(let v of r.motor)sampleMotor(v);
    j=28*motorKeys.length;
    for(let v of r.stunt)sampleMotor(v);
  }
  r.look=angle(a.look+angle(b.look-a.look)*f);r.lastStrike=state.strike;
  r.items=state.items;
  restoreFX(state);
}
function presentReplay(audio=false,clock=null){
  let r=replay;
  if(!r)return;
  samplesAt(r);
  let c=r.pose,liveTime=simTime,savedCam=cam,savedOrbit=orbit,savedLook=look,listener=nearestMotor;
  try{
    simTime=r.t;look=r.look;
    cam=[3,0,4,2,1,3][r.view];orbit=r.yaw;
    updateView(c,0);
    if(r.view===5){
      highlightShot(r,c);
      orbit=angle(atan2(c.x-camera.position.x,camera.position.z-c.z)-c.h);
    }
    else if(!r.view){
      let h=c.h+r.yaw,length=cos(r.elevation)*r.range;
      let y=c.y+.716+.77*c.spring;
      camera.position.set(c.x-sin(h)*length,y+r.range*sin(r.elevation)-c.pitch*length*cos(r.yaw),c.z+cos(h)*length);
      constrainCamera(c,camera.position);
      camera.lookAt(c.x,y,c.z);
      camera.fov=r.focal;camera.updateProjectionMatrix();
    }
    drawWorld(c);paintHUD();
    if(audio){
      nearestMotor=r.near;
      if(r.prime&&sound){
        sound.gear=c.gear;sound.gas=c.gas;sound.space.latest=c.strike;sound.space.chain=c.cascade;sound.space.clink=c.clink;
        r.prime=false;c.hit=0;
      }
      c.replayRate=sqrt(cutSpeed(r));
      updateSound(c,clock);
    }
  }finally{
    simTime=liveTime;cam=savedCam;orbit=savedOrbit;look=savedLook;nearestMotor=listener;
  }
}
function replayFrame(ms){
  let r=replay;if(!r)return;
  if(!r.playing){
    if(r.dirty){
      if(ms-(r.painted||0)<1000/presets[quality].cap-1){schedule();return;}
      r.dirty=false;r.painted=ms;presentReplay();
    }
    return;
  }
  let dt=(ms-r.prev)*.001;
  if(dt<1/presets[quality].cap-.001){schedule();return;}
  r.t=min(r.last,r.t+min(dt,.10)*cutSpeed(r));r.prev=ms;
  if(r.t>=r.last){stopReplay();presentReplay();return;}
  presentReplay(true);schedule();
}
function seekReplay(t){
  stopReplay();replay.t=clamp(t,replay.first,replay.last);
  presentReplay();
}
function replayAction(code){
  let r=replay;
  switch(code){
    case 'Escape':case 'KeyI':endReplay();return;
    case 'Enter':case 'Space':
      if(r.playing||r.last-r.first<.015){stopReplay();break;}
      if(r.last-r.t<.018)r.t=r.first;
      initSound();r.playing=true;r.prime=true;r.prev=performance.now();schedule();break;
    case 'KeyC':r.view=wrap(r.view+1,replayViews.length+(r.cut?1:0));break;
    case 'KeyH':r.hidden=!r.hidden;break;
    case 'KeyP':captureStill(presentReplay);r.saved=true;break;
    case 'KeyM':toggleMute();if(!muted&&r.playing)initSound();break;
    case 'ArrowRight':case 'ArrowLeft':{
      let step=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?.25:1/30;
      seekReplay(r.t+(code==='ArrowRight'?step:-step));return;
    }
    case 'ArrowUp':case 'ArrowDown':
      r.manualRate=true;r.rate=wrap(r.rate+(code==='ArrowUp'?1:-1),replayRates.length);break;
    case 'Home':seekReplay(r.first);return;
    case 'End':seekReplay(r.last);return;
    case 'KeyA':case 'KeyD':r.view=0;r.yaw+=code==='KeyA'?-.15:.15;break;
    case 'KeyW':case 'KeyS':r.view=0;r.range=clamp(r.range+(code==='KeyW'?-.28:.28),3.14,12);break;
    default:return;
  }
  presentReplay();
}
function scrubReplay(e,down=false){
  let r=replay;
  let x=W*e.clientX/innerWidth,y=H*e.clientY/innerHeight;
  if(down){
    r.scrub=!r.hidden&&y>H-110&&y<H-46&&x>62&&x<W-62;
    if(!r.hidden&&x>W-201&&y<79){endReplay();return;}
    if(!r.hidden&&x<106&&y>H-112&&y<H-48){replayAction('Space');return;}
  }
  if(r.scrub){
    if(r.playing)stopReplay();
    r.t=mix(r.first,r.last,clamp((x-120)/(W-300)));
    r.dirty=true;schedule();return;
  }
  if(down||!e.buttons)return;
  r.view=0;r.yaw+=e.movementX*.008;
  r.elevation=clamp(r.elevation+e.movementY*.005,-.152,1.21);
  r.dirty=true;schedule();
}
function scrollReplay(e){
  let r=replay;
  if(e.shiftKey)r.focal=clamp(r.focal+Math.sign(e.deltaY)*3,22,70);
  else r.range=clamp(r.range+Math.sign(e.deltaY)*.353,3.14,12);
  r.view=0;r.dirty=true;schedule();
}

function drawReplayUI(){
  let r=replay;
  if(!r||r.hidden)return;
  let x=42,y=H-103,bar=W-300,duration=r.last-r.first;
  let u=clamp((r.t-r.first)/max(.001,duration));
  rect(x,35,303,35,'#081622da');
  rect(x,35,5,35,amber);
  label(r.cut?'VOLARE REPLAY':'INSTANT REPLAY',x+22,58,13,cream,800,'left',true,1.7);
  label((r.view===5?r.cut.kind:replayViews[r.view]).toUpperCase(),x+287,58,12,aqua,700,'right',false,1.3);
  rect(W-198,35,155,35,'#081622da');
  label('ESC    RETURN',W-120,58,12,cream,800,'center',false,1.4);
  let g=ui.createLinearGradient(0,y-47,0,H);
  g.addColorStop(0,'#06131f00');g.addColorStop(.52,'#06131fd9');g.addColorStop(1,'#06131ff5');
  rect(0,y-47,W,151,g);
  label((r.saved?'PHOTO SAVED    /    ':'')+area(r.pose.q).toUpperCase(),x+2,y-5,13,cream,700,'left',true,2);
  label(round(r.pose.speed*3.6)+' KM/H',W-x,y-5,16,cream,800,'right',true,1.1);
  if(!r.playing)poly([[56,y+16],[56,y+41],[76,y+28]],cream);
  else{rect(56,y+16,6,25,cream);rect(67,y+16,6,25,cream);}
  rect(120,y+26,bar,4,'#8a949c92');
  rect(120,y+26,bar*u,4,amber);
  let prev=null;
  for(let i=historyCount-1;i>=0;i--){
    let s=pastSample(i);
    if(s.t>=r.first&&s.t<=r.last&&s.strike&&s.strike!==prev&&s.strike.force>4.4&&i<historyCount-1){
      let x=120+bar*clamp((s.t-r.first)/max(.001,duration));
      poly([[x,y+18],[x-4,y+11],[x+4,y+11]],'#ff815f');
    }
    prev=s.strike;
  }
  if(r.cut){
    let m=120+bar*(r.cut.t-r.first)/max(duration,.001);
    rect(m-1,y+19,2,17,aqua);
  }
  disk(120+bar*u,y+28,7,cream,amber,2);
  label((r.t-r.last).toFixed(2)+'s',W-104,y+34,16,cream,700,'right');
  label((round(cutSpeed(r)*100)/100)+'×',W-43,y+34,15,aqua,800,'right');
  label('SPACE  Play   ·   ← →  Step   ·   ↑ ↓  Speed   ·   C  Camera   ·   Drag  Orbit   ·   Scroll  Zoom   ·   H  Hide   ·   P  Photo',W/2,H-25,15,'#dae6ef',600,'center',false,.26);
}
// Query only spatial bins touched by the camera boom. Raise it for an
// embankment or a low rail, retract it for tall walls and boulders.
function constrainCamera(c,position){
  const dx=position.x-c.x,dz=position.z-c.z,y0=c.y+.83;
  const length=hypot(dx,dz);
  if(length<.6)return;
  let steps=Math.ceil(length/.37);
  let lift=position.y-y0,scale=1;
  for(let j=1;j<=steps;j++){
    let t=j/steps,x=c.x+dx*t,z=c.z+dz*t;
    let below=y0+lift*t,top=-1e6;
    let local=obstacles.get(key(x,z));
    if(local)for(let o of local){
      if(o.bottom>below+.22||o.top<below-.26||o.kind==='wood'&&o.r<.45)continue;
      let ex=o.ex||0,ez=o.ez||0,l=o.len||0;
      let a=x-o.x,b=z-o.z,s=clamp(a*ex+b*ez,-l,l);
      if((a-s*ex)**2+(b-s*ez)**2<(o.r+.236)**2)top=max(top,o.top);
    }
    let floor=inField(x,z)?deckHeight(x,z):groundY(x,z);
    // The ground can cross the height of the tunnel roof.
    if(c.q.id===0&&inSpan(c.q.s,tunnel,12))floor=min(c.y,floor);
    top=max(top,floor+.086,-.12);
    if(top>below-.235){
      let adjust=(top+.256-y0)/t;
      if(adjust<max(4.6,lift+2.61)&&adjust<12)lift=max(lift,adjust);
      else{scale=max(0,t-.55/length);break;}
    }
  }
  position.x=c.x+dx*scale;position.z=c.z+dz*scale;
  // Only lift past the roof if an obstacle shortens the boom. Clamping
  // every shot to roof height prevents a free orbit under an airborne car.
  const headroom=scale<1?y0+max(0,3.87-scale*length)*.84*(1-scale):.29;
  position.y=max(.29,y0+lift*scale,headroom);
}

// Pick a real sample from the last twelve seconds. Evaluate the shot from
// that sample every frame, so stepping backwards and hiding the HUD produce
// the same composition and never advance the car or the course.
function chooseHighlight(){
  const end=pastSample(),first=pastSample(historyCount-1);
  if(!end||end.t-first.t<.33)return null;
  let best=-1,pick=null;
  function candidate(s,kind,weight){
    let age=end.t-s.t;
    let score=weight*exp(-.18*age);
    if(score<best)return;
    best=score;
    const jump=kind==='Flight',hit=kind==='Contact';
    const before=jump?2.1:hit?1.35:2.69;
    const after=jump?2.28:hit?1.39:.76;
    pick={kind,t:s.t,heading:s.h,side:hit&&s.strike.side<0?1:-1,
      first:max(first.t,s.t-before),last:min(end.t,s.t+after)};
  }
  let prev=first;
  for(let i=historyCount-1;i>=0;i--){
    let s=pastSample(i);
    if(s.air>.12&&s.clearance>.45){
      let formation=player.launchId===5&&abs(crossRun(s.x,s.z))<7&&abs(alongRun(s.x,s.z)-14.26)<14;
      let weight=formation?108-3.5*abs(alongRun(s.x,s.z)-14.26):18+4.6*s.clearance;
      // Prefer the inversion itself to a later, slightly lower frame.
      // Score orientation in world time so slow motion and seeking agree.
      const tumble=cos(s.barrel+s.roll);
      if(tumble<-.67)weight=max(weight,49+4.6*s.clearance-114*(1+tumble));
      candidate(s,'Flight',weight);
    }
    if(s.strike&&s.strike!==prev.strike&&s.strike.kind!=='landing'&&s.strike.force>2.3){
      candidate(s,'Contact',13+min(s.strike.force*1.32,36));
    }
    if(s.slip>.53&&(s.speed>8||s.burnout))candidate(s,'Slide',4.2+s.slip*6.2);
    prev=s;
  }
  if(!pick)candidate(end,'Drive',1);
  return pick;
}
function cutSpeed(r){
  if(!r.cut||r.manualRate)return replayRates[r.rate];
  let t=abs(r.t-r.cut.t);
  switch(r.cut.kind){
    case 'Flight':return .48+.52*smooth((t-.27)/.68);
    case 'Contact':return .22+.78*smooth((t-.11)/.47);
    case 'Slide':return .55+.45*smooth((t-.16)/.82);
  }
  return 1;
}
function highlightShot(r,c){
  let a=r.cut;
  const flight=a.kind==='Flight',crash=a.kind==='Contact';
  const dt=r.t-a.t;
  const k=smooth((r.t-r.first)/max(.1,r.last-r.first));
  const arc=flight?smooth((dt+1.48)/2.81):crash?smooth((dt+.94)/1.95):k;
  if(flight&&player.launchId===5&&r.stunt?.length){
    // Frame both decks as one tableau at the instant of crossing.
    // Use world height through the lip. Tire clearance changes by the
    // whole height of the launch deck in one sample at takeoff.
    const altitude=max(0,c.y-field.y);
    const clear=smooth((dt+.834)/.564);
    const rise=smooth(altitude/6.4),phase=smooth((dt+1.31)/2.75);
    let h=a.heading+.35+2.087*phase;
    let dist=10.6+6.15*rise;
    let y=c.y+.65-.535*altitude*clear;
    let up=.74+1.37*(1-phase)-rise*2.57*clear;
    camera.position.set(c.x-sin(h)*dist,y+up,c.z+cos(h)*dist);
    constrainCamera(c,camera.position);
    camera.lookAt(c.x+sin(a.heading)*.63,y,c.z-cos(a.heading)*.63);
    camera.rotateZ(.022*sin(PI*phase));
    camera.fov=35+5.71*rise;
    camera.updateProjectionMatrix();return;
  }
  if(crash&&player.launchId===6&&r.stunt?.length){
    // Pass the framing down the line as the impulse reaches each car.
    const pan=smooth((dt+.285)/1.41);
    let h=a.heading+.91+1.34*smooth((dt+1.21)/2.73);
    const dist=9.17+9.88*pan;
    const lead=1.71+5.38*pan;
    const x=c.x+sin(a.heading)*lead,z=c.z-cos(a.heading)*lead;
    camera.position.set(x-sin(h)*dist,c.y+2.57+4.19*pan,z+cos(h)*dist);
    constrainCamera(c,camera.position);
    camera.lookAt(x,c.y+.67,z);
    camera.fov=38.8+2.1*pan;
    camera.rotateZ(.032*sin(PI*pan));
    camera.updateProjectionMatrix();return;
  }
  const yaw=flight?-.33-1.928*arc:crash?a.side*(2.29-1.37*arc):.55+1.92*arc;
  const aim=flight?.36:crash?.155:.23;
  let h=(crash?a.heading:c.h)+yaw;
  let dist=flight?8.84-.17*sin(PI*arc):crash?8.26-.91*sin(PI*arc):6.23+.395*k;
  let y=c.y+.637+.71*c.spring+.43*(c.tilt||0);
  let up=flight?.111+.969*(1.-arc)-.061*(c.q.strip?max(0,c.y-field.y):c.clearance):crash?1.24+.69*arc:.87-.454*arc;
  let dir=crash?a.heading:atan2(c.vx,-c.vz);
  camera.position.set(c.x-sin(h)*dist,y+up,c.z+cos(h)*dist);
  constrainCamera(c,camera.position);
  camera.lookAt(c.x+sin(dir)*aim,y,c.z-cos(dir)*aim);
  camera.rotateZ((flight?.032:-.021)*sin(PI*arc));
  camera.fov=flight?37-6.61*sin(PI*arc):crash?37:34;
  camera.updateProjectionMatrix();
}
function instantHighlight(){
  if(event||showMap||replay)return;
  keepMoment(true);
  let shot=chooseHighlight();
  if(!shot){say('Drive a little further for a highlight',1.42);return;}
  openReplay(shot);
}
