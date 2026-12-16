'use strict';
// The studio is paused. Its loads and hinge travel live entirely outside
// the driven car, even when it is looking at the last frame of an impact.
const inspectionCases=[
  ['Factory',0,0,0,0,0,0],
  ['As driven',0,0,0,0,0,0],
  ['Offset',1,.29,.34,0,0,0],
  ['Sill',.11,0,1,0,.22,0],
  ['Tail',0,0,.12,0,1,.64]
];
const details=[
  // aim X,Y,Z, eye distance, angle round the car, tangent of elevation
  ['Full',0,.627,0,8.31,.905,.067],
  ['Nose',-.316,.542,-1.852,2.81,2.598,.354],
  ['Engine',0,1.021,1.239,2.458,.358,1.482],
  ['Rim',-.846,.354,-1.408,1.68,1.869,.118],
  ['Tail',-.21,.54,1.92,2.998,.607,.272],
  ['Service',-.029,.849,-1.465,2.563,2.83,1.345]
];
function setDetail(s,i){
  if((i===2||i===5)&&s.car===2)i=0;
  const data=details[i];
  s.detail=i;s.distance=data[4];s.yaw=data[5];
  s.elev=i?data[6]:1.18;
  if(i===2){s.lid=true;s.bonnet=false;}
  if(i===5){s.bonnet=true;s.lid=false;}
  if(i===0)s.lid=s.bonnet=false;
}
function macroView(s,cam,w,h){
  const q=details[s.detail],range=s.distance*max(1,1.58*h/w);
  const flat=s.detail?range/sqrt(1+s.elev*s.elev):range;
  const y=s.detail?q[2]+s.elev*flat:min(4.95,s.elev*flat/7.5);
  cam.position.set(q[1]-sin(s.yaw)*flat,max(.092,y),q[3]+cos(s.yaw)*flat);
  cam.lookAt(q[1],q[2],q[3]);
}
function hingeProgram(vs){
  if(!vs.includes('attribute float fixture;'))return vs;
  const seed=vs.includes('vec3 foldedNormal=')?'foldedNormal':'normal';
  return 'uniform float lidTravel,frontTravel;\n'+vs.replace('vec4 p=modelMatrix*vec4(displaced,1.);',`
    vec3 workshopNormal=${seed};
    // The optical backing is valid for a closed exterior only.
    if(frontTravel>.00001&&uv.x>4.46)displaced=vec3(0.,.34,0.);
    bool front=fixture>.67;
    float travel=front?frontTravel:lidTravel;
    if(fixture>.499&&travel>0.){
      float a=(front?1.317:-1.199)*travel;
      vec2 centre=front?vec2(.745,-1.02):vec2(1.195,.747);
      mat2 motion=mat2(cos(a),sin(a),-sin(a),cos(a));
      displaced.yz=centre+motion*(displaced.yz-centre);
      workshopNormal.yz=motion*workshopNormal.yz;
    }
    vec4 p=modelMatrix*vec4(displaced,1.);
  `).replace('N=mat3(modelMatrix)*'+seed,'N=mat3(modelMatrix)*workshopNormal');
}
function readInspection(s,room,cur){
  const lamps=room.lights,a=s.pressure,inspection=s.inspection;
  const load=s.testLoad;
  const copy=inspection===1&&s.car===selectedCar;
  const preview=inspection>1;
  const mask=copy?player.damageMask:0;
  lamps.rubMap.value=copy&&player.abrasion||blankTransfer;
  for(let j=0;j<6;j++)load[j]=copy?(player.coach?.load||player.dents)[j]:
    preview?inspectionCases[inspection][j+1]*a:0;
  lamps.discHeat.value.set(copy?smooth((player.rotorFront-590)/733):0,copy?smooth((player.rotorRear-485)/618):0);
  lamps.leftSide.value.set(load[0],load[2],load[4]);
  lamps.rightSide.value.set(load[1],load[3],load[5]);
  lamps.hasDent.value=Math.max(mask ? .01 : 0,...load);
  lamps.detached.value=preview?mountMask(s.car,load):mask;
  const now=performance.now();
  const step=min(.104,(now-s.tick)/1000)*1.97;
  s.tick=now;
  s.lift=s.car===2?0:clamp(s.lift+(s.lid?step:-step),0,1);
  lamps.lidTravel.value=smooth(s.lift);
  s.front=s.car===2?0:clamp(s.front+(s.bonnet?step:-step),0,1);
  lamps.frontTravel.value=smooth(s.front);
  if(cur.service)cur.service.visible=s.front>.0001||max(load[0],load[1])>.11;
  if(s.car!==2){
    if(!cur.stays)cur.stays=makeStays(cur.car,cur.mats.get(mats.trim));
    cur.stays(lamps.lidTravel.value);
    if(s.front>.0001&&!cur.frontStays)cur.frontStays=makeStays(cur.car,cur.mats.get(mats.trim),true);
    if(cur.frontStays)cur.frontStays(lamps.frontTravel.value);
  }
  cur.hubs.forEach((hub,i)=>{
    const dir=i%2?1:-1,front=i<2;
    const d=s.car===2?0:smooth((load[front?i:i+2]-.412)/.568);
    hub.rotation.y=(front?(s.detail===3?.08:-.105):0)+dir*.117*d;
    hub.rotation.z=dir*.143*d;
    hub.position.z=(front?-1:1)*((front?1.398:1.395)-.074*d);
    hub.position.x=dir*((s.car===2?.813:front?.847:.889)-.047*d);
  });
}
function inspectionKey(s,code){
  if(/^Digit[0-5]$/.test(code))setDetail(s,+code.slice(-1));
  else if(code==='KeyO')s.beads=!s.beads;
  else if(code==='KeyG'&&s.car!==2){
    if(s.detail===1||s.detail===5)s.bonnet=!s.bonnet;
    else s.lid=!s.lid;
  }
  else if(code==='KeyX'){
    s.inspection=wrap(s.inspection+1,inspectionCases.length);
    if(s.inspection===1&&(s.car!==selectedCar||(!player.abrasion&&!player.dents.some(x=>x>0)&&player.rotorFront<590)))s.inspection=2;
    s.pressure=1;
  }else if(code==='BracketLeft'||code==='BracketRight'){
    if(s.inspection<2)s.inspection=2;
    s.pressure=clamp(s.pressure+(code==='BracketLeft'?-.1:.1),.1,1);
  }else return false;
  if(s.lift!==+s.lid||s.front!==+s.bonnet)s.tick=performance.now();
  updateStand();return true;
}
function inspectTools(s,button){
  const y=31,ink='#07111eeb',muted='#b7c3d1',accent='#ffbd68';
  const x=W-445;
  let pos=x;
  for(let j=0;j<details.length;j++){
    const unavailable=(j===2||j===5)&&s.car===2,w=[55,60,76,51,55,86][j];
    const hot=!unavailable&&button(pos,y,w,32,()=>standKey('Digit'+j)),on=s.detail===j;
    rect(pos,y,w,32,on?accent:hot?'#364458':ink);
    label(j+'   '+details[j][0].toUpperCase(),pos+w/2,y+21,11,on?ink:unavailable?'#5e6a7a':cream,760,'center',false,.43);
    pos+=w+3;
  }
  const tool=(a,w,key,t,on=false)=>{
    const hot=button(a,y+37,w,33,()=>standKey(key));
    rect(a,y+37,w,33,hot?'#364458':ink);
    label(t,a+w/2,y+58,11,on?accent:muted,740,'center',false,.54);
  };
  if(s.car!==2){
    if(s.detail===1||s.detail===5)tool(x,157,'KeyG',s.bonnet?'G   CLOSE BONNET':'G   OPEN BONNET',s.bonnet);
    else tool(x,157,'KeyG',s.lid?'G   CLOSE COVER':'G   OPEN COVER',s.lid);
  }
  const sample=s.inspection;
  tool(x+160,156,'KeyX','X   '+inspectionCases[sample][0].toUpperCase(),!!sample);
  if(sample<2)tool(x+319,79,'KeyO',s.beads?'O   WET':'O   DRY',s.beads);
  if(sample>1){
    tool(x+319,38,'BracketLeft','–');tool(x+360,38,'BracketRight','+');
    const l=x+159;
    rect(l,y+76,239,26,ink);
    rect(l,y+101,239*s.pressure,2,accent);
    label('DAMAGE PREVIEW    /    '+round(100*s.pressure)+'%',l+119,y+93,10,accent,700,'center',false,.95);
  }
}

