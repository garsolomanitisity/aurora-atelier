'use strict';
// Tours keep the current world, driving conditions and car. They measure
// time between successive landmarks, with complete freedom between them.
const excursions=[
  ['Mare aperto','Marina and sea bridge',[0,9,2,3]],
  ['Vendemmia','From the vines to the valley',[1,10,12,6]],
  ['Alta strada','Tunnel to the high pass',[2,3,13,5]],
  ['Terra bruna','Forest trails and olive groves',[5,18,17,11]],
  ['Sentiero rosso','Gravel and orange groves',[8,16,15,14,17]],
  ['Giro di Luce','The grand tour',[7,19,9,10,16,15,14,13,3,2,1,0]],
  ['Coppa Volare','Old town via the runway',[7,22,23,9,2]]
].map(([name,hint,order],id)=>({name,hint,id,points:order.map(i=>stops[i])}));
let tourPage=false,tripIndex=0,trip=null,tripResult=null,approach=null;
function prepareTrip(t){
  if(t.legs)return;
  t.legs=[];t.length=0;
  for(let i=1;i<t.points.length;i++){
    let prev=t.points[i-1],r=routeFrom(network.solve(t.points[i]),prev.p);
    t.legs.push(r);t.length+=r.metres;
    // Only paths and distances are needed on the map.
    r.tree={destination:t.points[i]};
  }
}
function selectTrip(index){
  travelConfirm=false;tourPage=true;
  tripIndex=wrap(index,excursions.length);
  let t=excursions[tripIndex];
  prepareTrip(t);
  approach=routeFrom(network.solve(t.points[0]),player);
}
function flipAtlas(){
  if(!tourPage)selectTrip(trip?.id??tripIndex);
  else tourPage=false;
  paintHUD();
}
function beginTrip(index){
  let t=excursions[index];
  if(trip?.id!==index){
    trip={id:index,t,n:0,started:null,penalty:0,best:readSave('trip2-'+index,null)};
    tripResult=null;
    gps=routeFrom(network.solve(t.points[0]),player);
    say('Drive to '+t.points[0].name);
  }
  showMap=tourPage=false;
}
function advanceTrip(c,now){
  if(!trip||event)return;
  let {t,n,id,best}=trip,p=t.points[n].p;
  if((c.x-p.x)**2+(c.z-p.z)**2>11.65**2||abs(c.y-p.y)>4.2||c.wet)return;
  if(!n){trip.started=now;say(t.name+'   /   Go',1.62);}
  else if(n+1<t.points.length)say(t.points[n].name+'   /   '+stamp(now-trip.started+trip.penalty),1.76);
  if(++trip.n===t.points.length){
    let time=now-trip.started+trip.penalty,record=!(best>0)||time<best;
    if(record)save('trip2-'+id,time);
    tripResult={name:t.name,record,time,best:record?time:best,until:now+7};
    trip=gps=null;
    return;
  }
  gps=routeFrom(network.solve(t.points[trip.n]),c);
}
function cancelDirections(notify=false){
  gps=trip=tripResult=null;
  if(notify)say('Route cleared');
}
function tripStep(delta){
  if(tourPage)selectTrip(tripIndex+delta);
  else selectStop(stopIndex+delta);
}
function drawTripMenu(x,y){
  let t=excursions[tripIndex];
  label('ROAD TRIPS',x+32,y+96,11,amber,800,'left',false,2.4);
  label((tripIndex+1)+' / '+excursions.length+'   ↑ ↓',x+380,y+96,12,cream,700,'right',false,.7);
  for(let i=0;i<excursions.length;i++){
    let a=excursions[i],X=x+26,Y=y+111+i*44,active=i===tripIndex;
    let best=readSave('trip2-'+i,null);
    rect(X,Y,350,42,active?amber:'#ffffff07');
    atlasTargets.push([X,Y,350,42,i]);
    label(String(i+1).padStart(2,'0'),X+13,Y+26,14,active?inkBlue:amber,700,'left',true);
    label(a.name,X+52,Y+18,16,active?inkBlue:cream,active?800:600);
    label(a.hint,X+52,Y+35,11,active?'#46301b':'#b1c8d4',600);
    label(trip?.id===i?'LIVE':best?stamp(best):a.points.length+' STOPS',X+336,Y+25,11,active?inkBlue:aqua,800,'right',false,.4);
  }
  label('START',x+29,y+449,11,aqua,700,'left',false,1);
  label('FINISH',x+29,y+476,11,aqua,700,'left',false,1);
  label(t.points[0].name,x+111,y+449,16,cream,700);
  label(t.points[t.points.length-1].name,x+111,y+476,16,cream,700);
  rect(x+27,y+492,348,1,'#ffffff27');
  label(formatDistance(t.length),x+29,y+528,24,cream,800,'left',true);
  label(formatDistance(approach.metres)+' to start',x+377,y+527,14,amber,700,'right');
  label('Take any route between numbered stops.',x+30,y+553,13,cream,600);
  label('The clock starts at stop 1. Recovery adds 5 s.',x+30,y+574,12,'#adc2ce',500);
}
function tripLines(){
  let t=excursions[tripIndex];
  if(approach.metres>15){
    ui.strokeStyle=aqua;ui.lineWidth=9;ui.setLineDash([17,16]);
    ui.stroke(approach.path);ui.setLineDash([]);
  }
  for(let leg of t.legs)routeStroke(ui,leg,14);
}
function tripPins(x,y){
  let points=excursions[tripIndex].points;
  for(let i=0;i<points.length;i++){
    let p=points[i].p;
    let color=i===0?aqua:i===points.length-1?cream:amber;
    disk(x(p),y(p),12.3,color,inkBlue,1.9);
    label(i+1,x(p),y(p)+4.4,12,inkBlue,800,'center');
  }
}
function tripPanel(c){
  let x=driverView?52:W-236,y=79;
  if(!trip){
    if(tripResult&&tripResult.until>simTime){
      let r=tripResult;
      rect(x-21,y,223,89,'#081525ef');rect(x-21,y,4,89,aqua);
      label(r.name.toUpperCase(),x-4,y+21,12,cream,800,'left',false,1.23);
      label(stamp(r.time),x-5,y+52,26,amber,800,'left',true);
      label(r.record?'PERSONAL BEST':'BEST     '+stamp(r.best),x-4,y+74,12,aqua,700,'left',false,1.28);
    }
    return;
  }
  let {n,t,started,penalty}=trip,a=t.points[n],p=a.p;
  rect(x-17,y,219,64,'#081525db');rect(x-17,y,3,64,amber);
  label(t.name.toUpperCase(),x-2,y+19,11,aqua,700,'left',false,1.08);
  label(n?stamp(simTime-started+penalty):'TO START',x+189,y+19,12,cream,700,'right',true);
  label((n+1)+' / '+t.points.length+'    '+a.name,x-2,y+38,14,cream,700);
  label(formatDistance(gps.metres),x-2,y+55,12,amber,800);
  if(trip.best>0)label('PB   '+stamp(trip.best),x+188,y+55,11,aqua,700,'right');
  let d=hypot(c.x-p.x,c.z-p.z);
  if(d<148&&d>10){
    let pt=V(p.x,p.y+3.9,p.z).project(camera);
    let sx=(pt.x+1)*W*.5,sy=(1-pt.y)*H*.5;
    if(pt.z<1&&pt.z>0&&sx>27&&sx<W-27&&sy>112&&sy<H*.68&&!(sx>x-47&&sx<x+224&&sy<171)){
      let tint=n?amber:aqua;
      disk(sx,sy-21,14,inkBlue,tint,2);
      poly([[sx-6,sy-3],[sx,sy+4],[sx+6,sy-3]],tint);
      label(n+1,sx,sy-16,13,cream,800,'center');
    }
  }
}
