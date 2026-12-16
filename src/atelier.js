'use strict';
// Stamp the same three cuts into the steering boss, centre caps and rear script.
function atelierEmblem(batch,x,y,z,w,metal){
  for(let i=0;i<3;i++){
    let a=x+(i*.315-.55)*w;
    batch.face(V(a,y-w*.24,z),V(a+w*.228,y-w*.24,z),V(a+w*.45,y+w*.24,z),V(a+w*.222,y+w*.24,z),metal);
  }
}
function wheelFinishes(world,wheel,b,metal,accent,style){
  const ink=rgb(0x10131a),amberGold=rgb(0xe2ac62),black=rgb(0x03060a);
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  let g=canvas.getContext('2d');
  function ellipse(r,fill){
    g.fillStyle=fill;g.beginPath();g.arc(256,256,r,0,tau);g.fill();
  }
  let ring=g.createLinearGradient(80,70,390,440);
  for(let [k,v] of [[0,'#66666d'],[.17,'#f2f3fa'],[.4,'#7f807e'],[.56,'#28292f'],[.88,'#b0a69d'],[1,'#fff7dd']])ring.addColorStop(k,v);
  ellipse(254,ring);ellipse(239,'#171821');ellipse(228,'#b59664');ellipse(224,'#10131b');
  g.save();g.beginPath();g.arc(256,256,220,0,tau);g.clip();
  for(let i=0;i<512;i+=12)for(let j=0;j<512;j+=12){
    g.fillStyle=((i+j)%24)?'#171c23':'#1f252e';
    g.fillRect(i,j,11,10);
  }
  g.restore();
  for(let j=0;j<3;j++){
    let x=111+84*j,y=270;
    g.fillStyle=['#fc673b','#ffb551','#fff4ce'][j];
    g.beginPath();g.moveTo(x,y);g.lineTo(x+63,y);g.lineTo(x+123,y-132);g.lineTo(x+60,y-132);g.fill();
  }
  g.fillStyle='#f4f1e9';g.textAlign='center';g.font='italic 900 66px Arial';g.fillText('AURORA',256,347);
  for(let i=0;i<3;i++){g.fillStyle=['#64c598','#ffffef','#eb4539'][i];g.fillRect(185+47*i,375,47,9);}
  for(let j=0;j<3;j++){
    let y=j*164;
    g.fillStyle='#090e15';g.fillRect(514,y,510,161);
    g.fillStyle=['#7dedda','#ff7350','#e9bc73'][j];g.fillRect(523,y+12,8,136);
    g.fillStyle='#f7edda';g.font='italic 900 92px Arial';g.fillText(classes[j].toUpperCase(),777,y+99,436);
    g.font='bold 27px Arial';g.fillStyle='#b2bec2';g.fillText(['S T R A D A   •   V 8','C O R S A   •   V 1 0','T U R I S M O   •   V 6'][j],777,y+141);
  }
  let crest=new T.CanvasTexture(canvas);crest.anisotropy=2;
  let mat=new T.ShaderMaterial({
    uniforms:{decal:U(crest),style,uClimate:atmosphere},
    vertexShader:'varying vec2 pin;void main(){pin=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D decal;uniform float style;uniform vec4 uClimate;varying vec2 pin;
    void main(){
      vec2 p=pin.x<.51?pin:vec2(pin.x,pin.y-style*164./512.);
      vec4 s=texture2D(decal,p);if(s.a<.5)discard;
      gl_FragColor=vec4(s.rgb*(.96-.24*uClimate.z)+.057*smoothstep(.4,1.,pin.y),1.);
    }`
  });
  function plaque(parent,x,y,z,w,h,sign){
    let area=new Batch();
    area.face(V(x-w/2,y-h/2,z),V(x+w/2,y-h/2,z),V(x+w/2,y+h/2,z),V(x-w/2,y+h/2,z),
      white,sign?.49:.5,sign?.30:1,sign?.508:0,sign?.694:0);
    area.mesh(mat,parent);
  }
  plaque(wheel,0,0,.043,.079,.079,false);
  // Machine-turned outer edge, inset boss and two thumb rotaries.
  for(let i=0;i<64;i++){
    let a=tau*i/64,A=tau*(i+1)/64;
    const at=(r,t,z)=>V(r*sin(t),r*cos(t),z);
    for(let [r,R,z,Z,c] of [[.04,.045,.042,.04,metal],[.045,.052,.04,.032,black],[.057,.06,.031,.029,metal]])
      b.face(at(r,a,z),at(r,A,z),at(R,A,Z),at(R,a,Z),c);
    if(i%2===0)b.beam(at(.064,a,.029),at(.064,A,.029),.00083,accent,4);
  }
  for(let side of [-1,1]){
    let x=.10*side,y=-.032;
    b.beam(V(x,y,.008),V(x,y,.031),.0195,black,18);
    b.beam(V(x,y,.031),V(x,y,.034),.0165,side===1?rgb(0xb53217):metal,18);
    b.beam(V(x,y,.034),V(x,y,.035),.012,ink,18);
    b.beam(V(x,y+.005,.036),V(x+.003,y+.014,.036),.0016,amberGold,4);
    for(let j=0;j<14;j++){
      let angle=j*tau/14;
      b.beam(V(x+.018*cos(angle),y+.018*sin(angle),.025),V(x+.018*cos(angle),y+.018*sin(angle),.031),.001,metal,4);
    }
  }
  // Passenger-side identification plate and polished lower rim.
  let panel=new Batch();
  panel.box(origin,.157,.054,.006,metal,.609,-.231,-.661);
  panel.box(origin,.153,.05,.005,black,.609,-.231,-.657);
  panel.mesh(badgeMetal(),world);
  plaque(world,.609,-.231,-.653,.15,.047,true);
}
function badgeMetal(){
  return shader('col=C*(.72+.24*abs(n.y));');
}
function sportDetails(wing){
  let graphite=rgb(0x15181e),titanium=rgb(0x848689);
  for(let s of [-1,1]){
    for(let j=0;j<4;j++){
      let z=.475+j*.08;
      let a=bodyPoint(z,11,s),b=bodyPoint(z,12,s);
      a.x+=.043*s;b.x+=.049*s;b.z+=.074;
      wing.beam(a,b,.012,graphite,6);
      wing.beam(a.clone().add(V(.007*s,0,0)),b.clone().add(V(.008*s,0,0)),.007,titanium,4);
    }
    for(let j=0;j<7;j++){
      let z=.86+j*.104;
      let a=bodyPoint(z,0),p=bodyPoint(z,2,s);
      wing.beam(a.clone().add(V(0,.029)),p.clone().add(V(0,.024)),.018,graphite,5);
    }
    wing.box(origin,.075,.038,2.05,graphite,s*.951,.126,-.037);
    wing.box(origin,.041,.009,1.95,titanium,s*.992,.14,-.037);
    for(let j=0;j<2;j++)wing.box(origin,.028,.103,.35,graphite,s*(.47+j*.27),.142,2.09);
  }
}
function chassisDetail(body,classic){
  let b=new Batch(),rubber=rgb(0x101319),steel=rgb(0x68696a),cast=rgb(0x373a3e);
  undertray(b,classic);
  for(let s of [-1,1]){
    for(let z of [-1.398,1.395]){
      let near=z<0?.966:1.017;
      const at=(a,r,d)=>V(s*d,.33+sin(a)*r,z+cos(a)*r);
      // Dark arch liners meet the sill, also seen as the axle unloads.
      loftPanel(b,(u,t)=>at(u*PI,.388,mix(.535,near-.037,t)),24,1,rubber);
      loftPanel(b,(u,t)=>at(u*PI,.389*t,.543),24,1,rubber);
      for(let a of [0,PI]){
        let p=at(a,.39,.544);
        b.face(p,at(a,.389,near-.038),at(a,.389,near-.038).add(V(0,-.17)),p.clone().add(V(0,-.17)),rubber);
      }
      b.beam(V(s*.37,.19,z-.18),V(s*.819,.282,z),.03,steel,6);
      b.beam(V(s*.37,.19,z+.18),V(s*.819,.282,z),.03,steel,6);
    }
  }
  if(!classic){
    // The rear script is applied directly in the paint shader.
    for(let j=0;j<5;j++)b.box(origin,.31,.011,.008,cast,0,.289+.028*j,2.24);
  }
  b.mesh('trim',body);
}
