'use strict';
// Interior parts use the independent near camera, in metres. Curves are
// sampled once when the driver selects the cabin for the first time.
function cockpitDetails(b,detail,world,leather){
  let dark=rgb(0x0b0d11),black=rgb(0x131820),light=rgb(0xb2b4b4),edge=rgb(0x585d60),seam=rgb(0xd78954);
  // Three machined recesses with concentric rims, angled vanes and an adjuster.
  function vent(x,y,z,size) {
    let point=(a,r,up)=>V(x+cos(a)*r*size,y+sin(a)*r*size,z+up);
    for(let i=0;i<36;i++){
      let u=i*tau/36,v=(i+1)*tau/36;
      for(let [a,d,c,k,tint] of [
        [1.12,-.025,1.08,.002,black],
        [1.08,.002,.99,.008,light],
        [.99,.008,.96,.009,dark],[.96,.009,.90,.006,edge],
        [.90,.006,.86,-.004,dark],[.86,-.004,0,-.006,dark]
      ]) b.face(point(u,a,d),point(v,a,d),point(v,c,k),point(u,c,k),tint);
    }
    for(let i=-4;i<=4;i++){
      let dy=i*.18;
      let w=sqrt(.85*.85-dy*dy)*size;
      b.box(origin,w*2,.0032,.006,edge,x,y+dy*size,z+.0007);
      b.box(origin,w*2,.0013,.006,black,x,y+dy*size-.0024,z+.001);
    }
    b.box(origin,.014,.0065,.013,black,x,y,z+.002);
    b.box(origin,.0117,.003,.014,light,x,y+.001,z+.004);
  }
  vent(.326,-.245,-.670,.049);
  vent(.457,-.245,-.666,.049);
  vent(-.328,-.247,-.664,.048);
  // Piping and two rows of saddle-stitching across the passenger bolster.
  const path=(x,dy,dz)=>V(x,-.325+dy,-.722+x*x*.093+dz);
  for(let x=.19;x<.885;x+=.012) {
    for(let y of [.003,-.037]) detail.beam(path(x,y,0),path(x+.007,y,.0002),.00075,seam,4);
    b.beam(path(x,.012,.014),path(x+.012,.012,.014),.002,edge,5);
    b.beam(path(x,-.052,.02),path(x+.012,-.052,.02),.003,dark,6);
  }
  // Inset display with an anodized bezel and rubber edge.
  let x=.443,y=-.327,z=-.635,w=.271,h=.117;
  b.box(origin,w+.028,h+.028,.044,dark,x,y,z-.025);
  b.box(origin,w+.019,h+.018,.012,edge,x,y,z-.006);
  b.box(origin,w+.015,h+.014,.008,black,x,y,z-.002);
  let panel=new Batch();
  panel.face(V(x-w/2,y-h/2,z+.004),V(x+w/2,y-h/2,z+.004),V(x+w/2,y+h/2,z+.004),V(x-w/2,y+h/2,z+.004));
  let screen=document.createElement('canvas');
  screen.width=520;screen.height=224;
  let atlas=new T.CanvasTexture(screen);
  atlas.generateMipmaps=false;atlas.minFilter=T.LinearFilter;
  const navMat = new T.ShaderMaterial({
    uniforms:{screenData:U(atlas)},
    vertexShader:'varying vec2 pin;void main(){pin=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D screenData;varying vec2 pin;void main(){vec3 c=texture2D(screenData,pin).rgb;gl_FragColor=vec4(c+vec3(.048,.045,.05)*pow(pin.y,6.),1.);}'
  });
  panel.mesh(navMat,world);
  for(let X of [.267,.628]){
    // Audio level and navigation knobs. Shallow knurled rings catch the light.
    for(let i=0;i<28;i++){
      let v=(j,r,d)=>V(X+r*cos(tau*j/28),-.341+r*sin(tau*j/28),-.676+d);
      b.face(v(i,.026,-.06),v(i+1,.026,-.06),v(i+1,.026,.01),v(i,.026,.01),i%2?black:edge);
      b.face(v(i,.026,.01),v(i+1,.026,.01),v(i+1,.023,.012),v(i,.023,.012),light);
      b.face(v(i,.023,.012),v(i+1,.023,.012),v(i+1,0,.014),v(i,0,.014),dark);
    }
    b.box(origin,.0018,.009,.005,light,X,-.326,-.660);
  }
  // Door speaker grille and a sloping aluminium cap.
  b.beam(V(-.451,-.221,-.73),V(-.447,-.224,-.411),.0037,edge,9);
  for(let i=0;i<26;i++){
    let x=-.459-i*.00065,z=-.409-i*.011;
    b.box(origin,.01,.046,.002,edge,x,-.259,z);
  }
  b.beam(V(-.396,.355,-.413),V(-.423,-.18,-.723),.0036,edge,6);
  return {g:screen.getContext('2d'),atlas,last:-1};
}
function navigationView(nav,c){
  if(nav.last>=0&&simTime>=nav.last&&simTime-nav.last<.099&&nav.spec===c.spec&&nav.mode===mode&&nav.x===round(c.x/18))return;
  nav.x=round(c.x/18);nav.last=simTime;nav.spec=c.spec;nav.mode=mode;
  let g=nav.g;
  g.fillStyle='#0c141c';g.fillRect(0,0,520,224);
  if(passengerPage){paintInstrument(nav,c);return;}
  g.save();g.beginPath();g.rect(0,0,259,224);g.clip();
  g.fillStyle='#193033';g.fillRect(0,0,266,224);
  g.translate(130,156);g.rotate(-c.h);g.scale(.65,.65);g.translate(-c.x,-c.z);
  g.fillStyle='#1e5469';g.beginPath();g.moveTo(1000,-1260);
  for(let z=-1250;z<1251;z+=10)g.lineTo(coast(z),z);
  g.lineTo(1000,1260);g.fill();
  g.strokeStyle='#51706c44';g.lineWidth=2;
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)
    g.strokeRect((floor(c.x/150)+i)*150,(floor(c.z/150)+j)*150,150,150);
  g.lineJoin='round';g.lineCap='round';
  for(let road of roads) {
    g.beginPath();
    for(let i=0;i<road.pts.length;i+=3)g.lineTo(road.pts[i].x,road.pts[i].z);
    if(road.loop)g.closePath();
    g.strokeStyle='#091320';g.lineWidth=19;g.stroke();
    g.strokeStyle=road.dirt?'#cca473':road.id===1?'#86d2c1':'#f5ebcf';g.lineWidth=9;g.stroke();
  }
  if(inField(c.x,c.z,330)){
    g.save();g.translate(field.x,field.z);g.rotate(field.h);
    g.fillStyle='#3a464d';g.fillRect(-72,-152,144,304);
    g.lineWidth=3;g.strokeStyle='#b8d0d4';g.strokeRect(-72,-152,144,304);
    for(let j of flights){
      g.fillStyle=g.strokeStyle='#'+j.col.toString(16);
      g.fillRect(j.u-7,-j.v,14,j.deck*j.sign);
      g.beginPath();g.moveTo(j.u,-j.v-14*j.sign);g.lineTo(j.u-10,-j.v+4*j.sign);
      g.lineTo(j.u+10,-j.v+4*j.sign);g.fill();
      g.fillRect(j.u-2,-j.v+32*j.sign,4,j.sign*69);
    }
    for(let s of [-1,1]){
      g.beginPath();g.arc(-39,26*s,20,0,tau);g.strokeStyle='#ffa955';g.lineWidth=4;g.stroke();
    }
    g.restore();
  }
  if(!event)routeStroke(g,gps,10);
  if(event&&event.gate){
    g.beginPath();g.arc(event.gate.x,event.gate.z,15,0,tau);g.fillStyle=amber;g.fill();
    let other=mode===1?rival:event.echoCar;
    if(other){g.beginPath();g.arc(other.x,other.z,11,0,tau);g.fillStyle=mode===1?'#4594ff':aqua;g.fill();}
  }
  g.restore();g.fillStyle=amber;g.strokeStyle='#09191f';g.lineWidth=4;
  g.beginPath();g.moveTo(130,129);g.lineTo(148,173);g.lineTo(130,165);g.lineTo(112,173);g.closePath();g.fill();g.stroke();
  function line(s,x,y,size,color,style='bold'){
    g.fillStyle=color;g.font=style+' '+size+'px "Segoe UI",Arial';g.fillText(s,x,y,220);
  }
  let trim=c.spec===2?'#f5bf8b':aqua;
  let active=!event&&gps;
  if(c.q.strip&&!active&&!event){
    let u=crossRun(c.x,c.z),v=alongRun(c.x,c.z);
    let ramp=flights.find(j=>abs(j.u-u)<j.width+1.88);
    let title=abs(u-prova.u)<3.3?'Prova':c.launchId===6?'Domino':c.launchId===7?'Spirale':
      ramp?ramp.name:abs(u+16)<4?'Breakaway':'Volare';
    let loaded=lastJump?.until>simTime&&!replay;
    line(title.toUpperCase()+'   /   04',280,40,23,trim,'italic 800');
    line(c.air?'AIRBORNE':loaded?'LANDED':ramp?'JUMP RUN':'PADDOCK',280,87,33,'#fff9e9','bold');
    let info=c.air?c.clearance.toFixed(1)+' m   '+(c.vy>0?'↑':'↓'):loaded?lastJump.distance.toFixed(1)+' m':
      ramp?max(0,round((ramp.v-v)*ramp.sign))+' m':round(c.speed*3.6)+' km/h';
    line(info,280,147,50,'#fff9e7','italic 900');
    for(let i=0;i<4;i++){
      let load=clamp(.52+c.wheelsY[i]*3.7);
      g.fillStyle='#43515c';g.fillRect(280+i*56,167,46,18);
      g.fillStyle=c.air?'#6ca7ce':load>.72?'#ff754c':trim;
      g.fillRect(280+i*56,167,round(46*load),18);
      line(['FL','FR','RL','RR'][i],287+56*i,211,18,'#cfdeec');
    }
    nav.atlas.needsUpdate=true;return;
  }
  line(active?'GPS    /    '+formatDistance(active.metres):'SP 07     /     ITALIA',282,40,18,trim);
  line(active?active.tree.destination.name:area(c.q),282,85,31,'#f9f4eb','700');
  g.fillStyle='#495462';g.fillRect(282,103,207,2);
  line(event?modes[mode].toUpperCase():active?active.hint.toUpperCase():classes[c.spec||0].toUpperCase(),282,142,20,'#a5b3bb');
  let info=event?round(hypot(c.x-event.gate.x,c.z-event.gate.z))+' m   /   '+min(event.index+1,event.targets.length)+' of '+event.targets.length
    :round(c.speed*3.6)+' km/h   '+(c.vx*sin(c.h)-c.vz*cos(c.h)<-.4?'R':(manual?'M':'D')+c.gear);
  line(info,282,190,31,cream,'italic bold');
  nav.atlas.needsUpdate=true;
}
