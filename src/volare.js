'use strict';
// One source for both the distant mask and high-resolution paint tiles.
function drawApron(g){
  const paper='#fff4db',hot='#fd6728',dark='#15202e';
  const stripe=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x-w*.5,y-h*.5,w,h);};
  const line=(p,color,width=.24)=>{
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    for(let [x,y] of p)g.lineTo(x,y);
    g.stroke();
  };
  function arc(x,y,r,c,w,a=0,b=tau){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,a,b);g.stroke();
  }
  function type(text,x,y,size,w,c){
    g.save();g.translate(x,y);g.scale(.08,.15);g.fillStyle=c;g.textAlign='center';
    g.font='italic 900 '+round(size/.15)+'px Segoe UI, sans-serif';
    g.fillText(text,0,0,w/.08);g.restore();
  }
  // Runoff kerbs, parking bays and a separate figure-eight drift pad.
  for(let s of [-1,1]){
    stripe(0,s*146,140,.28,paper);
    stripe(65*s,0,.32,292,paper);
    for(let i=-34;i<35;i++){
      if(s<0&&abs(i*4)>112)continue;
      stripe(s*66.6,i*4,2.4,4,i%2?paper:hot);
    }
    for(let i=-12;i<=12;i++)stripe(i*5,s*148,5,2,i%2?paper:hot);
    for(let i=0;i<12;i++)line([[-65+3.2*i,s*84],[-61+3.2*i,s*92]],paper,.23);
  }
  let rand=randomSource(9241);
  for(let s of [-1,1]){
    let x=-39,y=26*s;
    for(let r of [5,20,20.75,24])arc(x,y,r,r===20?hot:paper,r===20?.87:.23);
    for(let i=0;i<24;i++){
      let a=tau*i/24;arc(x,y,22.5,i%2?dark:hot,2.18,a,a+.259);
      if(i%2===0)arc(x,y,8,'#ffffffb0',.34,a,a+.18);
    }
    for(let i=0;i<47;i++){
      let a=rand()*tau,r=9+rand()*7,xx=x+rand()*8-4,zz=y+rand()*8-4;
      let end=a+rand()*2.25;
      for(let d of [0,1.65])arc(xx,zz,r+d,'#090b123b',.29,a,end);
    }
    type('DRIFT',x,y+1.6,4.4,8,paper);
  }
  for(let [i,j] of flights.entries()){
    let color='#'+j.col.toString(16),w=j.width;
    g.save();g.translate(j.u,-j.v);if(j.sign<0)g.rotate(PI);
    let begin=stageDistance(j)+j.sign*j.v;
    for(let s of [-1,1]){
      stripe(s*(w-.19),begin/2,.34,begin+9,paper);
      stripe(s*(w-.86),begin/2,.83,begin+9,color);
      stripe(s*(w-1.59),begin/2,.13,begin+9,paper);
      for(let k=0;k<begin-6;k+=3.3){
        line([[s*(w-.42),k-.32],[s*(w-1.25),k+.88]],dark,.83);
      }
      for(let k=0;k<9;k++){
        line([[s*(w-2.24),begin+1-2*k],[s*(w-3.46),begin+1-2*k]],paper,.32);
      }
      for(let k=0;k<begin-21;k+=6)stripe(s*2.02,begin-k-7,.25,2.9,paper);
      for(let k=1;k<=12;k++){
        let h=k*10;
        stripe(s*(w-.46),-h,2.1,.38,k%5?paper:color);
        if(k%2===0)type(String(h),s*(w-2.61),-h+1.7,4.7,3.28,k%5?paper:color);
      }
      stripe(s*(w-.32),-68,.24,124,paper);
    }
    stripe(0,j.deck*.5,2*w-3.5,j.deck,dark);
    stripe(0,.5,w*2,.8,paper);
    for(let y=4;y<j.deck;y+=5.7){
      for(let [d,t,c] of [[-.8,.46,paper],[1,1.72,color]])line([[-w+2,y+d+1.3],[0,y+d-1.7],[w-2,y+d+1.3]],c,t);
    }
    for(let k=0;k<4;k++){
      let y=j.deck+6+k*6.7;
      line([[-1.5,y+1.85],[0,y-.63],[1.5,y+1.85]],k%2?paper:color,.68);
    }
    type('0'+(i+1),0,begin-15,8,4.9,paper);
    for(let row=0;row<2;row++)for(let k=-8;k<8;k++)
      stripe((k+.5)*.795,begin+4+row*.82,.806,.84,(k+row)%2?paper:dark);
    for(let [k,d] of j.medals.entries()){
      let c=['#cd7744','#e3edfa','#ffc023'][k];
      stripe(0,-d,2*w-1,.41,c);
      for(let j=0;j<=k;j++)stripe(0,-d-1-j,3,.38,c);
    }
    for(let k=0;k<40;k++){
      let x=rand()*6-3,y=rand()*160-92;
      for(let s of [-1,1])line([[x+s*.85,y],[x+s*.85+.05,y+rand()*13]],'#08091020',.27);
    }
    if(i===1){
      const x=spiral.u-j.u,c='#24ddc1';
      stripe(x,58,3.28,115,dark);
      for(let s of [-1,1])stripe(x+s*1.49,58,.21,115,c);
      for(let t=0;t<8;t++)stripe(x,13+t*11,.16,4,paper);
      for(let y of [3.2,6.1,8.8,23,26,29,50,53,56]){
        line([[x-1.38,y+1],[x,y-1.5],[x+1.38,y+1]],c,.93);
      }
      type('360°',x,44,4.6,2.78,paper);
      type('360°',x,82,6.6,2.72,c);
      for(let s of [-1,1])stripe(x+s*1.13,begin,.41,3.6,paper);
    }
    g.restore();
  }
  for(let s of [-1,1]){
    for(let n=0;n<7;n++){
      let x=-62+n*5;
      line([[x+1.6,s*124],[x-1.4,s*127],[x+1.6,s*130]],n<3?hot:paper,.86);
    }
  }
  provaInk(g,line,type,stripe);
}
function makeApron(){
  const cv=document.createElement('canvas');
  cv.width=inkLayers?672:1024;cv.height=cv.width*2;
  const g=cv.getContext('2d');
  g.translate(cv.width/2,cv.height/2);g.scale(cv.width/(2*field.width),cv.height/(2*field.length));
  drawApron(g);
  const mask=stageTex(new T.CanvasTexture(cv));mask.anisotropy=4;
  const base=mats.asphalt;
  mats.runway=new T.ShaderMaterial({
    uniforms:{...base.uniforms,...inkLayers,stripInk:U(mask)},side:base.side,vertexShader:base.vertexShader,
    fragmentShader:'uniform sampler2D stripInk;\n'+(inkLayers?'uniform sampler2D paintIndex,paintTiles;\n':'')+base.fragmentShader
      // Every vertex is tarmac. Omit the unused rural shoulder textures,
      // lane rules and dirt branch from this material.
      .replace(/float fw=min\(\.16,[\s\S]+?float sh=shadow\(P\)\*C.g;/,'float line=0.; float sh=shadow(P)*C.g;')
      .replace(
      'asphalt=mix(asphalt,vec3(.91,.78,.61)*dust,edge);','edge=0.;')
      .replace('float sh=shadow(P)*C.g;',`
        vec4 stamp=texture2D(stripInk,UV/vec2(144.,304.)+.5);
        ${inkLayers?inkNear:''}
        float grooves=1.-smoothstep(.02,.056,min(abs(mod(UV.x,6.)-3.),abs(mod(UV.y,9.)-4.5))+dist*.0008);
        // Reconstruct edge coverage from the low-resolution painted mask.
        // Keep faint tyre marks and mip levels under grazing footprints.
        float trace=1.-smoothstep(10.,33.,dist);
        float cut=clamp(.055+.68*fwidth(stamp.a),.073,.46);
        float grit=clamp((b.r-.34)*.40+.09*(openness-.55),-.108,.108);
        float stroke=smoothstep(.46-cut,.46+cut,stamp.a+grit);
        line=mix(stamp.a,stroke,trace*smoothstep(.18,.42,stamp.a)*.97);
        // The chevrons have opaque paint on both sides of the edge.
        // Bound the contrast gain and keep the original dark ink floor.
        vec3 ink=mix(stamp.rgb,vec3(.084,.118,.141)+vec3(.89,.83,.72)*smoothstep(vec3(.14,.19,.22),vec3(.81,.81,.78),stamp.rgb),
          trace*.64*smoothstep(.64,.95,stamp.a))*vec3(1.17,1.11,1.07);
        ink*=1.+trace*(.49*grit-.46*max(.0,.36-openness));
        asphalt=mix(asphalt,ink,line*(.66+.25*dust+.12*openness));
        asphalt*=1.-grooves*.24;
        float sh=shadow(P)*C.g;`)
  });
}
function buildApron(){
  makeApron();
  // The centreline and wings are tessellated along the exact launch tangents.
  let us=[-72,72,18.04,18.74,spiral.u-1.34,spiral.u,spiral.u+1.34],vs=[-152,152];
  for(let j of flights){
    for(let s of [-1,1])for(let t of [0,5])us.push(j.u+s*(j.width+t));
    for(let i=-j.deck;i<=12;i+=.5)vs.push(j.v+i*j.sign);
  }
  for(let i=-144;i<152;i+=8)vs.push(i);
  const sorted=a=>Array.from(new Set(a)).sort((x,y)=>x-y);
  us=sorted(us);vs=sorted(vs);
  let surfaceMesh=new Batch();
  for(let v of vs)for(let u of us){
    let p=runway(u,v);p.y=deckHeight(p.x,p.z);
    let n=surfaceMesh.p.length/3;
    surfaceMesh.vert(p,[0,1,1],u,v);
    if(u>us[0]&&v>vs[0])surfaceMesh.join(n-us.length-1,n-us.length,n,n-1);
  }
  surfaceMesh.mesh('runway',scene,'range',false);
}

// The pit boards, race arch, return signs and fabric pennants share an atlas.
function printedBoards(){
  let cv=document.createElement('canvas');cv.width=1024;cv.height=1024;
  const g=cv.getContext('2d'),ink='#111d2c',cream='#fff5df',orange='#ff6328';
  const boards=[
    ['VOLARE','01    /    RIVIERA',orange],['STRATOS','02    /    BIG  AIR','#ffb41d'],
    ['RITORNO','03    /    RETURN','#28d9c4'],['AURORA','COSTA  DI  SOLE','#ffa944'],
    ['VOLARE','JUMP  PARK   ›',orange],['‹   COSTA','FREE  DRIVE','#37ded2'],
    ['VOLARE','DRIFT  CLUB','#ffb41d'],['FRENA','BRAKE    /    TURN','#ff6234']
  ];
  boards.forEach(([name,tag,tint],i)=>{
    g.save();g.translate(0,128*i);g.fillStyle=ink;g.fillRect(0,0,1024,128);
    g.fillStyle=tint;g.fillRect(0,0,1024,4);
    g.beginPath();g.moveTo(670,0);g.lineTo(1024,0);g.lineTo(1024,128);g.lineTo(618,128);g.fill();
    for(let k=0;k<27;k++){
      let h=122-4.5*k;g.fillStyle='rgba(9,28,39,.2)';g.fillRect(1023-k*6,128-h,3,h);
    }
    for(let k=0;k<3;k++){
      let x=20+34*k;g.fillStyle=[orange,tint,cream][k];
      g.beginPath();g.moveTo(x,99);g.lineTo(x+35,26);g.lineTo(x+61,26);g.lineTo(x+26,99);g.fill();
    }
    g.fillStyle=cream;g.font='italic 900 88px Segoe UI, sans-serif';g.letterSpacing='4px';
    g.fillText(name,175,96,425);
    g.fillStyle=ink;g.font='italic 900 42px Segoe UI, sans-serif';g.letterSpacing='1px';
    g.fillText(tag,680,79,315);g.restore();
  });
  let atlas=stageTex(new T.CanvasTexture(cv));atlas.anisotropy=4;
  let m=shader(`vec3 ink=texture2D(hoard,UV).rgb;
    col=haze(mix(lighting(ink,n,shadow(P)),ink,.5+.34*uClimate.z),D,dist);`,
      {},vertex,{hoard:U(atlas)});
  m.fragmentShader='uniform sampler2D hoard;\n'+m.fragmentShader;
  mats.hoard=m;
}
function mountBoard(b,p,w,h,i,offsetZ=.12){
  const a=w*.5,d=h*.5;
  b.face(offset(p,-a,-d,offsetZ),offset(p,a,-d,offsetZ),offset(p,a,d,offsetZ),offset(p,-a,d,offsetZ),
    white,1,.119,0,1-(i+1)*.125+.003);
}
const apronLamps=[];
function buildVolare(){
  buildApron();printedBoards();
  if(!window.runQA||options.balloons!=="0")buildAerostati();
  let b=new Batch(),l=new Batch(),art=new Batch(),flags=new Batch();
  const graphite=rgb(0x182433),titanium=rgb(0x6f7c89),dark=rgb(0x29333e),whitePaint=rgb(0xfff4d9);
  const lamp=rgb(0xfff3dc,1.6),red=rgb(0xff5526,1.35),ocean=rgb(0x13eac4,1.42);
  function buttress(p,height,tint){
    solid(p.x,p.z,.39,'steel',p.y-.16,p.y+height);
    occlude(p.x,p.z,2.85,.47);
    b.box(p,.72,height,.71,graphite,0,height/2);
    b.box(p,1.02,.65,1.01,titanium,0,.32);
    for(let s of [-1,1]){
      l.box(p,.075,height-.85,.08,tint,s*.301,height/2+.28,.352);
      l.box(p,.062,height-.85,.08,tint,s*.301,height/2+.28,-.352);
    }
    for(let n=0;n<4;n++){
      b.box(p,.84,.33,.86,n%2?dark:whitePaint,0,n*.36+.94);
    }
  }
  function arch(j,index){
    const c=runway(j.u,j.v-52*j.sign),tint=rgb(j.col,1.3),top=6.08;
    if(j.sign<0)c.h+=PI;
    let w=j.width+1.43;
    for(let s of [-1,1]){
      const p=offset(c,w*s);p.h=c.h;
      buttress(p,top+1,tint);
      apronLamps.push([offset(p,0,top+1.21),22,.72]);
      l.box(p,.89,.13,.85,lamp,0,top+1.09);
      for(let k=0;k<12;k++){
        let x=(k-6)*w/6;
        b.beam(offset(c,x,top-.87,.7*s),offset(c,x+w/6,top+.83,.7*s),.046,titanium,4);
        b.beam(offset(c,x,top+.83,.7*s),offset(c,x+w/6,top-.87,.7*s),.046,titanium,4);
      }
      b.box(c,w*2,.13,.18,dark,0,top-.94,s*.72);
      l.box(c,w*2,.054,.19,tint,0,top-.83,s*.72);
      let p2=offset(c,0,top+.12,s*.78);p2.h=c.h+(s<0?PI:0);
      mountBoard(art,p2,w*2-.15,1.79,s>0?index:3,.025);
    }
    apronLamps.push([offset(c,0,top-1.18,0),18,.73,false]);
    b.box(c,w*2,1.77,1.43,dark,0,top+.12);
    for(let k=-2;k<=2;k++){
      b.box(c,1.2,.26,.21,graphite,k*1.38,top-1.07,.12);
      l.box(c,.93,.082,.12,ocean,k*1.38,top-1.1,.251);
    }
  }
  for(let [i,j] of flights.entries()){
    arch(j,i);
    for(let s of [-1,1]){
      for(let k=0;k<=6;k++){
        let v=j.v-j.sign*(j.deck+1+6.8*k),p=runway(j.u+(j.width+.32)*s,v);
        if(abs(v-j.v+52*j.sign)<2.4)continue;
        b.box(p,.21,.82,.19,graphite,0,.412);
        l.box(p,.22,.31,.2,rgb(j.col,1.7),0,.726);
      }
      for(let k=0;k<=j.deck;k+=.5){
        let u=j.u+(j.width-.04)*s,v=j.v-j.sign*k,y=lipHeight(j,-k);
        let p=runway(u,v,y);
        if(k===0||k%3===1)l.box(p,.145,.43,.13,k===0?lamp:rgb(j.col,1.5),0,.192);
        if(k%6===0)apronLamps.push([offset(p,0,.37),14,.68,k===0]);
        if(k===0)continue;
        let last=runway(u,v+j.sign*.5,lipHeight(j,-k+.5));
        l.beam(pos(p).add(V(0,.042,0)),pos(last).add(V(0,.042,0)),.063,rgb(j.col,1.36),4);
      }
    }
  }
  for(const x of [spiral.u-1.49,spiral.u+1.49]){
    let prev;
    for(let i=-18;i<=0;i++){
      let v=flights[1].v+i*.5,p=runway(x,v,rampProfile(flights[1],x,v)+.045);
      if(prev)l.beam(pos(prev),pos(p),.039,[.065,1.42,1.15],4);
      prev=p;
    }
  }
  // Pairs of recessed approach lights on the runway, flush to the surface.
  for(let j of flights){
    for(let s of [-1,1]){
      for(let v=18;v<140;v+=9){
        const p=runway(j.u+(j.width+.09)*s,j.v+j.sign*v);
        if(abs(alongRun(p.x,p.z))>138)continue;
        b.box(p,.365,.026,.46,dark,0,.013);
        l.box(p,.258,.032,.32,v>100?red:lamp,0,.024);
        apronLamps.push([offset(p,0,.073),15.9,.58,v%18===0]);
      }
      for(let v=12;v<=138;v+=12){
        if(v<abs(j.v)+67)continue;
        const p=runway(j.u+(j.width+.09)*s,-j.sign*v);
        l.box(p,.207,.047,.47,lamp,0,.024);
        apronLamps.push([offset(p,0,.073),15.7,.56,true]);
      }
    }
  }
  // Direction boards can be read from the coast in either direction.
  for(let [idx,p] of [[4,roads[13].point(14,-7.2,2.66)],[4,roads[13].point(roads[13].length-15,7.3,2.65)],
    [5,runway(-54,-119,2.01)],[5,runway(-56,115,2.01)],[6,runway(-40,68,2.07)],
    [7,runway(1,145.9,2.6)],[7,runway(26,145.9,2.6)],[7,runway(50,-145.9,2.6)]]){
    if(idx===4)p.h+=p.s>300?PI:0;
    if(idx===5)p.h-=PI*.55;
    if(idx===7&&alongRun(p.x,p.z)<0)p.h+=PI;
    let w=idx===7?13:8;
    b.box(p,w+.08,w*.14,.21,graphite);
    mountBoard(art,p,w,w*.139,idx);
    for(let s of [-1,1]){
      b.box(p,.11,3,.13,titanium,w*.402*s,-1.62,0);
      let root=offset(p,w*.402*s);
      solid(root.x,root.z,.123,'steel',p.y-2.9,p.y+.45);
    }
  }
  // Chevron-painted guard rails leave both access roads fully open.
  for(let s of [-1,1])for(let axis=0;axis<2;axis++){
    let count=axis?36:76;
    for(let t=0;t<count;t++){
      let a=4*t-count*2+2;
      if(!axis&&s===-1&&abs(a)>109&&abs(a)<142)continue;
      let p=axis?runway(a,150*s):runway(70*s,a);
      if(axis)p.h+=PI/2;
      let col=t%3?whitePaint:rgb(0xf15a32);
      b.box(p,.52,.5,4.01,col,0,.342);
      b.box(p,.32,.35,4.01,dark,0,.721);
      l.box(p,.35,.069,4.01,t%4===0?lamp:red,0,.891);
      segmentObstacle(offset(p,0,0,-2),offset(p,0,0,2),.24,'stone',29.3,30.905);
      if(t%5===2){
        let u=axis?3.35*s:3.35*s;
        let root=offset(p,u,0,0);root.h=field.h+.74;
        let h=6.18+sin(t*.98);
        b.beam(offset(root,0,-3),offset(root,0,h),.056,titanium,5,.034);
        flags.face(offset(root,0,1),offset(root,1.42,1.21),offset(root,1.42,h-.17),offset(root,0,h),
          t%2?rgb(0xe85228):rgb(0x223348));
      }
    }
  }
  // Modular pit boxes and canopy on the club apron.
  for(let k=0;k<7;k++){
    let p=runway(-68,13.5*(k-3));p.h-=PI/2;
    let color=k%2?rgb(0xdc4723):rgb(0x334358);
    b.box(p,13.45,4.8,7,dark,0,2.4,0);
    b.box(p,13.49,.32,9.4,titanium,0,4.92,.5);
    b.box(p,13.5,.72,8.1,color,0,4.61,.74);
    for(let j of [-1,1]){
      b.box(p,5.6,3.78,.16,graphite,j*3.17,1.95,3.55);
      for(let m=0;m<7;m++)b.box(p,5.46,.28,.165,titanium,j*3.17,1.27+.38*m,3.615);
      l.box(p,3.46,.087,.17,lamp,j*3.17,4.12,3.64);
      apronLamps.push([offset(p,j*3.17,4.03,3.84),17,.88,j===-1]);
    }
    let top=offset(p,0,5.72,3.96);top.h=p.h;
    b.box(top,13.5,1.4,.12,dark);
    mountBoard(art,top,13.35,1.37,k%2?6:3);
    segmentObstacle(offset(p,-6.74,0,3.51),offset(p,6.74,0,3.51),.19,'steel',29,36.5);
  }
  // Floodlight clusters stand just outside the spectator rail. No poles in
  // the racing lanes or exits. One emissive draw, no shadow-casting lights.
  for(let s of [-1,1])for(let v of [-107,-57,0,57,107]){
    const p=runway(72.3*s,v);
    if(s===-1&&abs(v)<53)continue;
    p.h+=PI*.5*s;
    const steel=rgb(0x41444b);
    const a=(x,y,z=0)=>offset(p,x,y,z);
    b.beam(a(0,-2.7),a(0,9.26),.175,steel,7,.09);
    b.beam(a(0,-.32),a(0,1.59),.27,graphite,7,.211);
    b.beam(a(-1.38,9.13),a(1.38,9.13),.073,steel,5);
    for(let k=-1;k<=1;k++){
      b.box(p,.71,.68,.35,dark,k*.83,9.09,.16);
      for(let j=-1;j<=1;j++)l.box(p,.613,.139,.04,lamp,k*.83,9.09+.186*j,.35);
    }
    apronLamps.push([a(0,8.98,.41),37,.99,true],[a(0,5,15),31,.55,false]);
  }
  mats.pennant=shader('col=haze(lighting(C,normalize(vec3(.1,.7,.25)),1.),D,dist);',{},
    'uniform float uTime;\n'+vertex.replace('P=p.xyz;',`
      p.xz+=vec2(.39,.31)*uv.x*sin(position.y*2.1+position.x*.14+uTime*3.1);
      P=p.xyz;`));
  buildProva(b,l);
  b.mesh('flat',scene,'range',true);art.mesh('hoard',scene,'range');
  flags.mesh('pennant',scene,'range');
  l.mesh('lit',scene,'range');
}

function lineup(n,spec=selectedCar){
  const j=flights[n]||flights[0],u=n===8?prova.u:n===3?schoolStart.u:n===4?-16:n===7?spiral.u:j.u,v=n===8?prova.start:n===3?schoolStart.v:n===4?-91:n===6?132:n===7?-spiralStart(spec):-stageDistance(j)*j.sign;
  let p=runway(u,v),q=nearest(p.x,p.z);
  let car=vehicle(field.start,0,field.id);
  Object.assign(car,p,{pitch:0,h:field.h+(j.sign<0||n===6?PI:0),q,safePoint:{x:p.x,z:p.z},launchId:n});
  return car;
}
function goVolare(n){
  if(event)startEvent(0);
  showMap=travelConfirm=false;
  cancelDirections();resetCourse();unitStart(n);
  Object.assign(player,lineup(n),{spec:selectedCar});
  look=player.h;shadowAt.x=1e6;probePos.x=1e6;
  if(n===3){handling=2;save('handling',handling);}
  clearHistory();clearDriveway(player);clearSkids();
  if(n>=5)toastTime=0;
  else say(n===3?'Drift club    /    W + S   Burnout     ·     Space   Slide':n===4?'Breakaway   /   Hit all 12 crates':flights[n].name+'   /   Hold W to jump',2.25);
  start();
}
function fieldMap(){
  ui.save();
  ui.translate(field.x,field.z);ui.rotate(field.h);
  ui.fillStyle='#354960';ui.fillRect(-72,-152,144,304);
  ui.strokeStyle='#e0f0f778';ui.lineWidth=2;ui.strokeRect(-72,-152,144,304);
  for(let j of flights){
    let col='#'+j.col.toString(16);
    rect(j.u-6,-j.v,12,j.deck*j.sign,col);
    ui.beginPath();ui.moveTo(j.u,-j.v+45*j.sign);ui.lineTo(j.u,-j.v+107*j.sign);
    ui.lineWidth=3;ui.strokeStyle=col;ui.stroke();
    poly([[j.u,-j.v-14*j.sign],[j.u-10,-j.v+2*j.sign],[j.u+10,-j.v+2*j.sign]],col);
  }
  rect(prova.u-2.48,-prova.stop,4.96,prova.stop-prova.start,'#d67c587d');
  rect(prova.x-1.53,-prova.stop-.51,3.06,1.61,'#ff7837');
  for(let s of [-1,1])disk(-39,s*26,20,'','#ffb242',4);
  ui.restore();
}
// Personal records are specific to each launch, so learning the shorter
// lane is worthwhile even after a large jump on the main circuit.
const recordLengths=[0,1,2].map(i=>+readSave('air'+i,0)||0);
let driftBest=+readSave('slideScore',0)||0,sessionSkill=null;
function clearSkills(){
  sessionSkill={drift:0,angle:0,seconds:0,grace:0,result:0,flash:0,pr:0,
      launch:-1,began:-1,crates:-1,prev:0,hit:0};
}
clearSkills();
function tickSkills(c,was,dt){
  const s=sessionSkill;
  tickProva(c,s);
  if(!was&&c.air){
    s.fouled=false;
    s.rollBase=round((c.barrel+c.roll)/tau)*tau;
    const x=crossRun(c.x,c.z),v=alongRun(c.x,c.z);
    s.launch=flights.findIndex(j=>abs(j.u-x)<j.width+1.3&&abs(j.v-v)<6&&cos(c.h-field.h)*j.sign>.5);
    s.spiral=s.launch===1&&abs(x-spiral.u)<1.94;
  }
  if(c.air&&(c.roofRide>0||c.shock>.015&&c.strike?.kind==='vehicle'))s.fouled=true;
  if(was>.27&&!c.air&&c.flight>4&&!c.wet){
    let j=flights[s.launch];
    let fair=!s.fouled&&!c.turnOver&&!c.roof&&abs(c.landingPitch)<.52;
    if(j)fair=fair&&abs(crossRun(c.x,c.z)-j.u)<j.width+1.8;
    const spin=abs(c.barrel+c.roll-(s.rollBase||0));
    const turns=round(spin/tau);
    if(s.spiral)fair=fair&&turns>=1&&abs(angle(spin))<.626;
    let record=fair&&c.flight>(s.spiral?+readSave('spirale',0):j?recordLengths[s.launch]:jumpBest);
    if(fair&&c.flight>jumpBest){jumpBest=c.flight;save('airBest',jumpBest);}
    if(record&&s.spiral)save('spirale',c.flight);
    else if(record&&j){recordLengths[s.launch]=c.flight;save('air'+s.launch,c.flight);}
    const medal=j&&fair&&!s.spiral?j.medals.filter(n=>c.flight>=n).length:0;
    lastJump={distance:c.flight,duration:was,peak:s.peak,record,medal,fair,
      spin:turns,spiral:s.spiral,lane:s.spiral?'Spirale':j?.name||'',until:simTime+3.25};
  }
  if(!was)s.peak=0;
  if(c.air)s.peak=max(s.peak||0,c.clearance);
  if(s.prev!==boxesDown){
    s.hit=simTime;s.prev=boxesDown;
    if(boxesDown===12){s.crates=simTime-(s.began>=0?s.began:0);say('Breakaway    /    12 of 12',2.25);}
  }
  if(s.began<0&&c.launchId===4&&c.speed>.32)s.began=simTime;
  if(c.burnout){s.twirl=(s.twirl||0)+c.w*dt;}else s.twirl=0;
  const across=abs(c.vx*cos(c.h)+c.vz*sin(c.h));
  const forward=c.vx*sin(c.h)-c.vz*cos(c.h);
  let alpha=atan2(across,max(.01,forward))*180/PI;
  let broken=(c.shock>.09&&c.lastForce>9&&c.strike?.kind!=='landing'&&c.strike?.kind!=='crate')||c.wet||c.roof;
  let sliding=c.speed>6.5&&alpha>9&&alpha<71&&abs(c.w)>.105&&!c.air&&!broken;
  if(c.launchId===3)driftLesson(c,s,dt,sliding,broken);
  if(sliding){
    s.seconds+=dt;s.angle=alpha;s.grace=.95;
    s.drift+=dt*min(alpha,49)*c.speed*.74*(1+min(2,s.seconds/2.77));
  }else if(s.grace>0){
    s.grace=max(0,s.grace-dt);
    if(broken||alpha>104){s.drift=s.seconds=s.grace=0;}
    if(!s.grace){
      if(s.seconds>.42&&s.drift>=65){
        s.result=round(s.drift);s.flash=simTime+2.13;
        s.pr=s.result>driftBest;
        if(s.pr){driftBest=s.result;save('slideScore',driftBest);}
      }
      s.seconds=s.drift=0;
    }
  }
}
function sportBanner(title,detail,color,percent=0){
  ui.save();ui.translate(W*.5,48);
  poly([[-164,-28],[174,-28],[161,28],[-177,28]],'#091521e6');
  poly([[-164,-28],[-158,-28],[-171,28],[-177,28]],color);
  label(title,-142,-5,13,color,850,'left',true,1.07);
  label(detail,-142,16,14,cream,730,'left',false,.39);
  if(percent)rect(-172,26,328*clamp(percent),3,color);
  ui.restore();
}
function parkInfo(c){
  if(event||trip||!driving||c.roof)return;
  const s=sessionSkill;
  if(closeToUnit(c)&&unitInfo())return;
  let u=crossRun(c.x,c.z),v=alongRun(c.x,c.z);
  const j=c.q.strip&&flights.find(j=>abs(j.u-u)<j.width+2);
  if(provaLabel(c,s,u,v))return;
  let active=j&&cos(c.h-field.h)*j.sign>.61;
  let msg='';
  if(c.air>.17){
    let deg=round(abs(c.barrel+c.roll-(s.rollBase||0))*180/PI);
    sportBanner((s.spiral||deg>89?'ROLL   '+deg+'°':'AIRBORNE')+'     /     '+c.flight.toFixed(1)+' m',c.air.toFixed(2)+' s    ·    '+c.clearance.toFixed(1)+' m    ABOVE GROUND',aqua,c.flight/100);
  }else if(lastJump?.until>simTime){
    const {medal,record,fair,distance,duration}=lastJump;
    let name=medal?['','BRONZE','SILVER','GOLD'][medal]:fair?'LANDED':'OFF TARGET';
    if(lastJump.spiral)name=fair?'BARREL ROLL   /   '+(360*lastJump.spin)+'°':'MISSED ROLL';
    let col=[aqua,'#ffad82','#d0deef','#ffca57'][medal||0];
    sportBanner(name+(record?'     /     NEW BEST':''),distance.toFixed(1)+' m    ·    '+duration.toFixed(2)+' s     '+(lastJump.lane||'').toUpperCase(),col);
    if(c.q.strip)msg='S    BRAKE      /      ENTER    HIGHLIGHT      /      5 – 7    JUMP AGAIN';
  }else if(c.burnout){
    let spins=abs(s.twirl||0)/tau;
    sportBanner(spins>.1?'DONUT    /    '+spins.toFixed(1)+' TURNS':'BURNOUT',
       abs(c.steer)>.19?'RELEASE BRAKE TO DRIVE OUT':'ADD STEERING FOR A DONUT',amber,spins>0?spins%1:c.spinForce);
  }else if(c.launchId===3&&lessonHud(c,s)){
    if(!s.coach)msg='W + S    BURNOUT    /    ADD A OR D FOR A DONUT';
  }else if(s.seconds>.29){
    sportBanner('DRIFT     /     × '+(1+min(2,s.seconds/2.77)).toFixed(1),round(s.drift)+' PTS    ·    '+round(s.angle)+'°    ·    '+s.seconds.toFixed(1)+' s',amber,s.grace/.95);
  }else if(s.flash>simTime){
    sportBanner(s.pr?'DRIFT    /    NEW BEST':'DRIFT    /    BANKED',s.result+' PTS    ·    BEST   '+driftBest,aqua);
  }else if(!gps&&c.q.strip){
    if((abs(u+16)<4.2||boxesDown>0&&simTime-s.hit<1.52)&&v<103){
      sportBanner('BREAKAWAY     /     '+boxesDown+' OF 12',boxesDown===12?'ALL CLEAR     ·     9    RESET':'HIT THE THREE ROWS OF CRATES',amber,boxesDown/12);
    }else if(active&&(j.v-v)*j.sign>0){
      if(j===flights[1]&&abs(u-spiral.u)<1.64){
        sportBanner('SPIRALE    /    BARREL ROLL','HOLD FULL THROTTLE    ·    FOLLOW THE GREEN LANE',aqua,1-(j.v-v)/120);
        return;
      }
      let best=recordLengths[flights.indexOf(j)];
      let m='GOLD    '+j.medals[2]+' m';
      if(best>=j.medals[2])m='PB    '+best.toFixed(1)+' m';
      if(best>0&&best<j.medals[2]&&c.speed<2.8)msg='REVERSE FOR A LONGER RUN    /    '+m+'     ·     PB    '+best.toFixed(1)+' m';
      if(c.speed>2.8)sportBanner(j.name.toUpperCase()+'     /     '+round((j.v-v)*j.sign)+' m TO LIP',m+'     ·     HOLD THROTTLE',amber,1-(j.v-v)*j.sign/100);
    }else if(abs(v)>79)msg=v>0?'LEFT FOR THE COAST    /    7    RETURN LANE    ·    T    COAST START':'RIGHT FOR THE COAST    /    6    STRATOS    ·    T    COAST START';
    else if(u< -20)msg=handling===2&&c.speed<2.7?'W + S    BURNOUT    /    ADD A OR D FOR A DONUT':'DRIFT ZONE    /    E    HANDLING     SPACE    HANDBRAKE';
  }
  if(!c.q.strip||gps||toastTime>0)return;
  if(!msg&&c.speed<6&&!c.burnout)msg='5 – 7    RAMPS     8    DRIFT     9    CRATES     0    FLYOVER     T    COAST';
  if(msg&&!driverView)label(msg,W*.5,H-40,12,cream,850,'center',false,1.26);
}

/* Three-dimensional Montgolfière envelopes with alternating fabric gores.
   A single indexed batch includes baskets and suspension cables. The
   displacement, burner cycle and phase are shared by all views. */
function buildAerostati(){
  let fleet=new Batch(),cream=rgb(0xffeec6),blue=rgb(0x153451),red=rgb(0xd53216),gold=rgb(0xff9c13);
  const shapes=[
    [1.25,3.85],[1.33,4.56],[2.73,6.1],[4.31,8.05],[6.33,10.49],[8.28,13.04],
    [9.59,15.64],[10.22,18.09],[10.31,20.63],[9.88,23.12],[8.91,25.27],
    [7.38,27.13],[5.31,28.39],[2.91,29.12],[1.05,29.42],[0,29.44]
  ];
  const spots=[
    [37,52,719,1.07,[red,gold,red,cream]],
    [40,98,571,.81,[blue,cream,gold,blue]],
    [301,86,653,1.08,[blue,red,gold,red]],
    [383,55,636,.71,[gold,cream,red,cream]],
    [165,83,1153,1.07,[blue,cream,rgb(0x149785),cream]]
  ];
  for(let i=0;i<spots.length;i++){
    const [x,y,z,s,palette]=spots[i],p={x,y,z,h:.33+i*1.87},start=fleet.p.length/3;
    const panels=20,angles=panels*3;
    // Round out the main fabric between the vertical load tapes.
    function cloth(k,n){
      let [r,h]=shapes[n],angle=k*tau/angles+p.h;
      let puff=(k%3===0?.978:1.011);
      return V(x+s*r*puff*sin(angle),y+s*h,z+s*r*puff*cos(angle));
    }
    for(let j=0;j<panels;j++){
      for(let n=0;n<shapes.length;n++){
        let tint=palette[j%4];
        if(n===1||n===13)tint=blue;
        if(n===2||n===12)tint=j%2?blue:cream;
        if(n===0||n>=14)tint=gold;
        for(let w=0;w<=3;w++){
          let k=fleet.p.length/3;
          fleet.vert(cloth(3*j+w,n),gain(tint,w===0||w===3?.86:1));
          if(n&&w)fleet.join(k-5,k-4,k,k-1);
        }
      }
    }
    const pt=(u,v,w)=>offset(p,u*s,v*s,w*s);
    fleet.box(p,2.21*s,1.23*s,1.81*s,rgb(0x6b3f1a),0,.64*s);
    fleet.box(p,2.39*s,.195*s,2.02*s,blue,0,1.29*s);
    fleet.beam(pt(0,2.93,0),pt(0,3.37,0),.45*s,blue,6,.36*s);
    for(let j=0;j<8;j++){
      let a=j*tau/8;
      fleet.beam(pt(sin(a),1.29,.86*cos(a)),pt(1.45*sin(a),4.72,1.45*cos(a)),.054*s,blue,3);
    }
    for(let j=start;j<fleet.p.length/3;j++){
      fleet.u[j*2]=i*3.91+.67;
      fleet.u[j*2+1]=(fleet.p[3*j+1]-y)/s;
    }
  }
  let vs='uniform float uTime;\n'+vertex.replace('P=p.xyz;',`
    float t=uTime*.146+uv.x;
    p.y+=1.47*sin(t)+.71*cos(t*1.93);
    p.xz+=vec2(.41,.91)*(10.*sin(t*.33)+.041*uv.y*sin(t*.89));
    P=p.xyz;`);
  mats.aloft=shader(`
    float sun=sat(dot(n,uSun)*.62+.52);
    float rim=sq(1.-abs(dot(n,D)));
    float through=sat(dot(D,sourceLight()));
    float k=pow(sat(sin(uTime*.81+UV.x)),12.);
    float fabric=smoothstep(3.,4.6,UV.y);
    float glow=(.17+.81*k)*sat(1.43-UV.y*.054)*fabric;
    vec3 key=vec3(1.04,.738,.483)*(.72*sun+.67*through*through*rim);
    col=C*(vec3(.536,.526,.532)+key*directLight()+rim*.17);
    col*=1.-.68*uClimate.z;
    col+=vec3(.99,.43,.048)*glow*(.36+.51*uClimate.z)*(.59+.59*C.r);
    col=haze(col,D,dist*.82);
  `,{},vs);
  let m=fleet.mesh('aloft');m.geometry.boundingSphere.radius+=13;
}
