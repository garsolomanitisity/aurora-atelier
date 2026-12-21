'use strict';
// Vehicle contact in the ground plane. An impulse can rotate the car
// when the contact patch misses the centre of mass.
// The vertical interval lets the underpass, water and air stay distinct.
function segmentObstacle(a,b,r,kind,bottom,top){
  let dx=b.x-a.x,dz=b.z-a.z,l=hypot(dx,dz);
  if(l<.001)return;
  let x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
  indexItem(obstacles,{x,z,r,kind,bottom,top,ex:dx/l,ez:dz/l,len:l*.5},
    x,z,l*.5+r+2.75);
}
function prepareBarriers(){
  for(let r of roads){
    if(r.dirt)continue;
    for(let i=0;i<r.n;i++){
      let a=r.pts[i],b=r.pts[i+1],s=.5*(a.s+b.s);
      let tube=!r.id&&inSpan(s,tunnel),viaduct=!r.id&&inSpan(s,bridge,5);
      for(let side of [-1,1]){
        let wall=wallAt(r.id,s,side);if(!wall)continue;
        let stone=tube||wall===2;
        let t=side*(tube?6.06:stone?6.36:5.956);
        function edge(p){return {x:p.x+t*cos(p.h),z:p.z+t*sin(p.h)};}
        segmentObstacle(edge(a),edge(b),tube?.31:stone?.234:.103,
          stone?'stone':'steel',min(a.y,b.y)-(viaduct?1.46:.58),
          max(a.y,b.y)+(tube?10:stone?1.23:.775));
      }
    }
  }
}
prepareBarriers();
// Retain the strongest transfer on each exterior face. Each immutable
// 128-byte record can be shared by every subsequent frame of a replay.
// x,z locate the pressure centre in the car's undeformed coordinates.
// h estimates the rubbing height from the material, suspension and tilt.
// Signed span, donor colour and pressure define the streak at draw time.
function deposit(c,dx,dz,nx,nz,normal,tangent,kind,pigment){
  if(c.guard||c.spec===2||!c.dents||normal<=0)return;
  const slip=abs(tangent),sliding=clamp((slip-2)/19);
  if(normal<2.25&&(normal<.083||slip<5.5))return;
  const pressure=clamp((normal-.8)/18+.35*sliding+.084);
  if(pressure<.09)return;
  const l=sin(c.h),f=cos(c.h),x=dx*f+dz*l,z=dz*f-dx*l;
  const side=abs(nx*f+nz*l)>.724&&abs(x)>.51||abs(z)<1.204;
  const slot=4*(side?(x<0?2:3):(z<0?0:1));
  const previous=c.abrasion;
  const old=previous?previous[slot+19]:0;
  const span=(side?.222:.178)+pressure*.359+sliding*(side?.867:.436);
  if(old>0&&pressure<old+.023&&!(pressure>.77*old&&span>abs(previous[slot+3])+.095))return;
  const m=previous?previous.slice():new Float32Array(32);
  const level=kind==='steel'?.512:kind==='vehicle'?.462:kind==='wood'?.4:.424;
  // Clip against the original skin. The physically recessed contact
  // can be 30 cm inside the original bumper on a second hit.
  m[slot]=side?(x<0?-1:1)*.965:clamp(x,-.919,.919);
  m[slot+1]=side?clamp(z,-1.98,1.974):(z<0?-1:1)*(2.229-.215*x*x);
  m[slot+2]=clamp(level-(c.spring||0)+(c.pitch||0)*z-(c.bank||0)*x,.182,.743);
  m[slot+3]=span*(tangent<0?-1:1);
  const coat=pigment??(kind==='steel'?0x939aa5:kind==='wood'?0x846448:0x958d79);
  m[slot+16]=(coat>>16&255)/255;m[slot+17]=(coat>>8&255)/255;m[slot+18]=(coat&255)/255;
  m[slot+19]=pressure;
  c.abrasion=m;
}
function crashEvent(c,force,kind,dx,dz,nx,nz,tripSpeed=0,vertical=false){
  if(force<1.34)return;
  c.hit=max(c.hit,force);
  let weight=clamp((force-1.2)/16);
  c.impact=max(c.impact,weight);
  if(c.shock>0&&force<max(4,c.lastForce*.8))return;
  // Arcade severity uses normal closing speed. Soft props cannot end a run.
  const solid=!['water','cone','tire','crate','wood'].includes(kind);
  const severity=solid ? force*(kind==='landing' ? .82 : 1) : 0;
  if(severity>=21 && typeof player!=='undefined' && c===player){
    c.wreckForce=max(c.wreckForce||0,severity);
    c.wreck=severity>=31 ? 2 : max(c.wreck||0,1);
  }
  c.shock=.145;c.lastForce=force;
  let side=dx*cos(c.h)+dz*sin(c.h),front=dx*sin(c.h)-dz*cos(c.h);
  c.kick=clamp(c.kick+weight,-1,1);
  c.kickX=clamp(nx*cos(c.h)+nz*sin(c.h),-1,1);
  c.kickZ=clamp(nz*cos(c.h)-nx*sin(c.h),-1,1);
  c.bounce-=weight*(kind==='landing'||kind==='water'?.82:.46);
  if(!vertical&&kind!=='water'&&kind!=='landing'){
    c.pitchRate+=clamp(-front*force*.025,-1.38,1.38);
    c.rollRate+=clamp(side*force*.058,-2.17,2.17);
    // A hard lateral trip at a solid obstacle can tip the car about its sill.
    let lateral=nx*cos(c.h)+nz*sin(c.h);
    if(!c.turnOver&&!c.roof&&solid&&tripSpeed>9&&abs(lateral)*force>13&&abs(front)<2.1){
      c.turnOver=1;c.barrelRate=Math.sign(lateral)*min(11,force*.36);
    }
  }
  c.strike={kind,force,x:c.x+dx,z:c.z+dz,y:c.y+.43,nx,nz,side,front,id:++c.strikes};
  if(kind==='landing'||kind==='water'||kind==='cone'||kind==='tire'||force<4.4)return;
  let amt=clamp((force-4.4)/16)*(kind==='crate'?.216:1);
  if(amt<=0)return;
  // Per-zone plastic work. The fast side of a glancing contact carries
  // most of the load. Independent impacts accumulate work, not fold length.
  let row=front>.77?0:front<-.77?4:2;
  for(let i=0;i<2;i++){
    const signed=(i?1:-1)*side;
    const v=row===2?smooth((signed+.69)/1.234):clamp(.83+signed*.918,.043,1.);
    const old=c.dents[row+i];
    const work=amt*v;
    c.dents[row+i]=min(1,sqrt((old+.098)**2+work*(work+.196))-.098);
    if(row!==2&&Math.sign(signed)>0&&abs(side)>.56&&abs(front)<1.57){
      const lateral=amt*smooth((1.57-abs(front))/.815)*.65;
      c.dents[2+i]=min(1,hypot(c.dents[2+i],lateral));
    }
  }
  if(severity>18 && row!==2){
    // Transfer heavy end loads into the adjacent sills.
    for(let i=0;i<2;i++)c.dents[2+i]=min(1,hypot(c.dents[2+i],clamp((severity-18)/20)*c.dents[row+i]*.83));
  }
  c.revision++;
}
function setYaw(c,w){
  c.w=clamp(w,-2.04,2.04);
  c.twist=clamp(w-c.w,-3.8,3.8);
}
function impact(c,nx,nz,dx=0,dz=0,kind='stone'){
  const tripSpeed=abs(c.vx*cos(c.h)+c.vz*sin(c.h));
  let omega=c.w+c.twist,arm=dx*nz-dz*nx,inverseInertia=1/(c.guard?1.89:2.07);
  let vn=c.vx*nx+c.vz*nz+omega*arm;
  let vt=-c.vx*nz+c.vz*nx+omega*(dx*nx+dz*nz);
  if(kind==='steel'||kind==='stone'){
    let scrape=clamp((abs(vt)-3)/24);
    if(scrape>.045&&vn<.6){
      c.grind=max(scrape,c.grind);
      c.rub={x:c.x+dx,y:c.y+.38,z:c.z+dz,nx,nz,kind};
    }
  }
  if(vn>=0)return;
  if(kind==='steel'||kind==='stone'||kind==='wood')deposit(c,dx,dz,nx,nz,-vn,vt,kind);
  // Predict the normal impulse and cap the tangent impulse by friction.
  let restitution=(kind==='wood'?.12:kind==='steel'?.156:.116)*smooth(-vn/5);
  let j=-(1+restitution)*vn/(1+inverseInertia*arm*arm);
  let mu=kind==='steel'?.147:kind==='wood'?.38:.28;
  let lever=dx*nx+dz*nz;
  // Slip at the contact point changes when the normal rotates the body.
  vt+=lever*arm*j*inverseInertia;
  let drag=clamp(-vt/(1+inverseInertia*lever*lever),-mu*j,mu*j);
  c.vx+=nx*j-nz*drag;c.vz+=nz*j+nx*drag;
  setYaw(c,omega+(arm*j+lever*drag)*inverseInertia);
  // Friction and limited spin may leave the corner still moving into the
  // wall. The final inelastic normal projection can only remove energy.
  const close=-(c.vx*nx+c.vz*nz+(c.w+c.twist)*arm);
  if(close>0){
    const fix=close/(1+inverseInertia*arm*arm);
    setYaw(c,c.w+c.twist+fix*arm*inverseInertia);
    const normal=-(c.vx*nx+c.vz*nz+(c.w+c.twist)*arm);
    c.vx+=normal*nx;c.vz+=normal*nz;
  }
  if(-vn>3.1){
    // A collision at the lip of a slope also dissipates upward momentum.
    // Otherwise a stopped car could be catapulted vertically by the hill.
    if(!c.air&&c.vy>0)c.vy=min(c.vy*(1-.84*clamp(-vn/15)),1.42+.52*hypot(c.vx,c.vz));
  }
  crashEvent(c,-vn,kind,dx,dz,nx,nz,tripSpeed);
}
function collide(c){
  const fx=sin(c.h),fz=-cos(c.h);
  let built=false;
  for(let pass=0;pass<2;pass++){
    const list=obstacles.get(key(c.x,c.z));
    if(!list)return;
    let changed=false;
    for(const o of list){
      if(c.y>o.top||c.y+1.21<o.bottom)continue;
      const rx=c.x-o.x,rz=c.z-o.z,l=o.len||0;
      if(abs(rx)>l+o.r+2.55||abs(rz)>l+o.r+2.55)continue;
      // Broad phase in the car's local frame rejects the many nearly
      // parallel sections of guardrail returned by one scenery grid cell.
      const ex=o.ex||0,ez=o.ez||0;
      if(abs(rz*fx-rx*fz)>o.r+.945+l*abs(ez*fx-ex*fz)||
         abs(rx*fx+rz*fz)>o.r+2.373+l*abs(ex*fx+ez*fz))continue;
      if(!built){vehicleShape(footprintA,c);built=true;}
      const contact=hullPatch(footprintA,fenceShape(footprintB,o),rx,rz);
      if(!contact)continue;
      const {nx,nz,dx,dz,depth}=contact;
      const separation=min(.49,depth+.0001);
      c.x+=nx*separation;c.z+=nz*separation;
      const rev=c.revision;
      impact(c,nx,nz,dx,dz,o.kind);
      if(c.revision!==rev)built=false;
      changed=true;
    }
    if(!changed)return;
  }
}
function rollBody(c,dt,grounded){
  if(!c.turnOver)return;
  let r=c.barrel,w=c.barrelRate;
  if(grounded){
    // Contact supports an oriented box. Its varying centre height acts
    // as a potential barrier between the roof and the wheels.
    let gradient=.89*Math.sign(sin(r))*cos(r)-.57*Math.sign(cos(r))*sin(r);
    w-=gradient*10.4*dt;
    w*=exp(-.56*dt);
  }
  let next=r+w*dt;
  if(grounded&&floor((r+.00001)/PI)!==floor((next+.00001)/PI)&&abs(r)>.05){
    let impulse=abs(w);
    if(impulse>1.4)crashEvent(c,impulse*2.9,'steel',-sin(r)*.72,0,0,0);
    w*=.57;
  }
  let rest=round(next/PI)*PI;
  if(grounded&&abs(rest-next)<.048&&abs(w)<1.27){
    next=rest;w=0;c.turnOver=0;c.roof=abs(cos(rest)+1)<.01;
  }
  c.barrel=next;c.barrelRate=w;
  c.tilt=grounded?.88*abs(sin(next))+.59*abs(cos(next))-.59:0;
}
function terrainHeight(x,z,q,below){
  if(q.id===0&&inSpan(q.s,bridge,-4)&&q.d<7.2&&below<q.y-2.2)
    return groundY(x,z,q);
  return surface(x,z,q);
}
// Outside the last ridge a progressive resistance and a fixed final boundary
// stop the car on the terrain. At no point is its location reset to a road.
function limitRegion(c,dt){
  let x=clamp(c.x,-949,240),z=clamp(c.z,-1049,1049);
  if(x!==c.x){impact(c,Math.sign(x-c.x),0);c.x=x;}
  if(z!==c.z){impact(c,0,Math.sign(z-c.z));c.z=z;}
  let edge=min(c.x+949,1049-abs(c.z));
  if(edge<30){
    let damping=exp(-dt*(1-smooth(edge/30))*3.8);
    c.vx*=damping;c.vz*=damping;
  }
}

