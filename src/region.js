'use strict';
// New roads are attached by station, not by hand-matching endpoints.
// The two exits of each road are shared by the map, collision and navigation.
// Volare is an old coastal airfield. Coordinates are metres across and
// down the runway. All launch surfaces share their profile with the mesh.
const field={x:129,z:839,y:30,h:.194,width:72,length:152,id:13};
const fieldSin=Math.sin(field.h),fieldCos=Math.cos(field.h);
function stageDistance(j){return j===flights[1]?123:103;}
const flights=[
  {name:'Riviera',u:0,v:-14,sign:1,width:7.35,grade:.283,deck:21,col:0xff6a24,medals:[38,53,61]},
  {name:'Stratos',u:25,v:-27,sign:1,width:7.65,grade:.388,deck:24,col:0xffb420,medals:[62,75,88]},
  {name:'Ritorno',u:50,v:22,sign:-1,width:6.5,grade:.225,deck:18,col:0x17d7ca,medals:[28,39,48]}
];
function runway(u,v,y=0){
  return {x:field.x+fieldCos*u+fieldSin*v,z:field.z+fieldSin*u-fieldCos*v,
    y:field.y+y,h:field.h};
}
function crossRun(x,z){return (x-field.x)*fieldCos+(z-field.z)*fieldSin;}
function alongRun(x,z){return (x-field.x)*fieldSin-(z-field.z)*fieldCos;}
function fieldEdge(x,z){
  return max(abs(crossRun(x,z))-field.width,abs(alongRun(x,z))-field.length);
}
function inField(x,z,b=0){return x>15-b&&x<238+b&&z>662-b&&z<1016+b&&fieldEdge(x,z)<=b;}
// A constant-curvature entry loads the front axle gradually. The last eight
// metres have a constant tangent so launch velocity depends on the approach.
function lipHeight(j,d){
  const l=j.deck-8,z=d+j.deck,top=(8+.5*l)*j.grade;
  if(z<=0||d>=12)return 0;
  if(d<=0)return (z<l?.5*z*z/l:z-.5*l)*j.grade;
  if(d<1.6)return top-d*d*top/(2*1.6*10.4);
  if(d<10.4)return top*(1-(d-.8)/10.4);
  return top*(12-d)**2/(2*1.6*10.4);
}
// Left half of the Stratos board. A second skewed lip under one
// wheel track imparts roll through the suspension.
const spiral={u:20.5,start:8,rise:1.24};
function spiralStart(spec){return spec===1?123:spec===0?136:143;}
function spiralProfile(u,d){
  if(d<=-spiral.start||d>=6||u<17.35||u>22.18)return 0;
  const across=clamp((spiral.u+1.34-u)/2.68)*clamp((u-17.35)/1.39);
  return spiral.rise*across*(d<0?(1+d/spiral.start)**2:1-smooth(d/6));
}
function rampProfile(j,u,v){
  const d=(v-j.v)*j.sign;
  return lipHeight(j,d)*clamp(1-max(0,abs(u-j.u)-j.width)/5)+(j===flights[1]?spiralProfile(u,d):0);
}
function deckHeight(x,z){
  const u=crossRun(x,z),v=alongRun(x,z);
  if(v>43||v< -52||u< -15||u>64)return field.y;
  return field.y+max(rampProfile(flights[0],u,v),rampProfile(flights[1],u,v),rampProfile(flights[2],u,v));
}
function layRoads(roads, turns){
  spur.parents=[0,0];
  main.name='Costa di Sole';spur.name='Passo della Luce';
  main.junctions=[];spur.junctions=[];
  for(let [s,t] of [[crossA,0],[crossB,spur.length]]) join(0,s,1,t);
  function join(a,s,b,t){
    turns.push({a,s,b,t,x:roads[a].point(s).x,z:roads[a].point(s).z});
    roads[a].junctions.push(s);roads[b].junctions.push(t);
  }
  function attachment([id,s,z]){
    if(z!==undefined)s=nearest(s,z,id).s;
    let p=roads[id].point(s);
    return {id,s,node:[p.x,p.z,p.y]};
  }
  function road(name,start,points,end,dirt=false){
    let a=attachment(start),b=attachment(end);
    let id=roads.length,r=makeRoad([a.node,...points,b.node],false,id);
    r.junctions=[];r.name=name;r.dirt=dirt;r.parents=[a.id,b.id];
    roads.push(r);
    join(a.id,a.s,id,0);join(b.id,b.s,id,r.length);
    return r;
  }
  // The shore drops from the old hill road to a narrow fishing harbour.
  road('Marina d’Oro',[0,197],[
    [15,602,24.7],[71,610,17],[123,578,10],[140,515,5.4],
    [128,447,3.8],[142,380,5.3],[157,329,10.6],
    [128,286,17],[75,299,25.9],[53,315,30.5]
  ],[0,491]);
  road('Strada del Vino',[0,491],[
    [-64,352,43],[-123,336,49],[-155,281,54],[-129,194,62],
    [-167,144,77],[-232,129,87],[-274,94,96]
  ],[1,377]);
  road('Santo Olivo',[0,3843],[
    [-214,454,70],[-151,461,63],[-90,401,51]
  ],[3,-64,352]);
  road('Colle Verde',[0,3353],[
    [-305,264,110],[-264,235,101],[-229,181,90]
  ],[3,-232,129]);
  // A long outer climb links two ends of the high pass via a high lookout.
  road('Cima Celeste',[0,1911],[
    [-313,-817,108],[-375,-868,123],[-479,-881,141],
    [-574,-819,160],[-564,-751,173],[-553,-696,182],[-626,-650,195],
    [-743,-676,209],[-797,-607,207],[-769,-542,196],[-695,-503,178],
    [-616,-477,161],[-610,-414,155],[-677,-366,164],[-770,-401,181],
    [-836,-355,187],[-788,-279,195],[-692,-244,185],[-622,-286,171]
  ],[0,2570]);
  road('Pietra Rossa',[0,2063],[
    [-441,-647,133],[-473,-588,142],[-460,-529,146],
    [-515,-506,151],[-572,-540,157]
  ],[6,-616,-477],true);
  road('Gola degli Aranci',[0,2265],[
    [-211,-453,113],[-132,-394,94],[-166,-308,84],[-197,-254,79],
    [-134,-208,72],[-85,-249,62],[-33,-268,58],[23,-251,52]
  ],[0,1096]);
  road('Le Fonti',[1,445],[
    [-264,-71,104],[-291,-134,97],[-284,-199,90],[-254,-249,84]
  ],[8,-197,-254],true);
  road('Selva Grande',[6,-692,-244],[
    [-700,-176,181],[-639,-130,166],[-636,-72,158],[-708,-21,149],
    [-766,65,143],[-725,144,132],[-646,151,130],[-621,230,126],
    [-675,293,121],[-656,371,112],[-610,442,108],[-560,480,103]
  ],[0,3588],true);
  road('Poggio Alto',[0,2955],[
    [-628,1,148],[-646,46,151],[-687,72,148]
  ],[10,-766,65],true);
  road('Via delle Rose',[0,3962],[
    [-226,625,67],[-171,593,56],[-119,579,49],[-80,622,39]
  ],[0,151]);
  const runwayKnot=(u,v,y=0)=>{let p=runway(u,v,y);return [p.x,p.z,p.y];};
  let strip=road('Volare',[0,L-125],[
    [-26,912,45.3],[-2,942,37.4],runwayKnot(-82,-127,.34),
    runwayKnot(-66,-128),runwayKnot(-33,-128),runwayKnot(-10,-120),
    runwayKnot(0,-100),runwayKnot(0,-75),runwayKnot(0,-39),
    runwayKnot(0,20),runwayKnot(0,74),runwayKnot(0,100),
    runwayKnot(-11,119),runwayKnot(-34,126),runwayKnot(-66,126),
    runwayKnot(-82,124,.31),[50,704,34],[31,700,37.2]
  ],[0,77]);
  let startPad=runway(0,-100);
  field.start=nearest(startPad.x,startPad.z,strip.id).s;
  return roads.reduce((n,r)=>n+r.length,0);
}
function dirtRoad(id){return id>=2&&roads[id]?.dirt===true;}
function pavementWidth(id){return dirtRoad(id)?4.12:5.75;}
function onLoose(q){return !q.strip&&(q.d>5.15||dirtRoad(q.id));}
// The profile and the physics follow the same three-metre station samples.
const crests=[{id:9,at:179,rise:1.64},{id:10,at:862,rise:2.32}];
function jumpGrade(id,s){
  if(id!==9&&id!==10)return 0;
  let r=roads[id],j=crests[id===9?0:1],u=s/r.step-Math.round(j.at/r.step);
  if(u<=-6||u>=6)return 0;
  function ht(i){let t=abs(i)/6;return j.rise*(1-t)*(1-t)*(1+1.56*t);}
  return mix(ht(floor(u)),ht(floor(u)+1),u-floor(u));
}
function roadLift(id,s){
  if(!id)return 0;
  let r=roads[id];
  return jumpGrade(id,s)+.022+.006*(id%3)+.009*smooth(min(s,r.length-s)/9);
}
// Coastal spit under the marina promenade. The same function is used for
// terrain, the world map and both moving maps.
function spit(z,original){
  if(z<224||z>675)return original;
  let v=clamp((z-239)/405);
  let lobe=pow(max(0,sin(v*PI)),.43);
  let tip=181*lobe+9*sin(v*4*PI+.11)+13*cos(v*2*PI);
  tip+=26*smooth((z-248)/39)*smooth((412-z)/62)+10*smooth((632-z)/39)*smooth((z-520)/46);
  return max(original,tip);
}