// Telescopic supports use one local axis for both sleeves. They exist only
// on the display copy and reuse the wheel material and its studio lights.
function makeStays(car,coat,front=false){
  const a=V(),b=V(),dir=V(),up=V(0,1,0),x=V(1,0,0);
  const tubes=[[.014,0,.42,.062,.08,.105,0],[.008,.42,1,.63,.63,.65,2],
    [.016,.405,.432,.947,.678,.288,2],[.016,.013,.048,.32,.326,.347,2]]
    .map(([radius,base,end,r,g,b,type])=>{
      const geo=new T.CylinderGeometry(radius,radius,1,10,1);
      const count=geo.attributes.position.count,tint=new T.BufferAttribute(new Float32Array(3*count),3);
      geo.setAttribute('tint',tint);
      for(let i=0;i<count;i++){tint.setXYZ(i,r,g,b);geo.attributes.uv.setXY(i,type,0);}
      const pair=[-1,1].map(sign=>{
        let o=new T.Mesh(geo,coat);car.add(o);return o;
      });
      return {pair,base,end};
    });
  return lift=>{
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      if(front){
        a.set(side*.466,.604,-1.782);
        b.set(side*.503,.689-.745,-1.295+1.02).applyAxisAngle(x,1.317*lift);
        b.y+=.745+.014;b.z-=1.02;
      }else{
        a.set(side*.439,.895,1.601);
        b.set(side*.507,1.085-1.195,1.104-.747).applyAxisAngle(x,-1.199*lift);
        b.y+=1.195+.014;b.z+=.747;
      }
      const length=dir.subVectors(b,a).length();
      dir.normalize();
      for(let {pair,base,end} of tubes){
        let o=pair[i],stop=end===1?length:end;
        if(front)o.visible=lift>.0001;
        o.quaternion.setFromUnitVectors(up,dir);
        o.position.copy(a).addScaledVector(dir,.5*(base+stop));
        o.scale.y=stop-base;
      }
    }
  };
}
