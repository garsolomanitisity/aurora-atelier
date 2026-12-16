'use strict';
// Prova • offset steel stop and calibrated run-up, along the east perimeter.
// Reachable from the apron. No invisible collision volume or scripted contact.
const prova={u:62.11,start:-126,stop:41,x:60.898};
function provaInk(g,line,type,stripe){
  const {u,start,stop}=prova;
  const rust='#fd5526',silver='#dbecf0',slate='#162133';
  stripe(u,-(stop+start)*.5,5.19,stop-start+6,slate+'a8');
  for(let d of [-1,1]){
    stripe(u+d*2.49,-(stop+start)*.5,.22,stop-start+6,silver);
    for(let x=0;x<16;x++){
      const y=x*10-stop;
      stripe(u+d*2.17,y,.53,.48,x%5?silver:rust);
      for(let i=1;i<=4;i++)stripe(u+d*2.294,y+i*2,.25,.23,silver);
    }
  }
  for(let i=0;i<8;i++){
    const y=-stop+i*20+10;
    line([[u-1.26,y+2.1],[u,y-.23],[u+1.26,y+2.1]],rust,.76);
    type(String(10+i*20),u,y+6,3.8,2.45,silver);
  }
  type('PROVA',u,-start-4.5,5.2,4.14,silver);
  for(let i=0;i<10;i++)for(let j=0;j<2;j++)
    stripe(u-2.25+i*.5,-stop+3+j*.81,.5,.81,(i+j)%2?slate:silver);
}
function buildProva(b,l){
  const {x,stop:v,u}=prova,p=runway(x,v);
  const ink=rgb(0x18202d),brass=rgb(0xeca224),enamel=rgb(0xe9e4d7),red=rgb(0xe34218),steel=rgb(0x5c646e);
  segmentObstacle(offset(p,-.689),offset(p,.689),.371,'steel',field.y-.13,field.y+1.78);
  b.box(p,2.057,1.626,.69,ink,0,.821);
  b.box(p,2.154,.217,.795,steel,0,.118);
  for(let i=-2;i<=2;i++){
    b.box(p,.389,1.311,.048,i%2?brass:ink,i*.4,.802,.362);
    b.box(p,.39,1.309,.043,i%2?brass:ink,i*.4,.802,-.363);
  }
  for(let j=0;j<10;j++)for(let k=0;k<2;k++){
    b.box(p,.208,.116,.789,(j+k)%2?ink:enamel,j*.208-.936,1.504+.118*k);
  }
  for(let s of [-1,1]){
    b.box(p,.106,1.689,.807,steel,s*1.006,.845);
    b.box(p,.16,.14,.255,ink,s*.918,1.725);
    l.box(p,.134,.17,.204,rgb(0xff5327,1.34),s*.918,1.832);
    for(let j=0;j<5;j++){
      let y=.264+.223*j;
      b.beam(offset(p,s*1.002,y,.399),offset(p,s*1.002,y,.437),.026,ink,6);
    }
    for(let i=0;i<16;i++){
      const q=runway(u+s*2.426,v-10*i);
      l.box(q,.135,.023,.791,i<4?red:enamel,0,.018);
    }
  }
  occlude(p.x,p.z,2.34,.734);
}
function tickProva(c,s){
  if(c.launchId!==8||s.prova)return;
  const v=alongRun(c.x,c.z);
  if(abs(crossRun(c.x,c.z)-prova.u)>10)return;
  if(!s.prova&&c.strike?.kind==='steel'&&abs(v-prova.stop)<5)
    s.prova={at:simTime,kmh:round(3.6*(s.entry||c.strike.force)),closing:round(3.6*c.strike.force)};
  if(!s.prova&&v<prova.stop-2.4)s.entry=c.speed;
}
function provaLabel(c,s,u,v){
  if(c.launchId!==8||abs(u-prova.u)>12||!c.q.strip)return false;
  if(s.prova){
    if(simTime>s.prova.at+10)return false;
    const n=(c.damageMask||0).toString(2).split('1').length-1;
    sportBanner('PROVA   /   '+s.prova.kmh+' KM/H','IMPACT    ·    '+(n?n+' FITTING'+(n===1?'':'S')+' RELEASED':'BODY CONTACT'),amber,1);
    label('ENTER   HIGHLIGHT     /     K   REPAIR     /     R   AGAIN',W*.5,H-40,12,cream,850,'center',false,1.24);
  }else if(v<prova.stop-1){
    const metres=max(0,round(prova.stop-v-2.65));
    sportBanner('PROVA   /   OFFSET IMPACT',metres+' m    ·    HOLD W    ·    STEER TO MISS',amber,1-metres/167);
  }else if(v<prova.stop+34)sportBanner('PROVA   /   CLEAR','MISSED THE STOP    ·    R    RETRY',aqua,1);
  else return false;
  return true;
}
