'use strict';
// A keyboard throttle exercise. This governor can only ask for less throttle.
// It has no access to the line, yaw torque, road position or turn direction.
function featherThrottle(c,film){
  const target=12.41*(1-film*.042)*(c.spec===1?1:c.spec===2?.906:.953);
  const base=.063+(.536-.049*film)*abs(c.steer);
  return clamp(base+.34*(target-c.speed));
}
const schoolStart={u:-54.5,v:-43};
// Score travel around the two real cone circles. The crossing between the
// loops is free. A stationary burnout, reversing or cutting the cones does
// not score a circle. Keep the scoring separate from all vehicle forces.
function driftLesson(c,s,dt,sliding,broken){
  const x=crossRun(c.x,c.z)+39,v=alongRun(c.x,c.z);
  if(!s.coach){
    if(!c.feather||abs(x+15.5)>2||abs(v-schoolStart.v)>6)return;
    s.coach={stage:0,rad:0,slid:0,time:0,score:0,prev:0,passed:false};
  }
  let a=s.coach;
  if(a.stage>=4){a.show-=dt;return;}
  a.time+=dt;
  function off(){
    a.stage=5;a.show=3.2;
  }
  if(broken||c.burnout||abs(x)>30||abs(v)>57||c.air>.068||a.time>54){off();return;}
  let first=a.stage<=1;
  const dz=v+(first?26:-26),r=hypot(x,dz);
  const theta=atan2(x,dz);
  let heading=angle(c.h-field.h);
  const exit=c.spec===2?.231:.218;
  if(!a.stage){
    a.remaining=-28.8-v;
    if(a.remaining>0)return;
    a.stage=1;a.prev=theta;
  }else if(a.stage===2){
    a.remaining=13.2-v;
    if(a.remaining>0)return;
    a.stage=3;a.prev=theta;a.rad=a.slid=0;
  }
  if(a.stage===1||a.stage===3){
    const right=a.stage===1;
    const delta=angle(theta-a.prev)*(right?1:-1);
    a.prev=theta;
    if(r<7||r>24.8){off();return;}
    a.rad+=delta;
    if(sliding&&delta>0){a.slid+=delta;a.score+=delta*100;}
    if(a.rad<-.49){off();return;}
    // Leave ~0.20 s for the driver to react to each cue on a clean run.
    a.countdown=right&&a.rad>4.62&&heading> -2.06&&heading<=exit&&c.w>.25&&a.slid>3.49?
      clamp((exit-heading)/c.w,0,3):null;
    if(right&&a.rad>5.67&&heading>exit&&heading<1.15&&a.slid>3.49){
      a.stage=2;a.remaining=13.2-v;
    }else if(!right&&a.rad>6.17&&a.slid>3.49){
      a.stage=4;a.passed=true;a.show=4;
    }
  }
}
function lessonHud(c,s){
  const a=s.coach;
  if(!a){
    if(c.launchId===3&&handling===2&&c.speed<.8&&!c.burnout&&!gps&&c.q.strip){
      sportBanner('DRIFT CLUB     /     FIGURE EIGHT','SHIFT + W   TO START LESSON',aqua);return true;
    }
    return false;
  }
  if(a.stage>=4&&a.show<=0)return false;
  let frame=a.stage;
  const progress=frame===0?1-a.remaining/14.2:frame===2?1-a.remaining/39.2:a.rad/tau,
    distance=round(max(0,a.remaining));
  const countdown=frame===1&&a.countdown!=null&&a.countdown<1.85;
  const headline=[
    'HOLD SHIFT + W',
    'HOLD D     /     RIGHT ARC',
    'RELEASE D     /     CROSS',
    'HOLD A     /     LEFT ARC',
    'FIGURE EIGHT     /     COMPLETE',
    'MISSED RING     /     R   RETRY'
  ][frame];
  const prompt=frame===0?'D   IN  '+distance+' m     ·     GO STRAIGHT':
    frame===2?'A   IN  '+distance+' m     ·     SHIFT + W':
    frame===4?a.time.toFixed(1)+' s    ·    '+round(a.score)+' PTS    ·    BRAKE':
    frame===5?'8   TO STAGE AGAIN':
    countdown?'RELEASE IN  '+max(.1,a.countdown).toFixed(1)+' s     ·     SHIFT + W':
    'KEEP SHIFT + W    ·    '+round(clamp(progress)*100)+'%';
  sportBanner(headline,prompt,frame===5||countdown?amber:aqua,progress);
  return true;
}