// The first metres of a branch conform to the road under it. Both the
// triangles and tire probes use this height. Keep the cover slightly recessed
// on overlaps so it cannot flicker over the parent surface at a junction.
function roadTop(id,s,x,z,y,mesh=false){
  let r=roads[id],H=y+roadLift(id,s);
  if(id===field.id)H=mix(field.y,H,smooth((fieldEdge(x,z)+2)/16));
  let u=min(s,r.length-s);
  if(!id||u>=57)return H;
  let end=+(s>r.length*.5),host=r.parents[end];
  let w=pavementWidth(host);
  let p=r.point(end?r.length:0);
  let k=min(1,15/max(u,.01)),parent=nearest(mix(p.x,x,k),mix(p.z,z,k),host);
  let d=parent.d/k;
  let g=parent.y+roadLift(host,parent.s);
  if(d<=w)return g-(mesh?.021:0);
  let correction=(g-(p.y+(H-p.y)*k))*w/parent.d;
  return H+correction*(1-smooth((u-10)/47))-(mesh?.021*(1-smooth((d-w)/2)):0);
}
function roadVertex(p,x){
  let q=offset(p,x,0);
  q.y=roadTop(p.id,p.s,q.x,q.z,p.y,true);
  return q;
}
function atGrade(q,x,z){
  return roadTop(q.id,q.s,x,z,q.y);
}
