'use strict';
let showMap=false,stopIndex=0,pinStop=null,travelConfirm=false;
let atlasImage,mapAim=null,atlasTargets=[],mapListFirst=0;
const stops=[
  ['Costa di Sole',15,0,'Coastal overlook'],
  ['Porto Rosa',254,0,'Village cafés'],
  ['Viadotto Azzurro',645,0,'Sea bridge'],
  ['Capo del Vento',1172,0,'Tunnel approach'],
  ['Monte Stella',1968,0,'Mountain climb'],
  ['Bosco Alto',2852,0,'Pine forest'],
  ['Valle Verde',3530,0,'Valley bends'],
  ['San Pietro',4031,0,'Old town'],
  ['Passo della Luce',162,1,'Mountain village'],
  ['Marina d’Oro',194,2,'Harbour promenade'],
  ['Strada del Vino',251,3,'Vineyards'],
  ['Santo Olivo',125,4,'Olive terraces'],
  ['Colle Verde',90,5,'Country lane'],
  ['Cima Celeste',639,6,'Alpine lookout'],
  ['Pietra Rossa',208,7,'Gravel switchbacks'],
  ['Gola degli Aranci',188,8,'Orange groves'],
  ['Le Fonti',187,9,'Spring trail'],
  ['Selva Grande',669,10,'Forest gravel'],
  ['Poggio Alto',108,11,'Ridge trail'],
  ['Via delle Rose',123,12,'Garden road'],
  ['Salto della Selva',791,10,'Forest jump · accelerate'],
  ['Salto delle Fonti',106,9,'Spring jump · accelerate'],
  ['Volare',field.start,field.id,'Jump park  /  Hold W to fly'],
  ['Pista Nord',field.start+174,field.id,'Runway  /  North exit']
].map(([name,s,id,hint])=>({name,s,id,hint,p:roads[id].point(s,1.25)}));
function mapStop(){return pinStop||stops[stopIndex];}
function selectStop(i,pin=null){
  stopIndex=wrap(i,stops.length);pinStop=pin;travelConfirm=false;
  let a=mapStop();
  previewRoute=routeFrom(network.solve(a),player);
  mapListFirst=clamp(mapListFirst,0,max(0,stops.length-9));
  if(stopIndex<mapListFirst||stopIndex>=mapListFirst+9)
    mapListFirst=clamp(stopIndex-4,0,stops.length-9);
}
function openMap(){
  if(event){say('The map opens in free drive');return;}
  pause();showMap=true;tourPage=false;covered.flush();
  let best=Infinity,i0=0;
  stops.forEach(({p},i)=>{
    let d=hypot(player.x-p.x,player.z-p.z);
    if(d<best){best=d;i0=i;}
  });
  let aim=gps?.tree.destination;
  mapListFirst=0;
  if(aim&&stops.includes(aim))selectStop(stops.indexOf(aim));
  else selectStop(i0,aim||null);
  if(trip)selectTrip(trip.id);
  paintHUD();
}
function setRoute(){
  if(tourPage){beginTrip(tripIndex);start();return;}
  cancelDirections();
  let stop=mapStop();
  gps=previewRoute;
  showMap=false;say('GPS   /   '+stop.name);start();
}
function lineUpJump(){
  let p=roads[10].point(894,1.87);
  Object.assign(player,vehicle(791,1.92,10));
  player.h=atan2(p.x-player.x,player.z-p.z);
}
function jumpStart(){
  if(event)return;
  showMap=true;pinStop=null;travel(20);
}
function travel(index=stopIndex){
  if(event||!showMap)return;
  let a=pinStop||stops[index];
  Object.assign(player,vehicle(a.s,1.25,a.id));
  if(a===stops[20])lineUpJump();
  if(a===stops[22])Object.assign(player,lineup(0));
  player.spec=selectedCar;look=player.h;
  shadowAt.x=1e6;probePos.x=1e6;
  showMap=travelConfirm=false;cancelDirections();
  clearSkids();clearHistory();clearDriveway(player);say(a.name);start();
}
function mapCommand(code){
  if(code==='Escape'||code==='Tab'){showMap=false;start();return;}
  if(code==='KeyE'){flipAtlas();return;}
  if(code==='Backspace'||code==='Delete'){cancelDirections(true);showMap=false;start();return;}
  if(tourPage&&code==='KeyT')return;
  if(code==='KeyT'){
    if(travelConfirm){travel();return;}
    travelConfirm=true;paintHUD();return;
  }
  if(code==='Enter'||code==='Space'){setRoute();return;}
  if(code==='ArrowUp'||code==='KeyW')tripStep(-1);
  if(code==='ArrowDown'||code==='KeyS')tripStep(1);
  if(code==='ArrowLeft'||code==='PageUp')tripStep(tourPage?-1:-9);
  if(code==='ArrowRight'||code==='PageDown')tripStep(tourPage?1:9);
  paintHUD();
}
function atlasFrame(){
  return {x:W/2-142,y:H/2-248,w:682,h:502,k:.232,cx:W/2+191,cy:H/2+4};
}
function mapClick(x,y){
  for(let [X,Y,w,h,i] of atlasTargets){
    if(x>=X&&x<=X+w&&y>=Y&&y<=Y+h){
      if(typeof i==='string')mapCommand(i);
      else if(tourPage){if(i===tripIndex)setRoute();else{selectTrip(i);paintHUD();}}
      else if(stopIndex===i&&!pinStop)setRoute();
      else {selectStop(i);paintHUD();}
      return;
    }
  }
  let f=atlasFrame();
  if(x<f.x||y<f.y||x>f.x+f.w||y>f.y+f.h)return;
  tourPage=false;
  let best=15,mark=-1;
  stops.forEach(({p},i)=>{
    let d=hypot(x-f.cx-(p.x+283)*f.k,y-f.cy-p.z*f.k);
    if(d<best){best=d;mark=i;}
  });
  if(mark>=0)selectStop(mark);
  else{
    let p=network.nodes[network.near({x:(x-f.cx)/f.k-283,z:(y-f.cy)/f.k})];
    selectStop(stopIndex,{name:area(p),id:p.id,s:p.s,hint:'Custom road pin',p});
  }
  paintHUD();
}
function buildRelief(f){
  let cv=document.createElement('canvas');
  cv.width=f.w;cv.height=f.h;
  let g=cv.getContext('2d'),data=g.createImageData(f.w,f.h);
  function height(x,z){
    if(x>260)return -35;
    if(x<-928||abs(z)>987){let t=smooth(max((-x-928)/114,(abs(z)-987)/89));let Y=189+111*noise(x*.007,z*.007)+40*noise(x*.024,z*.024);if(!groundSamples.has(key(x,z,96))||t===1)return min(Y,(coast(z)-x)*.97);return mix(groundY(x,z,null),min(Y,(coast(z)-x)*.97),t);}
    if(!groundSamples.has(key(x,z,96)))return -35;
    return groundY(x,z,null);
  }
  for(let j=0;j<f.h;j++)for(let i=0;i<f.w;i++){
    let x=(f.x+i-f.cx)/f.k-283,z=(f.y+j-f.cy)/f.k;
    let elev=height(x,z),k=(i+j*f.w)*4;
    let shade=clamp((elev-height(x+5,z+6))*.054,-.24,.21);
    let high=smooth((elev-55)/179);
    let pattern=(abs(wrap(elev+11,22)-11)<1.15?-.065:0);
    let sea=smooth((coast(z)-x+112)/138);
    if(elev>0){
      let gain=1+shade+pattern;
      data.data[k]=(44+65*high)*gain;
      data.data[k+1]=(86+18*high)*gain;
      data.data[k+2]=(71+26*high)*gain;
    }else{
      data.data[k]=15+28*sea;
      data.data[k+1]=39+66*sea;
      data.data[k+2]=56+79*sea;
    }
    let fall=1-.47*smooth((abs(i/f.w-.5)-.191)/.309)-.18*smooth((abs(j/f.h-.5)-.41)/.09);
    data.data[k]*=fall;data.data[k+1]*=fall;data.data[k+2]*=fall;
    data.data[k+3]=255;
  }
  g.putImageData(data,0,0);return cv;
}
function atlasDraw(){
  let f=atlasFrame();
  if(!atlasImage)atlasImage=buildRelief(f);
  ui.save();ui.beginPath();ui.rect(f.x,f.y,f.w,f.h);ui.clip();
  ui.drawImage(atlasImage,f.x,f.y);
  ui.save();ui.translate(f.cx,f.cy);ui.scale(f.k,f.k);ui.translate(283,0);
  ui.lineWidth=2;ui.strokeStyle='#d3eff70f';
  for(let i=-8;i<6;i++)for(let j=-5;j<5;j++)ui.strokeRect(i*250,j*250,250,250);
  ui.lineCap='round';ui.lineJoin='round';
  for(let border of [true,false])for(let r of roads){
    ui.lineWidth=border?(r.dirt?14:19):(r.dirt?7:11);
    ui.strokeStyle=border?'#102532':r.dirt?'#ddac7d':r.id===1?'#bae4db':'#fff5e4';
    if(r.dirt&&!border)ui.setLineDash([12,15]);
    ui.beginPath();for(let p of r.pts)ui.lineTo(p.x,p.z);
    ui.stroke();ui.setLineDash([]);
  }
  fieldMap();covered.stroke(ui);
  if(tourPage)tripLines();
  else routeStroke(ui,previewRoute,14);
  ui.restore();
  let x=p=>f.cx+(p.x+283)*f.k,y=p=>f.cy+p.z*f.k;
  for(let [name,X,Y] of [['CIMA CELESTE',88,53],['SELVA GRANDE',82,259],['VALLE VERDE',117,383],['PORTO ROSA',501,380],['CAPO DEL VENTO',506,168]]){
    label(name,f.x+X,f.y+Y,10,'#fef6e6c9',700,'center',false,1.68);
  }
  ui.save();ui.translate(f.x+549,f.y+259);ui.rotate(-.32);
  label('M A R E    D I    L U C E',0,0,12,'#9dcee09c',500,'center',true,1.62);
  ui.restore();
  if(tourPage)tripPins(x,y);
  else stops.forEach(({p},i)=>{
    let chosen=!pinStop&&stopIndex===i;
    disk(x(p),y(p),chosen?13:9.6,chosen?amber:'#0e2132',chosen?'#fff2c4':'#fdf3d6ad',1.36);
    label(i+1,x(p),y(p)+3.6,chosen?12:9.3,chosen?inkBlue:cream,800,'center');
  });
  if(!tourPage&&pinStop){
    let p=pinStop.p;
    disk(x(p),y(p),11,amber,cream,2);
    disk(x(p),y(p),4,inkBlue);
  }
  const occupied=tourPage?excursions[tripIndex].points.some(a=>hypot(player.x-a.p.x,player.z-a.p.z)<85):false;
  ui.translate(x(player),y(player));ui.rotate(player.h);
  if(occupied){disk(0,0,17,'',aqua,1.7);ui.translate(0,-23);ui.scale(.7,.7);}
  poly([[0,-15],[8.5,10],[0,5],[-8.5,10]],aqua,inkBlue,2.6);
  ui.restore();
  label('N',f.x+640,f.y+33,12,cream,800,'center');
  poly([[f.x+640,f.y+41],[f.x+635,f.y+57],[f.x+640,f.y+54],[f.x+645,f.y+57]],cream);
  let X=f.x+f.w-112,Y=f.y+f.h-24;
  rect(X,Y,250*f.k,2,cream);rect(X,Y-3,2,5,cream);rect(X+250*f.k,Y-3,2,5,cream);
  label('250 m',X+125*f.k,Y-9,10,cream,700,'center');
}

