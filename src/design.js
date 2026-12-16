'use strict';
// Studio 04. Ruled surfaces reuse vertices across a section while keeping
// intentional breaks in the normals at a crease. Millimetres expressed in m.
function loftPanel(batch,sample,across,along,tint=white,repeats=1){
  const start=batch.p.length/3;
  for(let j=0;j<=along;j++)for(let i=0;i<=across;i++){
    const u=i/across,v=j/along;
    batch.vert(sample(u,v),typeof tint==='function'?tint(u,v):tint,u*repeats,v);
    let k=start+j*(across+1)+i;
    if(i&&j)batch.join(k-across-2,k-across-1,k,k-1);
  }
}
// Sweep the corners of a 2-D aperture. The lip, bevel and the back of the
// duct use identical stations so even the narrow returns meet cleanly.
function roundAperture(points,fillet=.12,steps=5){
  let ring=[],n=points.length;
  for(let i=0;i<n;i++){
    let a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n];
    for(let j=0;j<=steps;j++){
      let t=j/steps;
      ring.push(b.map((v,k)=>v+fillet*((1-t)**2*(a[k]-v)+t*t*(c[k]-v))));
    }
  }
  return ring;
}
const bonnetSeam=-1.904;
const velaLens={front:V(.737,.574,-2.203),back:V(.706,.743,2.236)};
function printLivery(){
  let c=document.createElement('canvas');c.width=1024;c.height=512;
  let g=c.getContext('2d');
  const ink='#111821',milk='#f6f1df',sand='#f3ad55';
  function text(s,x,y,size,width,col=milk,style='italic 900'){
    g.fillStyle=col;g.font=style+' '+size+'px "Segoe UI",Arial';g.textAlign='center';g.fillText(s,x,y,width);
  }
  text('AURORA',203,60,61,360);
  text('S • 08',469,60,51,157);
  text('285 / 30    ZR 20',802,57,42,370,milk,'600');
  // Two labels in the existing 106-pixel strip. The racing opponent keeps
  // the factory marque. Personal vinyl shares paint, mipmaps and damage.
  text('A U R O R A',169,175,92,313,'white','bold');
  const label='sad albert';
  g.save();
  g.lineJoin='round';g.lineWidth=9;g.strokeStyle='#111821';
  g.fillStyle='#fff6df';g.font='italic 900 101px "Segoe UI",Arial,sans-serif';
  const bounds=g.measureText(label);
  g.translate(471,178);
  g.scale(519/bounds.width,1);
  g.textAlign='left';g.strokeText(label,0,0);g.fillText(label,0,0);
  g.restore();
  g.save();g.lineJoin='round';g.lineWidth=6;g.strokeStyle='#111821';
  for(let j=0;j<3;j++){
    const x=361+j*29;
    g.fillStyle=['#ff6232','#ff9a39','#ffcf76'][j];
    g.beginPath();g.moveTo(x,178);g.lineTo(x+24,178);
    g.lineTo(x+52,112);g.lineTo(x+28,112);g.closePath();
    g.stroke();g.fill();
  }
  g.restore();
  g.fillStyle=milk;g.beginPath();g.roundRect(18,212,362,278,21);g.fill();
  g.fillStyle=ink;g.beginPath();g.roundRect(23,217,352,268,16);g.fill();
  g.fillStyle=milk;g.beginPath();g.roundRect(31,264,336,182,5);g.fill();
  text('V O L A R E   /   2 6',200,252,36,312);
  text('04',189,425,197,295,ink);
  text('A U R O R A    C O R S A',201,475,24,322,sand);
  text('VELA',669,369,134,435);
  g.fillStyle='#ed441e';g.beginPath();g.moveTo(873,369);g.lineTo(989,369);g.lineTo(1010,275);g.lineTo(894,275);g.fill();
  text('R',937,357,102,94);
  text('V 1 0     /     S C U D E R I A',718,453,43,552,milk,'700');
  const tex=new T.CanvasTexture(c);tex.anisotropy=4;
  common.badgeMap=U(tex);
  const tyreVS=vertex;
  mats.rubber=shader(`
    if(!gl_FrontFacing)n=-n;
    float light=shadow(P)*(1.-uTunnel*.89);
    vec3 rubber=C;
    float ao=.82+.18*n.y;
    float rim=pow(1.-abs(dot(D,n)),3.);
    if(UV.y>.001){
      if(UV.y<1.01){
        vec2 m=vec2(fract(UV.x*2.),.833+.158*UV.y);
        vec4 s=texture2D(badgeMap,m);
        rubber+=s.rgb*s.a*.172;
        rubber+=vec3(.025)*smoothstep(.37,.43,abs(UV.y-.5));
      }else{
        // Tyre grooves with a cross cut. Fade below a pixel.
        float g=UV.y-2.;
        float line=abs(g-.5);
        float cut=abs(fract(UV.x*60.-line*1.9)-.5);
        float channel=min(abs(line-.109),abs(line-.338));
        float edge=1.-smoothstep(.013,.027,channel);
        float slit=(1.-smoothstep(.042,.116,cut))*smoothstep(.0,.11,line);
        rubber*=1.-max(edge,slit*.77)*.51*(1.-smoothstep(.02,.16,fwidth(g)));
      }
    }
    col=(lighting(rubber,n,light)*ao+rim*vec3(.034,.042,.059))*(1.-uTunnel*.51);
    col+=pow(max(.0,dot(reflect(D,n),uSun)),29.)*.053*light*directLight();`,{},tyreVS);
  mats.rubber.fragmentShader='uniform sampler2D badgeMap;\n'+mats.rubber.fragmentShader;
}
function forgeWheel(rim,tyre,caliper,classic,half,sign,front){
  const ink=rgb(0x0d1018),blk=rgb(0x06080d),lip=rgb(0x96968f),
    blade=classic?rgb(0xc4bcaf):rgb(0x987654),copper=classic?rgb(0x96938c):rgb(0xdebd8b),
    cut=classic?rgb(0x77696a):rgb(0x453328),gun=rgb(0x36383e),iron=rgb(0x696866),
    orange=classic?rgb(0xbca271):rgb(0xf45421);
  const pos=(a,r,h)=>V(sign*(half+h),r*cos(a),r*sin(a)),N=48;
  // The tread and outer shoulder share normals. Contrasting bands make
  // the contact patch readable at chase-camera distance.
  let profile=[[-2*half,.246,0x090b10,0],[-2*half,.316,0x101216,0],
    [-2*half+.019,.346,0x15151a,2],[-2*half+.039,.35,0x222328,2.07],
    [-.039,.35,0x1b1c22,2.92],[-.014,.343,0x24252a,3],
    [-.004,.328,0x17181e,1],[.000,.318,0x17181d,.981],
    [.002,.283,0x1f2026,.06],[.001,.277,0x101319,.024],[0,.255,0x17181b,.001]];
  for(let j=1;j<profile.length;j++){
    let [x,r,c,t]=profile[j-1],[y,s,d,v]=profile[j];
    if(j===2)t=2;if(j===6)t=1;
    let k=tyre.p.length/3;
    for(let i=0;i<=N;i++){
      const a=tau*i/N,u=-sign*i/N;
      tyre.vert(pos(a,r,x),rgb(c),u,t);
      tyre.vert(pos(a,s,y),rgb(d),u,v);
      if(i)tyre.join(k+2*i-2,k+2*i-1,k+2*i+1,k+2*i);
    }
  }
  function ring(r,R,d,D,col,n=N){
    loftPanel(rim,(u,v)=>pos(u*tau,mix(r,R,v),mix(d,D,v)),n,1,col);
  }
  ring(.259,.252,.001,.006,gun);
  ring(.252,.247,.006,.007,copper);
  ring(.247,.241,.007,.004,cut);
  ring(.241,.235,.004,-.021,ink);
  ring(.235,.23,-.021,-.115,ink);
  ring(.23,0,-.115,-.12,blk);
  // Cross-drilled two-piece rotor with a dark backing bell.
  ring(.212,.206,-.075,-.067,gun);
  ring(.206,.123,-.067,-.067,iron);
  ring(.123,.082,-.067,-.058,gun);
  ring(.082,.046,-.058,-.031,ink,24);
  for(let i=0;i<32;i++){
    for(let r of [.131,.156,.184]){
      let a=i*tau/32+r*1.84;
      rim.face(pos(a-.026,r,-.066),pos(a,r-.0047,-.066),pos(a+.026,r,-.066),pos(a,r+.0047,-.066),blk);
    }
  }
  // Stationary radial caliper. The rotor turns behind it.
  for(let [r,R,z,Z,c] of [[.144,.204,-.029,-.025,orange],[.204,.212,-.025,-.036,copper],
     [.212,.211,-.036,-.094,cut],[.145,.137,-.029,-.053,cut]]){
    loftPanel(caliper,(u,v)=>pos(PI*(front?.5:1.5)+(u-.5)*1.22,mix(r,R,v)-.008*(u-.5)**2,mix(z,Z,v)-.031*abs(2*u-1)**4),12,1,c);
  }
  for(let i=-1;i<=1;i++){
    let a=PI*(front?.5:1.5)+i*.086;
    caliper.face(pos(a-.031,.16,-.022),pos(a+.017,.16,-.022),pos(a+.044,.19,-.022),pos(a,.19,-.022),rgb(0xffddb0));
  }
  // Concave, bifurcated blades. A bright machined chamfer and a darker
  // return live on different planes and pick up moving reflections.
  for(let j=0;j<5;j++){
    let a=tau*j/5;
    for(let f of [-1,1]){
      let stem=(t,u,z)=>{
        const r=.051+.194*t;
        const bend=f*(classic?.041+.116*t:.098+.289*t*t)+sign*(classic?0:.132*t);
        const w=(classic?.036-.016*t:.020-.0137*t)/r;
        return pos(a+bend+w*u,r,-.012+.028*sin(PI*t*.76)+.002*t+z);
      };
      for(let [u,U,z,Z,c] of [[-1,-.68,-.009,-.003,copper],[-.68,.55,-.003,0,blade],[.55,1,0,-.004,lip],
          [1,1,-.004,-.027,cut],[-1,-1,-.009,-.026,gun]]){
        loftPanel(rim,(s,t)=>stem(s,mix(u,U,t),mix(z,Z,t)),6,1,c);
      }
      if(!classic)loftPanel(rim,(u,t)=>pos(a+sign*.087+f*(.45+.043*t)+.11*u,.17+t*.071,-.008+.018*t),1,3,cut);
    }
    let b=a+PI*.2;
    rim.beam(pos(b,.042,.004),pos(b,.042,.012),.009,blk,6);
    rim.beam(pos(b,.042,.01),pos(b,.042,.016),.0063,lip,6);
  }
  ring(.068,.056,-.028,.007,cut,24);
  ring(.056,.026,.007,.009,gun,24);
  ring(.027,.023,.009,.013,copper,18);
  ring(.023,0,.013,.014,ink,18);
  for(let i=-1;i<=1;i++){
    const p=(y,z)=>V(sign*(half+.015),y,z*sign+i*.008);
    rim.face(p(-.008,-.007),p(.008,.001),p(.008,.007),p(-.008,-.001),copper);
  }
}

