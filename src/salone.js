'use strict';
// OFFICINA / a paused, on-demand car turntable. Geometry and base material
// come from the drivable model. There is no second animation clock.
let salone=null,showroom=null;
const paintStyles=['Factory','Twin stripes','Corsa 04'];
const factoryStyles=[0,1,2].map(i=>clamp(readSave('style'+i,i===1?2:0)|0,0,i===1?2:1));
function styleWeight(mode){return mode===2?1:mode===1?.69:0;}
const roomBSDF=`
uniform vec3 bronze,stripLight;
uniform sampler2D marque;
float pinstripe(float x,float w,float f){
  return 1.-smoothstep(w,w+f,abs(x));
}
vec3 studio(vec3 eye,vec3 ray,float blur){
  // Analytic light cards on the inside of a cylindrical photographic
  // cyclorama. The same finite parallax field is used for the clear coat.
  float a=max(dot(ray.xz,ray.xz),.0001);
  float b=dot(eye.xz,ray.xz);
  float c=dot(eye.xz,eye.xz)-201.64;
  float t=(sqrt(max(.0,b*b-a*c))-b)/a;
  vec3 p=eye+t*ray;
  vec3 dusk=vec3(.035,.046,.068);
  if(p.y<0.){
    float d=clamp(-ray.y*1.45,0.,1.);
    return mix(vec3(.061,.072,.091),vec3(.24,.231,.24),d)+.045*stripLight;
  }
  if(p.y>6.4){
    vec2 q=abs(eye.xz+(6.4-eye.y)*ray.xz/ray.y);
    float gutter=pinstripe(length(q)-5.8,.055,.04+blur);
    float row=pinstripe(q.x-1.73,.464,.045+blur)*pinstripe(q.y,4.,.027+blur);
    row+=.74*pinstripe(q.x-3.28,.109,.04+blur)*pinstripe(q.y,4.75,.027+blur);
    row+=.6*pinstripe(q.y-5.18,.107,.03+blur)*pinstripe(q.x,3.3,.04+blur);
    float seam=pinstripe(fract(q.y*.92)-.5,.007,.013+blur);
    return dusk+stripLight*(row*(1.48-.56*seam)+.76*gutter)+vec3(.082)*exp(-q.x*.265);
  }
  float u=.418+atan(p.z,p.x)*.15915494;
  float v=p.y;
  float mid=fract(8.*u);
  float rad=abs(mid-.5),rack=fract(24.*u);
  float shade=.58+.42*sin(u*25.1327+.37);
  vec3 wall=dusk*(.24+.68*shade);
  wall+=vec3(.032,.031,.037)*exp(-2.81*abs(v-1.57));
  float fin=smoothstep(.26,.44,rad);
  float panel=fract(288.*u);
  wall+=fin*(.009+.044*pow(panel,1.32)+.123*pinstripe(panel-.82,.02,.05))*shade;
  // The illuminated lintel, expansion joint and perforated aluminium wall.
  wall+=bronze*(.24*pinstripe(v-.289,.051,.016+blur)+1.13*pinstripe(v-.271,.013,.011+blur));
  wall+=stripLight*(.12*exp(-2.29*abs(v-5.21))+.6*pinstripe(v-5.25,.023,.017+blur));
  wall+=vec3(.027)*pinstripe(v-4.68,.11,.014);
  float col=pinstripe(rad-.376,.019,.002+blur*.055);
  float edgeA=smoothstep(.48,.78,v)*(1.-smoothstep(4.46,4.69,v));
  float power=.54+.41*shade;
  wall+=bronze*(col*.97+exp(-56.*abs(rad-.376))*.45)*edgeA*power;
  wall+=stripLight*(1.32*pinstripe(rad-.45,.004,.003+blur*.045))*edgeA;
  // Four bays lit through a louvred window.
  float skylight=step(.5,fract(4.*u))*(1.-smoothstep(.184,.251,rad));
  float glass=smoothstep(.39,.44,v)*(1.-smoothstep(4.82,4.88,v));
  float gap=pinstripe(fract(44.*mid)-.5,.418,.04+blur*.021);
  wall+=stripLight*glass*skylight*(.42+.48*gap)*(.38+.62*shade);
  wall+=stripLight*.27*skylight*(exp(-abs(4.8-v)));
  if(blur<.02&&abs(v-2.87)<.813&&rad<.293&&fract(4.*u)<.5){
    vec2 uv=vec2(.5+(mid-.5)*1.64,.5+(v-2.87)*.602);
    vec4 signArt=texture2D(marque,uv);
    wall=mix(wall,signArt.rgb*(.73+.18*shade),signArt.a);
  }
  return wall;
}`;
function stageEnvironment(room){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const g=canvas.getContext('2d');
  g.fillStyle='#edf1fa';g.font='italic 900 133px Segoe UI';g.textAlign='center';
  g.letterSpacing='17px';g.fillText('AURORA',587,155,734);
  for(let i=0;i<3;i++){
    g.fillStyle=['#fa5629','#ff8e3f','#ffca6e'][i];
    let x=75+i*41;
    g.beginPath();g.moveTo(x,155);g.lineTo(x+46,61);g.lineTo(x+79,61);g.lineTo(x+33,155);g.fill();
  }
  g.fillStyle='#f6c88d';g.letterSpacing='11px';g.font='bold 32px Segoe UI';
  g.fillText('C O S T A   D I   S O L E',536,222);
  room.sign.value=new T.CanvasTexture(canvas);
  const material=new T.ShaderMaterial({
    uniforms:{...room.lights,screen:U(new T.Matrix4()),grain:common.grain,pixel:U(new T.Vector2()),underside:U(room.mirror.texture)},
    vertexShader:`varying vec2 st;
    void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:roomBSDF+`
    varying vec2 st;
    uniform mat4 screen;
    uniform sampler2D underside,grain;
    uniform vec2 pixel;
    void main(){
      vec4 v=screen*vec4(st*2.-1.,.93,1.);
      vec3 d=normalize(v.xyz/v.w-cameraPosition);
      float t=-cameraPosition.y/min(-.0001,d.y);
      vec3 p=cameraPosition+t*d;
      float r=length(p.xz);
      vec3 col;
      if(r>14.2)col=studio(cameraPosition,d,0.);
      else{
        vec2 s=p.xz;
        vec3 rough=texture2D(grain,s*.117).rgb;
        vec3 pores=texture2D(grain,s*2.7).rgb;
        vec2 wav=(pores.rb-.5)*.013+(rough.rg-.5)*.025;
        vec3 refl=reflect(d,normalize(vec3(wav.x,1.,wav.y)));
        vec3 shine=studio(p,refl,.226);
        float edge=length(max(abs(s)-vec2(.677,1.59),vec2(0.)));
        float contact=length(abs(s)-vec2(.87,1.39));
        float ao=.32+.68*smoothstep(.0,.93,edge);
        ao*=.07+.93*smoothstep(.099,.48,contact);
        float ring=pinstripe(r-3.83,.011,.006);
        float copper=pinstripe(r-3.877,.007,.004);
        float steel=pinstripe(r-3.76,.051,.013);
        float base=.221+.164*exp(-.221*r*r)+.041*rough.r+.049*pores.b;
        float tiles=pinstripe(abs(fract(s.x*.474)-.5)-.496,.003,.001)
          +pinstripe(abs(fract(s.y*.474)-.5)-.496,.003,.001);
        float outskirt=smoothstep(3.827,3.855,r);
        base*=1.-.39*outskirt-.22*tiles*outskirt;
        col=vec3(.924,.95,1.)*base;
        col+=steel*vec3(.15,.13,.11)+bronze*copper*.68;
        col*=1.-.76*ring;
        float fresnel=pow(1.-abs(d.y),4.);
        col+=shine*(.053+fresnel*.299)*(.65+rough.g*.55);
        col+=bronze*.119*exp(-abs(r-3.87)*13.);
        vec2 uv=st+wav*.059;
        vec2 tap=pixel*max(.144,1.97*smoothstep(.21,1.59,edge));
        vec4 f=texture2D(underside,uv)*.36;
        f+=(texture2D(underside,uv+tap)+texture2D(underside,uv-tap))* .16;
        f+=(texture2D(underside,uv+tap*vec2(1.,-1.))+texture2D(underside,uv+tap*vec2(-1.,1.)))*.16;
        col*=1.-f.a*.39;
        col+=f.rgb*(.216+.285*fresnel);
        col*=ao;
        col*=1.-.69*smoothstep(7.,14.24,r);
      }
      gl_FragColor=vec4(col,1.);
    }`,depthWrite:false,depthTest:true
  });
  const surface=new T.Mesh(new T.PlaneGeometry(2,2),material);
  surface.frustumCulled=false;surface.renderOrder=91;
  room.scene.add(surface);room.back=surface;
}

function standModel(room,family){
  if(!garage[family]){garage[family]=grandTourer();garage[family].car.visible=false;}
  let src=garage[family],mats=new Map(),car=src.car.clone(true),links=new Map();
  function match(a,b){
    links.set(a,b);a.children.forEach((c,i)=>match(c,b.children[i]));
  }
  match(src.car,car);
  car.position.set(0,0,0);car.rotation.set(0,0,0);car.visible=true;
  if(src.wing){links.get(src.wing).position.set(0,0,0);links.get(src.wing).rotation.set(0,0,0);}
  const body=links.get(src.body);
  const driver=body.getObjectByName('Vela body / pilot');
  if(driver)driver.visible=false;
  body.position.set(0,.014,0);body.rotation.set(0,0,0);
  for(let {hub,wheel,front} of src.wheels){
    links.get(hub).position.set(Math.sign(hub.position.x)*(family?.813:front?.847:.889),.349,front?-1.398:1.395);
    links.get(hub).rotation.set(0,front?-.105:0,0);
    links.get(wheel).rotation.set(0,0,0);
  }
  car.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!mats.has(m)){
      // Keep the car shader's glass, lacquer, decals and brake details.
      // Substitute only the incident lighting. No world probes or shadows
      // are refreshed when the user turns the car on the stand.
      const fs=m.fragmentShader.replace('void main(){vec3 D=',roomBSDF+`
        vec3 studioLight(vec3 albedo,vec3 n,float s){
          float diffuse=.587+.21*n.y+.258*max(0.,dot(n,uSun));
          float bounce=.26*max(0.,dot(n,vec3(.8,.24,-.43)));
          return albedo*(stripLight*diffuse+bronze*bounce+vec3(.102));
        }
        void main(){vec3 D=`)
        .replaceAll('shadow(P)','1.')
        .replaceAll('lighting(','studioLight(')
        .replace('vec3 studioLight(vec3 albedo,vec3 n,float sunlit)','vec3 unusedStudioLight(vec3 albedo,vec3 n,float sunlit)');
      const surface=new T.ShaderMaterial({
        uniforms:{...m.uniforms,...room.lights,uTunnel:U(0),uBrake:U(0),uReverseLamp:U(0),
          uSun:U(V(-.54,.653,.464).normalize()),uPaint:room.hue,raceTrim:room.stripe},
        defines:{AURORA_STAND:1},vertexShader:hingeProgram(m.vertexShader),fragmentShader:fs,side:m.side,transparent:m.transparent,forceSinglePass:true
      });
      mats.set(m,surface);
    }
    o.material=mats.get(m);
    if(o===links.get(src.service)){
      // The service light is on a switched circuit in the studio only.
      // Keep soft occlusion in the corners when the lid is raised.
      const base=o.material,surface=base.clone();
      surface.uniforms=base.uniforms;
      surface.fragmentShader='uniform float frontTravel;\n'+base.fragmentShader.replace(
        'gl_FragColor=vec4(col,1.);',`
        vec3 L=normalize(vec3(.041,1.172,-1.438)-metalPoint);
        float beam=.335+.665*abs(dot(n,L));
        float glint2=pow(sat(dot(r,L)),18.);
        vec3 key=pow(max(C,vec3(.001)),vec3(.74));
        vec3 work=key*vec3(1.016,1.051,1.104)*(.334+.873*beam);
        work+=vec3(.236,.239,.274)*glint2*(.171+metal);
        col+=frontTravel*work;
        gl_FragColor=vec4(col,1.);`);
      o.material=surface;
    }
  });
  room.scene.add(car);
  return {car,service:links.get(src.service),kit:links.get(src.kit),hubs:src.wheels.map(w=>links.get(w.hub)),mats};
}
function initStand(){
  const room={scene:new T.Scene(),cam:new T.PerspectiveCamera(32,1,.05,95),models:[],
    sign:U(null),hue:U(V()),stripe:U(0),mirror:new T.WebGLRenderTarget(2,2,{depthBuffer:true})};
  room.lights={marque:room.sign,rubMap:U(blankTransfer),uClimate:U(new T.Vector4(0,0,0,0)),discHeat:U(new T.Vector2()),hasDent:U(0),leftSide:U(V()),rightSide:U(V()),detached:U(0),lidTravel:U(0),frontTravel:U(0),
    stripLight:U(V(1.04,1.025,1.003)),bronze:U(V(.99,.48,.153))};
  stageEnvironment(room);
  showroom=room;
}
function renderStand(){
  let s=salone;if(!s)return;
  if(!showroom)initStand();
  const room=showroom,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,cam=room.cam;
  const f=+(s.car===2);
  room.models[f]??=standModel(room,f);
  for(let m of room.models)if(m)m.car.visible=false;
  let cur=room.models[f];cur.car.visible=true;if(cur.kit)cur.kit.visible=s.car===1;
  room.hue.value.fromArray(paints[s.paint],1);
  room.stripe.value=styleWeight(s.style[s.car]);
  room.lights.uClimate.value.set(s.beads?1:0,s.beads?.75:0,0,0);
  room.lights.stripLight.value.fromArray([[1.024,1.007,.995],[.788,.895,1.128],[1.103,.899,.761]][s.lighting]);
  room.lights.bronze.value.fromArray([[1.,.452,.106],[.078,.768,1.108],[1.18,.223,.054]][s.lighting]);
  readInspection(s,room,cur);
  macroView(s,cam,w,h);
  const shift=s.hidden?0:min(.14*w,.25*h);
  cam.setViewOffset(w,h,-shift,s.hidden?0:-h*.004,w,h);
  cam.updateMatrixWorld();cam.updateProjectionMatrix();
  let bg=room.back.material.uniforms;
  bg.screen.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
  const x=max(2,round(w*.52)),y=max(2,round(h*.52));
  bg.pixel.value.set(1/x,1/y);
  if(room.mirror.width!==x||room.mirror.height!==y)room.mirror.setSize(x,y);
  const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  try{
    room.back.visible=false;cur.car.scale.y=-1;
    renderer.setRenderTarget(room.mirror);renderer.setClearColor(0x000000,0);
    renderer.render(room.scene,cam);
    room.back.visible=true;cur.car.scale.y=1;
    renderer.setClearColor(old,alpha);
    if(outputRT.width!==w||outputRT.height!==h)outputRT.setSize(w,h);
    stillRender(cam,w,h,()=>{
      renderer.setRenderTarget(outputRT);renderer.render(room.scene,cam);
      stats.calls=renderer.info.render.calls;stats.tris=renderer.info.render.triangles;
      renderer.setRenderTarget(null);
      film.uniforms.pixel.value.set(1/w,1/h);film.uniforms.boost.value=0;
      presentFilm();
    });
  }finally{
    cur.car.scale.y=1;room.back.visible=true;
    renderer.setRenderTarget(null);renderer.setClearColor(old,alpha);
  }
  s.painted=performance.now();
}
function standState(){
  return {car:selectedCar,paint:colorIndex,style:[...factoryStyles],lighting:0,distance:8.31,
    detail:0,beads:false,lid:false,lift:0,bonnet:false,front:0,tick:performance.now(),testLoad:new Float32Array(6),pressure:1,
    inspection:+(!!player.abrasion||player.dents.some(x=>x>0)),elev:1.18,yaw:.905,hidden:false,index:0,venue:0,hover:-1,buttons:[],fromPause:paused,fromDrive:driving};
}

function enterStand(){
  if(event||replay||showMap||salone)return;
  salone=standState();
  paused=true;covered.flush();quiet();keys.clear();
  renderStand();paintHUD();
}
function leaveStand(apply){
  let s=salone;salone=null;keys.clear();
  if(showroom)showroom.mirror.setSize(2,2);
  if(apply){
    let changed=selectedCar!==s.car||colorIndex!==s.paint||paintStyles[factoryStyles[s.car]]!==paintStyles[s.style[s.car]];
    const different=selectedCar!==s.car;
    if(changed){
      selectedCar=s.car;colorIndex=s.paint;
      player.spec=selectedCar;
      save('car',selectedCar);save('paint',colorIndex);
      factoryStyles[s.car]=s.style[s.car];save('style'+s.car,factoryStyles[s.car]);
      variant(model,selectedCar,colorIndex);
      if(different)repairInPlace(player,false);
      clearHistory();
    }
    paused=true;
    if(s.venue===0){start();if(changed)say(classes[s.car]+'   /   '+paints[s.paint][0]);}
    else if(s.venue===1){restart();start();}
    else if(s.venue===10){jumpStart();}
    else if(s.venue===11){goVolare(8);}
    else goVolare(s.venue-2);
  }else{
    paused=s.fromPause;driving=s.fromDrive;
    if(!paused&&driving){driving=false;start();}
  }
  draw(0);
}
function updateStand(){
  if(salone.busy)return;
  const s=salone;
  s.busy=true;
  function again(ms){
    if(salone!==s)return;
    if(ms-s.painted<32){requestAnimationFrame(again);return;}
    s.busy=false;renderStand();paintHUD();
    if((s.lift!==+s.lid||s.front!==+s.bonnet)&&s.car!==2)updateStand();
  }
  requestAnimationFrame(again);
}
function shiftStand(row,delta){
  let s=salone;
  s.index=row;
  if(row===0){
    s.car=wrap(s.car+delta,3);
    if(s.car===2){s.lid=s.bonnet=false;s.lift=s.front=0;if(s.detail===2||s.detail===5)setDetail(s,0);}
    if(s.inspection===1&&s.car!==selectedCar)s.inspection=0;
  }
  if(row===1)s.paint=wrap(s.paint+delta,paints.length);
  if(row===2)s.style[s.car]=wrap(s.style[s.car]+delta,s.car===1?3:2);
  if(row===3)s.lighting=wrap(s.lighting+delta,3);
  if(row===4)s.venue=wrap(s.venue+delta,venueNames.length);
  paintHUD();
  if(row!==4)updateStand();
}
function standKey(code){
  let s=salone;
  if(code==='Escape'||code==='Home'){leaveStand(false);return;}
  if(code==='Enter'){leaveStand(true);return;}
  if(code==='KeyP'){
    let prev=s.hidden;
    s.hidden=true;
    try{captureStill(renderStand);}finally{s.hidden=prev;updateStand();}
    return;
  }
  if(code==='KeyH'){s.hidden=!s.hidden;updateStand();return;}
  if(inspectionKey(s,code))return;
  if(code==='KeyA'||code==='KeyD'){
    s.yaw=angle(s.yaw+(code==='KeyD'?.115:-.115));updateStand();return;
  }
  if(code==='Equal'||code==='Minus'){standZoom(code==='Equal'?-1:1);return;}
  if(s.hidden)return;
  if(code==='ArrowUp'||code==='ArrowDown'){
    s.index=wrap(s.index+(code==='ArrowUp'?-1:1),5);
    paintHUD();return;
  }
  if(code==='ArrowLeft'||code==='ArrowRight')shiftStand(s.index,code==='ArrowLeft'?-1:1);
  if(code==='KeyV')shiftStand(0,1);
  if(code==='KeyB')shiftStand(1,1);
  if(code==='KeyL')shiftStand(3,1);
  if(code==='Space')shiftStand(4,1);
}
function standZoom(dir){
  salone.distance=clamp(salone.distance*(dir>0?1.093:.915),salone.detail?1.02:3.16,11.1);updateStand();
}
function standPoint(e,click=false){
  let s=salone,x=e.clientX*W/innerWidth,y=e.clientY*H/innerHeight;
  const item=s.hidden?-1:s.buttons.findIndex(([a,b,w,h])=>x>a&&x<a+w&&y>b&&y<b+h);
  if(click){
    if(item!==-1){s.buttons[item][4](x,y);return;}
    s.grab=true;return;
  }
  if(s.grab&&e.buttons===1){
    s.yaw=angle(s.yaw+e.movementX*.009);
    s.elev=s.detail?clamp(s.elev+e.movementY*.006,-.13,3.21):clamp(s.elev+e.movementY*.011,.365,5.91);
    updateStand();
  }else{
    s.grab=false;
    if(s.hover!==item){s.hover=item;paintHUD();}
  }
}
const venueNames=['Stay here','Costa di Sole','Riviera','Stratos','Ritorno','Drift Club','Breakaway','Flyover','Domino','Spirale 360°','Selva Grande','Prova'];
function standUI(){
  const s=salone;
  document.documentElement.style.cursor=s.hidden?'none':s.hover<0?'grab':'pointer';
  if(s.hidden)return;
  s.buttons=[];
  const x=48,y=H*.5-305,b=327;
  let fade=ui.createLinearGradient(0,0,585,0);
  fade.addColorStop(0,'#080f1afa');fade.addColorStop(.59,'#09101be9');fade.addColorStop(1,'#0b131d00');
  rect(0,0,W,H,fade);
  const dark='#0b1423',gray='#adbacb',warm='#ffb65c';
  const button=(a,t,w,h,f)=>{let hot=s.hover===s.buttons.length;s.buttons.push([a,t,w,h,f]);return hot;};
  function row(i,name,value,t){
    let on=s.index===i,hot=button(x,t,b,45,z=>shiftStand(i,z<x+b*.5?-1:1));
    rect(x,t,b,45,on?'#eeeee91e':hot?'#ffffff23':'#ffffff0b');
    if(on)rect(x,t,3,45,warm);
    label(name,x+14,t+28,12,on?warm:gray,750,'left',false,1.42);
    label('‹',x+152,t+28,19,on?warm:gray,700,'center');
    label(value,x+230,t+28,15,cream,680,'center');
    label('›',x+b-15,t+28,19,on?warm:gray,700,'center');
  }
  logo(x,y+22);
  label('O F F I C I N A    /    I T A L I A',x+1,y+50,11,warm,800,'left',false,.92);
  label(classes[s.car].toUpperCase(),x-1,y+122,55,cream,900,'left',true,1.2);
  const mass=['1,526','1,414','1,729'][s.car],kind=['STRADA   V8','CORSA   V10','TURISMO   V6'][s.car];
  label(kind+'     /     '+mass+' KG',x+1,y+151,12,gray,700,'left',false,1.67);
  row(0,'MODEL','0'+(s.car+1)+'     /     03',y+181);
  row(1,'PAINT',paints[s.paint][0],y+232);
  for(let i=0;i<paints.length;i++){
    let left=x+2+32.84*i,top=y+287,col=paints[i].slice(1).map(z=>round(z*255));
    let hot=button(left,top,27,28,()=>{s.paint=i;shiftStand(1,0);});
    rect(left-1,top-1,28,29,hot||s.paint===i?cream:'#ffffff34');
    rect(left+1,top+1,24,25,'rgb('+col.join(',')+')');
    if(s.paint===i)rect(left-1,top+31,28,3,warm);
  }
  row(2,'LIVERY',paintStyles[s.style[s.car]],y+334);
  row(3,'STUDIO',['Ambra','Glacier','Rosso'][s.lighting],y+385);
  row(4,'DRIVE TO',venueNames[s.venue],y+448);
  let record=s.venue===7?+readSave('flyby',0):s.venue===8?+readSave('domino',0):s.venue===9?+readSave('spirale',0):s.venue===10?jumpBest:recordLengths[s.venue-2];
  let hint=['Apply changes and return to your drive','Coast road  /  Free drive','First jump  /  Hold throttle','Big air  /  The highest ramp','Southbound  /  Speed jump','Figure eight  /  Slide to score','Break through 12 crates','Clear three moving cars','Push the last car as far as you can','Barrel roll  /  Hold full throttle','Forest  /  Natural crest','Offset impact  /  Hold W'][s.venue];
  if(s.venue===5&&driftBest)hint='Best drift    /    '+round(driftBest)+' pts';
  else if(record)hint='Best   /   '+record.toFixed(1)+' m'+(s.venue===7?' clearance':'');
  label(hint,x+1,y+516,13,gray,600);
  const over=button(x,y+541,b,53,()=>leaveStand(true));
  rect(x,y+541,b,53,over?'#ffda8e':warm);
  label(s.venue?'START DRIVE':'APPLY & DRIVE',x+18,y+575,18,dark,900,'left',true,1.4);
  label('ENTER   ›',x+b-17,y+574,13,dark,780,'right',false,.61);
  let back=button(x,y+601,124,31,()=>leaveStand(false));
  label('ESC   /   BACK',x+2,y+622,12,back?warm:gray,720,'left',false,1.1);
  label('↑ ↓   SELECT     ‹ ›   CHANGE',x+b,y+622,11,gray,680,'right',false,.6);
  inspectTools(s,button);
  rect(W-434,H-72,393,38,'#08111ce1');
  label('DRAG   ORBIT      WHEEL   ZOOM      H   HIDE      P   PHOTO',W-238,H-49,11,cream,730,'center',false,.65);
}