function mapMenu(){
  let x=W*.5-552,y=H*.5-322,a=mapStop();
  rect(0,0,W,H,'#061021bc');rect(x,y,1104,644,'#0c1b2afc');
  logo(x+29,y+46);
  label('COAST MAP',x+261,y+43,13,amber,800,'left',false,2);
  label((networkLength/1000).toFixed(2)+' KM     /     '+roads.length+' ROADS',x+425,y+43,12,cream,700,'left',false,1.5);
  label(covered.percent()+'%   EXPLORED',x+1071,y+42,13,aqua,800,'right',false,1.7);
  rect(x+25,y+64,1052,1,'#b7cfde2e');
  atlasDraw();atlasTargets=[];
  if(tourPage)drawTripMenu(x,y);
  else{
  label('DESTINATIONS',x+32,y+96,11,amber,800,'left',false,2.4);
  label((stopIndex+1)+' / '+stops.length+'   ↑ ↓',x+380,y+96,12,cream,700,'right',false,.7);
  for(let row=0;row<9;row++){
    let i=mapListFirst+row,s=stops[i],X=x+26,Y=y+111+row*39,active=!pinStop&&stopIndex===i;
    rect(X,Y,350,36,active?amber:'#ffffff07');
    atlasTargets.push([X,Y,350,36,i]);
    label(String(i+1).padStart(2,'0'),X+13,Y+24,14,active?inkBlue:amber,700,'left',true);
    label(s.name,X+55,Y+24,16,active?inkBlue:cream,active?800:600);
    if(dirtRoad(s.id))label('GRAVEL',X+336,Y+23,9,active?inkBlue:'#ecc188',700,'right',false,1.02);
  }
  rect(x+27,y+479,348,1,'#ffffff27');
  label(a.name,x+29,y+514,23,cream,800,'left',true);
  label(formatDistance(previewRoute.metres),x+377,y+513,15,amber,800,'right');
  label(a.hint+'     /     '+round(a.p.y)+' m elevation',x+30,y+543,13,aqua,600);
  label('Click any road to set a custom pin',x+30,y+569,12,'#adc2ce',500);
  }
  function button(X,w,text,code,tint,ink){
    rect(x+X,y+593,w,34,tint);
    atlasTargets.push([x+X,y+593,w,34,code]);
    label(text,x+X+w*.5,y+615,12,ink,800,'center',false,.71);
  }
  button(26,212,tourPage?(trip?.id===tripIndex?'ENTER    /    CONTINUE':'ENTER    /    BEGIN TRIP'):'ENTER    /    SET GPS','Enter',amber,inkBlue);
  button(248,195,tourPage?'E    /    DESTINATIONS':'E    /    ROAD TRIPS','KeyE',aqua,inkBlue);
  if(!tourPage)button(453,201,travelConfirm?'T AGAIN    /    CONFIRM':'T    /    FAST TRAVEL','KeyT',travelConfirm?'#df7238':'#243444',cream);
  button(tourPage?453:664,tourPage?440:229,trip?'BACKSPACE    /    END TRIP':'BACKSPACE    /    CLEAR GPS','Backspace','#243444',cream);
  button(903,178,'ESC    /    EXIT MAP','Escape','#243444',cream);
}