// Follow the ground on compression, integrate velocity when the ground
// drops away. In the shallows the car sinks a little and pushes a bow wave.
// A gradient at the last wet contact prevents endless driving out to sea.
function resolveTerrain(c,dt,oldX,oldZ,dirt,accel,v){
  let fx=sin(c.h),fz=-cos(c.h),rx=-fz,rz=fx;
  let q=nearest(c.x,c.z),floorY=terrainHeight(c.x,c.z,q,c.y);
  let step=hypot(c.x-oldX,c.z-oldZ);
  if(floorY>c.y+max(.26,step*.84+.072)&&q.d>4.87){
    let dx=groundY(c.x-.83,c.z)-groundY(c.x+.83,c.z),
        dz=groundY(c.x,c.z-.83)-groundY(c.x,c.z+.83),len=hypot(dx,dz);
    let nx=len>.001?dx/len:(oldX-c.x)/max(.001,step),nz=len>.001?dz/len:(oldZ-c.z)/max(.001,step);
    let penetration=(c.x-oldX)*nx+(c.z-oldZ)*nz;
    if(penetration<-.00001){
      c.x-=nx*penetration;c.z-=nz*penetration;
      impact(c,nx,nz,-nx*1.63,-nz*1.63,'stone');
      q=nearest(c.x,c.z);floorY=terrainHeight(c.x,c.z,q,c.y);
    }
    if(floorY>c.y+max(.3,step+.09)){
      c.x=oldX;c.z=oldZ;q=c.q;floorY=terrainHeight(c.x,c.z,q,c.y);
      if(hypot(c.vx,c.vz)>.2){
        let dir=atan2(c.vx,c.vz);impact(c,-sin(dir),-cos(dir));
      }
    }
  }
  if(floorY<-.47&&(c.y<.17||c.wet)){
    let depthX=groundY(c.x+1,c.z)-groundY(c.x-1,c.z),
        depthZ=groundY(c.x,c.z+1)-groundY(c.x,c.z-1);
    let slope=hypot(depthX,depthZ);
    if(!c.beach&&slope>.01)c.beach=[depthX/slope,depthZ/slope,c.x,c.z];
    if(!c.beach){
      let dx=c.safePoint.x-c.x,dz=c.safePoint.z-c.z,len=hypot(dx,dz)||1;
      c.beach=[dx/len,dz/len,c.x,c.z];
    }
    let [nx,nz,x,z]=c.beach;
    let toward=(c.x-x)*nx+(c.z-z)*nz;
    if(toward< -1.18){
      c.x+=nx*(-1.18-toward);c.z+=nz*(-1.18-toward);
      let normal=c.vx*nx+c.vz*nz;
      if(normal<0){c.vx-=normal*nx;c.vz-=normal*nz;}
    }
  }else if(floorY>-.28)c.beach=null;
  let wet=floorY<.023&&c.y<.19;
  let surfaceY=max(-.203,floorY);
  if(wet){
    let outgoing=c.beach?c.vx*c.beach[0]+c.vz*c.beach[1]:0;
    let drag=mix(.46,2.36,smooth((c.speed-2.2)/8.2));
    if(outgoing<0)drag=max(drag,1.85);
    let s=exp(-dt*drag);
    c.vx*=s;c.vz*=s;
    if(!c.wet&&c.speed>3.7)crashEvent(c,c.speed*.61,'water',0,0,0,0);
  }
  c.wet=wet;
  c.q=q;
  c.speed=hypot(c.vx,c.vz);
  c.spin+=(v*dt)/.346;
  if(!c.turnOver&&!c.roof&&q.d<min(3.65,pavementWidth(q.id)-1)&&!c.air&&abs(c.y-surfaceY)<.26
      && cos(c.h-q.h)>.31&&!junction(q.id,q.s,9)&&!wet){
    c.safe[0]=q.s;c.safe[1]=clamp(q.t,-2.1,2.1);c.safe[2]=q.id;
    c.safePoint.x=c.x;c.safePoint.z=c.z;
  }
  // Project each vertical suspension line to its own surface. The corner
  // state belongs to the car, so terrain contacts generate both heave and
  // torques. A finite droop interval also lets a wheel leave the asphalt.
  // Transfer free spin to the large-angle coordinate, retaining angular
  // velocity. This is a change of basis, never an extra torque. Resolve a
  // wheels-down return on the four springs instead of the roof box.
  if(c.air&&!c.turnOver&&!c.roof&&abs(c.roll)>.41&&c.y>surfaceY+.54&&
      (c.vy>0||c.y>surfaceY+1.62)&&c.roll*c.rollRate>.14){
    c.barrel+=c.roll;c.barrelRate=c.rollRate;c.turnOver=1;
    c.roll=c.rollRate=0;
  }
  if(c.air&&c.turnOver&&c.vy<0&&c.y<=surfaceY+1.62){
    const spin=c.barrel+c.roll;
    if(abs(angle(spin))<.61){
      c.turnOver=0;c.roll=angle(spin);c.rollRate+=c.barrelRate;
      c.barrel=round(spin/tau)*tau;c.tilt=c.barrelRate=0;
    }
  }
  let sy=sin(c.pitch),cy=cos(c.pitch),sr=sin(c.roll),cr=cos(c.roll);
  const first=!c.initializedGround;
  let heights=c.heights,oldGround=0;
  for(let i=0;i<4;i++){
    const f=axleArm[i],r=trackArm[i],along=f*cy-r*sy*sr;
    const x=c.x+fx*along+rx*r*cr,z=c.z+fz*along+rz*r*cr;
    const patch=nearest(x,z);
    const h=clamp(terrainHeight(x,z,patch,surfaceY),max(surfaceY-1.48,-.205),surfaceY+1.46);
    c.footing[i]=onLoose(patch)?(dirtRoad(patch.id)&&patch.d<4.22?.81:.59):1;
    const speed=first?0:clamp((h-heights[i])/dt,-max(4,c.speed*.85),max(4,c.speed*.85));
    c.patchVy[i]=speed;heights[i]=h;
    oldGround+=.25*h;
  }
  let front=(heights[0]+heights[1])*.5,rear=(heights[2]+heights[3])*.5;
  let slope=clamp(atan2(front-rear,2.793*cy),-.82,.82);
  let bank=clamp(atan2((heights[1]-heights[0]+heights[3]-heights[2])*.5,1.736*cr),-.72,.72);
  c.groundPitch=slope;c.groundBank=bank;
  const slopeVy=clamp(Math.tan(slope)*(c.vx*fx+c.vz*fz)+Math.tan(bank)*(c.vx*rx+c.vz*rz),-21,21);
  if(first){
    c.initializedGround=true;
    if(abs(c.y-oldGround)<.26){
      c.pitch=slope;c.roll=bank;c.y=oldGround;
      c.vy=slopeVy;
      sy=sin(slope);cy=cos(slope);sr=sin(bank);cr=cos(bank);
    }
    c.patchVy.fill(slopeVy);
  }
  const before=c.air,tip=c.turnOver||c.roof;
  let force=0,foreTorque=0,sideTorque=0,loaded=0,closing=0;
  const py=c.pitchRate,ry=c.rollRate,vy=c.vy,impactSpeed=slopeVy-vy;
  const stiffness=c.spec===1?196:c.spec===2?141:164;
  for(let i=0;i<4;i++){
    const f=axleArm[i],r=trackArm[i];
    let d=heights[i]-c.y-f*sy-r*sr*cy;
    c.compression[i]=d;
    let rate=c.patchVy[i]-vy-py*f*cy-ry*r*cr;
    // Preload is one quarter of static vehicle weight. The last 35 mm
    // of travel stiffen the corner to approximate a progressive bump stop.
    let k=9.81+stiffness*d+max(0,d-.057)*780;
    let damper=clamp(rate*(rate>0?13.6:19.4),-47,84);
    let n=d<-.113?0:clamp((k+damper)*smooth((d+.113)/.065),0,179)*.25;
    if(tip)n=0;
    if(n>.15){loaded++;closing=max(closing,rate);}
    force+=n;foreTorque+=n*f;sideTorque+=n*r;
    // Filter the force input to the tires independently of visual motion.
    c.normal[i]=damp(c.normal[i],clamp(n/9.81,0,.635),n<.1?37:21,dt);
  }
  c.tires=loaded;
  let flying=!loaded&&c.y>=oldGround-.04&&!wet;
  if(tip){
    const radius=.88*abs(sin(c.barrel))+.59*abs(cos(c.barrel))-.59;
    flying=c.y>surfaceY+.036+(before?radius:0)&&!wet;
    force=flying?0:9.81;
    if(!flying){
      if(before>.12&&impactSpeed>4.5){
        // Corner of the roof or sill hitting first exchanges vertical and
        // angular velocity. The effective mass includes roll inertia.
        const arm=.88*Math.sign(sin(c.barrel))*cos(c.barrel)-.59*Math.sign(cos(c.barrel))*sin(c.barrel);
        const j=max(0,impactSpeed+arm*c.barrelRate)/(1+arm*arm/.676);
        c.barrelRate=clamp(c.barrelRate-j*arm/.676,-9.5,9.5);
        let d=clamp((j-4)*.062),side=sin(c.barrel)>0?0:1;
        for(let k=side;k<6;k+=2)c.dents[k]=clamp(c.dents[k]+d*(k===2+side?1:.64));
        c.revision++;
      }
      c.vy=slopeVy;c.y=surfaceY-slopeVy*dt;
    }
  }
  if(wet){
    c.vy=0;c.y=surfaceY;force=9.81;
    foreTorque=-c.pitch*120-py*18;sideTorque=-c.roll*42-ry*8;
  }
  const lift=clamp(force/9.81,0,1);
  if(flying){
    if(!before){
      c.takeoffSpeed=c.speed;c.takeoffY=c.y;c.flight=0;c.landingSpeed=0;c.landingPitch=0;
      c.pitchRate=clamp(c.pitchRate,-1.05,.88);c.rollRate=clamp(c.rollRate,-4.6,4.6);
    }
    c.air+=dt;c.flight+=step;c.flightTime=c.air;
    // Torque from spinning up or braking the wheels changes attitude only.
    c.pitchRate+=dt*(-.088-.61*c.pitchRate-.115*smooth((c.pitch-.374)/.157)+(.138*c.gas-(c.brake?.41:0))*cos(c.roll+c.barrel));
    if(tip)c.barrelRate*=exp(-.085*dt);
    c.rollRate*=exp(-.085*dt);
  }else{
    if(before){
      let compression=clamp(max(impactSpeed,closing*.74),0,46);
      if(before>.12||compression>4.6){
        c.landing=max(c.landing,compression);
        c.landingSpeed=compression;c.landingPitch=c.pitch-slope;
        c.drop=max(0,c.takeoffY-surfaceY);
        if(compression>2.12){
          crashEvent(c,compression*(wet?.61:.86),wet?'water':'landing',0,0,0,0);
          let err=clamp(c.roll-bank,-.9,.9);
          c.twist+=clamp(err*compression*.086,-1.68,1.68);
          let load=abs(c.landingPitch)+.7*abs(err);
          if(compression>13.4&&load>.17){
            let k=c.landingPitch<0?0:4;
            for(let j=0;j<2;j++)c.dents[k+j]=clamp(c.dents[k+j]+(compression-10)*.045*clamp(load+(j?-1:1)*err));
            c.revision++;
          }
          let loss=clamp((compression-3)*(.0042+.011*load),0,.42);
          c.vx*=1-loss;c.vz*=1-loss;
        }
      }
    }
    c.air=0;
    if(tip){
      c.pitchRate+=dt*(121*(slope-c.pitch)-21*c.pitchRate);
      c.rollRate+=dt*(142*(bank-c.roll)-23*c.rollRate);
    }else{
      c.pitchRate+=dt*((foreTorque+.49*clamp(accel,-15,13)*lift)/1.91-1.19*c.pitchRate);
      c.rollRate+=dt*((sideTorque+.454*clamp(c.ay,-18,18)*lift)/.676-1.73*c.rollRate);
    }
  }
  c.load=damp(c.load,clamp(force/9.81,0,3),32,dt);
  c.vy=clamp(c.vy+(force-9.81)*dt,-58,29);
  c.y+=c.vy*dt;
  c.pitch=clamp(c.pitch+clamp(c.pitchRate,-4.2,4.2)*dt,-1.18,1.12);
  c.roll=clamp(c.roll+clamp(c.rollRate,-5.1,5.1)*dt,-1.16,1.16);
  // Bottom-out constraints are solved at the actual contacting wheel.
  // A normal impulse shares energy between translation, pitch and roll.
  // Bias-free velocity projection keeps a step or kerb from adding speed.
  if(!tip&&!wet){
    let bottom=0;
    for(let i=0;i<4;i++)if(c.compression[i]>.055)bottom++;
    if(bottom||before&&!flying){
      for(let pass=0;pass<4;pass++)for(let j=0;j<4;j++){
        let i=pass%2?3-j:j;
        let f=axleArm[i],r=trackArm[i];
        const excess=heights[i]-(c.y+f*sin(c.pitch)+r*sin(c.roll)*cos(c.pitch))-.102;
        if(excess<=0)continue;
        let af=f*cos(c.pitch),ar=r*cos(c.roll)*cos(c.pitch);
        let inv=1/(1+af*af/1.91+ar*ar/.676);
        const speed=clamp(c.patchVy[i],slopeVy-3.25,slopeVy+3.25);
        const closing=speed-c.vy-af*c.pitchRate-ar*c.rollRate;
        const jn=max(0,closing*inv);
        c.vy+=jn;c.pitchRate+=jn*af/1.91;c.rollRate+=jn*ar/.676;
        const delta=clamp(excess*inv,0,.092);
        c.y+=delta;c.pitch+=delta*af/1.91;c.roll+=delta*ar/.676;
      }
    }
    c.y=max(surfaceY-.122,c.y);
  }
  c.pitchRate=clamp(c.pitchRate,-4.3,4.3);c.rollRate=clamp(c.rollRate,-6,6);
  rollBody(c,dt,!flying);
  c.bank=c.roll;
  c.travel=c.vy;c.spring=0;
  c.clearance=max(0,c.y-surfaceY);
  c.unload=clamp(c.y-oldGround,0,.114);
  for(let i=0;i<4;i++){
    let wheel=heights[i]-c.y-axleArm[i]*sin(c.pitch)-trackArm[i]*sin(c.roll)*cos(c.pitch);
    c.wheelsY[i]=clamp(wheel,-.107,.112);
  }
  if(flying)c.slip=0;
  if(dirt&&!wet&&!flying&&!tip){
    let downhill=clamp(abs(slope)-.38,0,.38)*Math.sign(slope)*5.3;
    let along=clamp(abs(bank)-.32,0,.4)*Math.sign(bank)*7.7;
    let slide=(c.brake&&c.speed<1.46)?.19:1;
    c.vx-=(rx*along+fx*downhill)*dt*slide;
    c.vz-=(rz*along+fz*downhill)*dt*slide;
  }
}
const axleArm=[1.398,1.398,-1.395,-1.395],trackArm=[-.847,.847,-.889,.889];
