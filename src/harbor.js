'use strict';
// Hand-placed coastal rhythm and planted rows on the slopes. The plantation
// seed is independent of the wild plant stream so landmarks stay put.
function cultivated(q){
  if(q.id===2&&q.t>0&&q.s>108&&q.s<481)return true;
  if(q.id===3&&q.s>93&&q.s<390&&q.d<48)return true;
  if(q.id===8&&q.s>54&&q.s<298&&q.d<53)return true;
  if(q.id===4&&q.s>30&&q.s<239&&q.d<37)return true;
  return false;
}
function gardens(plant){
  let seed=randomSource(37692);
  const range=(a,b)=>mix(a,b,seed());
  function specimen(r,s,t,kind,h,w,fixed=false,value=.95){
    let p=r.point(s,t),q=nearest(p.x,p.z);
    if(q.d<6.3||junction(r.id,s,15))return;
    p.y=fixed?p.y+.178:groundY(p.x,p.z,q);
    if(p.y<.9||(q.d<11&&r.id!==2&&inTown(q.id,q.s)))return;
    if(!fixed&&lots.some(a=>abs(p.x-a.x)<a.r+1&&abs(p.z-a.z)<a.r+1))return;
    if(!fixed&&h>3&&abs(groundY(p.x-1,p.z)-groundY(p.x+1,p.z))+abs(groundY(p.x,p.z-1)-groundY(p.x,p.z+1))>2.2)return;
    plant(p,kind,h,w,value,kind===10?'foliage':h>8?'range':'foliage');
  }
  for(let s of [128,156,182,202,225,247,269,292,317,341,363,389,421,449]){
    let h=range(7.2,11.8),fan=seed()<.24;
    specimen(roads[2],s,8.74,fan?7:6,h,h*(fan?.57:.908),s>174&&s<343,1.09);
    if(s>182&&s<320){
      specimen(roads[2],s+2.86,10.9,11,1.27,1.84,true);
      specimen(roads[2],s+4.57,10.9,11,1.36,2.1,true);
    }
  }
  for(let s=111;s<=329;s+=2.71){
    for(let t=10;t<42;t+=5.91){
      let h=range(1.45,1.95),p=roads[3].point(s,t);
      if(nearest(p.x,p.z).id!==3||s>290&&t>22)continue;
      specimen(roads[3],s,t+range(-.15,.15),10,h,3.04,false,range(.69,.99));
    }
  }
  for(let [r,start,end,kind,step] of [[8,58,292,9,8.4],[4,41,219,8,10.54],[3,139,311,8,11.6]]){
    for(let s=start;s<end;s+=step){
      for(let t=10.6;t<(r===8?50:34);t+=step){
        let sign=r===3?-1:1;
        if(r===8&&s>146&&s<163||r===4&&s>86&&s<100)continue;
        let height=kind===8?range(4,6.89):range(3.2,5.36);
        specimen(roads[r],s+range(-1,1),sign*(t+range(-.68,.68)),kind,height,height*(kind===8?1.32:1.11),false,range(.87,1.04));
      }
    }
  }
  for(let [r,a,b,side] of [[0,57,176,-1],[0,268,402,1],[0,3885,3985,1],[12,27,235,-1],
    [12,76,216,1],[1,105,243,1],[3,111,290,-1],[8,387,520,-1]]){
    for(let s=a;s<b;s+=range(3.1,9.7)){
      if(inTown(r,s))continue;
      let h=range(1.33,2.95);
      specimen(roads[r],s,side*range(7.7,10.4),11,h,h*1.24,false,.93);
    }
  }
}
function harbor(){
  const route=roads[2],sunshade=new Batch(),fixtures=new Batch(),sails=new Batch(),docks=new Batch();
  let wood=rgb(0x986340),iron=rgb(0x22313a),ivory=rgb(0xffeed1),zinc=rgb(0xadb4ba),stone=rgb(0xe8d5bf);
  let blue=rgb(0x19658e),red=rgb(0xbd3a23),aquaPaint=rgb(0x238d8b),creamPaint=rgb(0xf8efe1);
  function canopy(p,k,color){
    let v=(i,r,y)=>offset(p,r*k*cos(i*PI/6),y*k,r*k*sin(i*PI/6));
    let feet=offset(p,0,.045);
    fixtures.beam(feet,v(0,0,2.85),.044*k,wood,7,.026*k);
    fixtures.beam(feet,v(0,0,.14),.29*k,iron,10,.175*k);
    for(let i=0;i<12;i++){
      let tint=i%2?color:ivory;
      sunshade.face(v(i,.08,2.79),v(i+1,.08,2.79),v(i+1,1.55,2.28),v(i,1.55,2.28),tint);
      sunshade.face(v(i,1.55,2.28),v(i+1,1.55,2.28),v(i+1,1.56,2.126),v(i,1.56,2.126),tint);
      fixtures.beam(v(i,.03,2.75),v(i,1.55,2.272),.015,zinc,4);
    }
    fixtures.beam(v(0,0,2.77),v(0,0,2.98),.065*k,iron,7,.04*k);
    for(let sign of [-1,1]){
      let u=sign*.68;
      for(let j=-3;j<=3;j++)fixtures.box(p,.66,.038,.106,wood,u,.47,j*.114);
      for(let t of [-.278,.278]){
        fixtures.box(p,.06,.58,.052,iron,u+t,.274,-.32);
        fixtures.box(p,.06,.58,.052,iron,u+t,.274,.32);
      }
      fixtures.box(p,.738,.31,.048,wood,u,.714,-.331);
      solid(p.x+u*cos(p.h),p.z+u*sin(p.h),.358,'wood',p.y-.26,p.y+.8);
    }
    occlude(p.x,p.z,2.55,.45);
  }
  for(let [s,col] of [[187,blue],[195,blue],[228,red],[235,red],[276,aquaPaint],[285,aquaPaint],[306,blue],[328,blue]]){
    let p=route.point(s,9.24,.159);
    canopy(p,1,col);
  }
  for(let side of [-1,1])for(let s=189;s<=336;s+=18){
    let p=route.point(s,side*6.94),v=(x,y,z)=>offset(p,x,y,z);
    if(side===1){
      fixtures.beam(v(0,-.04,0),v(0,4.7,0),.081,iron,7,.043);
      fixtures.beam(v(0,.08,0),v(0,.68,0),.17,iron,7,.112);
      fixtures.beam(v(0,3.69,0),v(.15,4.49,0),.056,iron,7);
      fixtures.beam(v(.15,4.49,0),v(.55,4.81,0),.046,iron,7);
      fixtures.beam(v(.55,4.81,0),v(1.17,4.81,0),.046,iron,7);
      fixtures.beam(v(1.17,4.81,0),v(1.17,4.45,0),.044,iron,6);
      fixtures.beam(v(1.17,4.53,0),v(1.17,4.69,0),.29,iron,10,.09);
      sails.beam(v(1.17,4.46,0),v(1.17,4.54,0),.17,[1.1,.91,.64],8,.213);
      solid(p.x,p.z,.096,'steel',p.y,p.y+4.65);
    }
    let a=side===1?p:route.point(s,-7.22);
    if(side<0){
      for(let sign of [-1,1])fixtures.box(a,1.44,.094,.826,wood,0,.19+.47*(sign===1),0);
      for(let i=0;i<8;i++)fixtures.box(a,.153,.49,.763,wood,i*.174-.617,.463,0);
      for(let offsetX of [-.44,0,.44]){
        bedPlants.push(offset(a,offsetX,.68,0));
      }
      solid(a.x,a.z,.51,'wood',a.y-.1,a.y+.79);
      occlude(a.x,a.z,1.56,.33);
    }
  }
  // Narrow piers with piles, mooring cleats, retaining block and ladders.
  let rnd=randomSource(481);
  for(let [z,end] of [[472,234],[418,218],[360,223]]){
    let x0=coast(z)-4;
    let p={x:x0,y:.81,z,h:0};
    for(let x=0;x<end-x0;x+=2.24){
      let tint=gain(wood,.83+.29*rnd());
      docks.box(p,2.228,.28,3.46,tint,x,0,0);
      if(round(x/2.24)%3===0)for(let d of [-1,1]){
        let v=(X,y,Z)=>offset(p,x+X,y,d*Z);
        docks.beam(v(0,-5,1.54),v(0,.83,1.54),.174,wood,9,.15);
        docks.beam(v(0,.72,1.54),v(0,.85,1.54),.165,ivory,9);
        docks.beam(v(-.21,.43,1.53),v(.21,.43,1.53),.045,iron,6);
      }
    }
    let a=offset(p,-1,0,-1.61),b=offset(p,-1,0,1.61);
    segmentObstacle(a,b,.09,'wood',-.3,1.23);
  }
  // Fixed hulls with a coloured gunwale, cabin, stays and an inclined sail.
  for(let [x,z,k,col] of [[197,464,.89,red],[220,479,1.08,blue],[198,409,.8,aquaPaint],
    [208,425,.9,red],[201,352,.82,blue],[215,367,1.23,ivory],[212,517,.71,aquaPaint]]){
    let p={x,y:.12,z,h:PI*.49+rnd()*.22};
    function v(u,y,t){return offset(p,u*k,y*k,t*k);}
    for(let side of [-1,1]){
      let profile=[[-5.44,0,1.48],[-3.22,1.26,1.149],[.1,1.76,1.091],[3.18,1.61,1.06],[4.01,1.43,1.22]];
      for(let i=1;i<profile.length;i++){
        let [z,w,h]=profile[i-1],[Z,W,H]=profile[i];
        for(let [pad,y,Pad,Y,tone] of [[.76,-1.47,.99,-.295,creamPaint],[.99,-.295,1,-.1,col],[1,-.1,1.03,0,ivory]]){
          docks.face(v(side*w*pad,h+y,z),v(side*W*pad,H+y,Z),v(side*W*Pad,H+Y,Z),v(side*w*Pad,h+Y,z),tone);
        }
        docks.face(v(0,h,z),v(side*w,h,z),v(side*W,H,Z),v(0,H,Z),wood);
      }
      docks.box(p,.087*k,.51*k,2.87*k,ivory,side*.96*k,1.36*k,.69*k);
      docks.box(p,.089*k,.41*k,2.64*k,iron,side*.958*k,1.8*k,.73*k);
      docks.beam(v(.03,10.5,-.7),v(side*1.48,1.37,1.3),.019,zinc,4);
      docks.beam(v(0,10.43,-.7),v(0,1.56,side>0?-5.41:3.92),.017,zinc,4);
    }
    docks.box(p,2.04*k,.14*k,3.43*k,creamPaint,0,2.03*k,.68*k);
    docks.beam(v(0,1.27,-.73),v(0,11.34,-.73),.065*k,zinc,7,.038*k);
    docks.beam(v(0,2.73,-.73),v(0,2.79,3.92),.065*k,zinc,7);
    sails.face(v(0,2.81,-.69),v(.31,2.85,3.8),v(.30,7.18,1.41),v(0,11.1,-.69),rgb(0xf6eedc));
    sails.face(v(0,5.38,-.683),v(.284,5.47,2.31),v(.29,5.94,2.06),v(0,5.82,-.683),col);
    docks.face(v(-1.38,-.12,4),v(1.38,-.12,4),v(1.38,1.27,4),v(-1.38,1.27,4),creamPaint);
  }
  docks.mesh('flat',scene,'range',true).layers.enable(3);
  sails.mesh('sail',scene,'range').layers.enable(3);
  fixtures.mesh('flat',scene,'detail',true);
  sunshade.mesh('flat',scene,'foliage',true);
}