// Tapered wing. The centre bends down to keep the third brake light in
// view. The two end fences carry a fine accent in the team's three colours.
function undertray(b,classic){
  const graphite=rgb(0x232735),trim=rgb(0x383c46),iron=rgb(0x515466),
    dull=rgb(0x69655b),bright=rgb(0xbbb3a5),heat=rgb(0xa46a43),satin=rgb(0x8b8581),
    dark=rgb(0x11141a),gold=rgb(0xd79d52);
  b.box(origin,1.42,.056,3.74,dark,0,.137,.025);
  b.box(origin,.49,.041,2.53,graphite,0,.101,-.27);
  // Cooling plate nested into the mat under the front splitter.
  for(let j=0;j<7;j++){
    b.box(origin,.458-j*.016,.015,.037,iron,0,.087,-1.77+j*.056);
  }
  for(let s of [-1,1]){
    function skid(u,t,dy=0){
      const q=mix(-1.974,1.862,t),w=1-smooth((abs(q)-.784)/.343);
      const ridge=.015*smooth((q-.47)/.3);
      return V(s*mix(.244+.071*(1-w),.582+.197*w,u),
        .098-.021*sin(PI*u)+ridge+.036*smooth((abs(q)-1.42)/.65)+dy,q);
    }
    for(let i=0;i<7;i++){
      const hi=i===0||i===6;
      loftPanel(b,(u,v)=>skid((i+u*.96)/7,v),1,14,hi?trim:graphite);
      if(i===1||i===4||i===6)loftPanel(b,(u,v)=>skid((i+u*.39)/7,.13+v*.647,-.011*sin(PI*u)),2,6,i===6?iron:trim);
    }
    for(let t of [.12,.277,.654,.826])for(let u of [.093,.908]){
      const bolt=skid(u,t,-.015);
      b.beam(bolt,bolt.clone().add(V(0,.022,0)),.016,satin,5);
      b.face(bolt.clone().add(V(-.012,0,-.012)),bolt.clone().add(V(.012,0,-.012)),
          bolt.clone().add(V(.012,0,.012)),bolt.clone().add(V(-.012,0,.012)),dull);
    }
    // Tubes join the twin mufflers via a formed X section.
    const line=[
      [-1.68,.23,.022,iron],[-1.49,.143,.033,dull],[-1.34,.167,.047,heat],[-1.23,.172,.066,satin],
      [-.973,.172,.063,dull],[-.885,.171,.04,heat],[-.662,.17,.039,dull],[-.398,.037,.042,iron],
      [-.296,.038,.043,heat],[.002,.161,.04,dull],[.603,.161,.04,satin],[.751,.179,.045,heat],
      [.943,.285,.041,dull],[1.21,.399,.045,satin],[1.35,.452,.073,iron],[1.64,.47,.064,dull],
      [1.767,.496,.043,heat],[1.95,.569,.042,dull],[2.118,classic?.632:.64,.047,iron]
    ];
    let last=null;
    for(let [i,[z,x,r,c]] of line.entries()){
      let y=.109+.021*(r>.06)+.176*smooth((z-1.74)/.392)+.022*smooth((-z-1.3)/.34);
      let p=V(s*x,y,z);
      if(last){
        b.beam(last,p,line[i-1][2],c,8,r);
        if([4,6,10,14,16].includes(i)){
          b.beam(p,p.clone().add(V(0,0,.022)),r+.007,bright,7);
        }
      }
      last=p;
    }
    for(let z of [-.71,.38]){
      b.beam(V(.006,.042,z-.051),V(s*.355,.069,z+.061),.016,iron,5);
    }
    b.box(origin,.214,.073,.496,trim,s*.475,.124,1.466);
    for(let j=0;j<2;j++)b.box(origin,.211,.012,.033,satin,s*.47,.067,1.35+j*.264);
    for(let j=0;j<5;j++)b.box(origin,.121,.023,.026,iron,s*.38,.075,-1.44+j*.071);
    b.beam(V(s*.083,.072,.94),V(s*.482,.085,.627),.023,classic?iron:gold,6);
    b.beam(V(s*.079,.065,1.162),V(s*.388,.078,1.676),.028,iron,6);
  }
  b.box(origin,.314,.065,.462,trim,0,.099,1.235);
  for(let i=0;i<8;i++)b.box(origin,.26,.041,.029,i%3?dull:satin,0,.067,1.037+i*.052);
  b.box(origin,.226,.024,.98,dark,0,.063,.295);
  for(let i=0;i<6;i++)b.box(origin,.172,.027,.033,iron,0,.056,.451+i*.052);
}
