'use strict';
// Both mirrors use portions of one rectilinear rear image. The wing mirror
// samples the outer field, so no second world pass is needed on the iGPU.
function interiorMirrors(b,glass,external,sideGlass){
  let dark=rgb(0x101419),alloy=rgb(0x9d9ca1),edge=rgb(0x353740),light=rgb(0x676a70);
  function shell(x,y,z,w,h,side){
    let n=52;
    function p(i,k,d){
      let u=tau*i/n,X=cos(u),Y=sin(u);
      let form=t=>Math.sign(t)*pow(abs(t),side?.60:.34);
      X=form(X);Y=form(Y);
      let veer=side?.014*X:.003*X;
      return V(x+w*X*k*(1+.025*Y),y+h*Y*k+veer,z+d+X*(side?-.041:-.011));
    }
    function uv(pt) {
      let u=(pt.x-x)/(2*w)+.5,v=(pt.y-y-(side?.014:.003)*(u-.5)*2)/(2*h)+.5;
      return side?[.013+.351*u,.083+.847*v]:[.14+.72*u,.034+.942*v];
    }
    for(let i=0;i<n;i++){
      let profile=side?[[.89,0,dark],[.93,.004,edge],[1,.001,dark],[1.075,-.017,light],[1.07,-.045,dark],[.01,-.099,dark]]:
        [[.923,0,dark],[.94,.001,light],[.959,.002,dark],[1,.001,edge],[1.025,-.003,dark],[.96,-.026,dark],[.01,-.051,dark]];
      for(let j=1;j<profile.length;j++){
        let [a,d]=profile[j-1],[A,D,col]=profile[j];
        b.face(p(i,a,d),p(i+1,a,d),p(i+1,A,D),p(i,A,D),col);
      }
      let j=glass.p.length/3;
      for(let pt of [V(x,y,z),p(i,profile[0][0],0),p(i+1,profile[0][0],0)])glass.vert(pt,white,...uv(pt));
      glass.i.push(j,j+1,j+2);
    }
  }
  b.beam(V(.386,.298,-.785),V(.38,.429,-.712),.024,dark,12,.049);
  shell(.38,.265,-.726,.176,.051,false);
  b.box(origin,.053,.012,.014,dark,.385,.214,-.729);
  b.box(origin,.007,.0028,.004,rgb(0x48fcad),.39,.211,-.72);
  b=external;glass=sideGlass;
  b.beam(V(-.46,-.185,-.702),V(-.558,-.127,-.772),.025,dark,10,.021);
  b.beam(V(-.467,-.19,-.678),V(-.585,-.134,-.774),.006,light,7,.005);
  shell(-.622,-.078,-.704,.103,.052,true);
}
function glassAndFascia(world,b,leather,spec,pilotY){
  let shade=rgb(0x11161c),hi=rgb(0x555962),chrome=rgb(0xb3b6b6),dash=rgb(0x363740);
  // Arc visor, stitched perimeter, fine silver edge on the instrument binnacle.
  for(let i=0;i<56;i++){
    let x=i*.0105-.294,X=x+.0105;
    function v(x,dy,z){
      let f=exp(-((abs(x)/.238)**4));
      return V(x,-.229+.097*f+dy,z+.05*x*x);
    }
    for(let [y0,z0,y1,z1,co] of [[-.004,-.775,.011,-.714,dash],[.011,-.714,.005,-.693,shade],[.005,-.693,.003,-.689,hi],[.003,-.689,-.008,-.699,shade]]){
      b.face(v(x,y0,z0),v(X,y0,z0),v(X,y1,z1),v(x,y1,z1),co);
    }
    if(i%2===0)b.beam(v(x,.009,-.703),v(X,.009,-.703),.00094,rgb(0xc67852),4);
  }
  // Small defroster grille tucked into the upper surface.
  for(let j=0;j<9;j++){
    let z=-1.01+j*.0118;
    for(let x=.341;x<.99;x+=.075){
      let y=-.225+(z+1.13)*.09;
      b.box(origin,.069,.004,.005,shade,x,y,z+x*x*.08);
    }
  }
  let edge=(x,z)=>V(x,-.22-.003*sin(x*12),z+x*x*.093);
  for(let x=.30;x<1.14;x+=.02){
    b.beam(edge(x,-.73),edge(x+.02,-.73),.0036,shade,6);
    if(x>.56){
      b.beam(V(x,-.284,-.706+x*x*.093),V(x+.02,-.284,-.706+(x+.02)**2*.093),.0024,chrome,6);
      for(let k=0;k<7;k++){
        let a=V(x,-.242-k*.005,-.705+x*x*.093);
        b.beam(a,V(x+.02,a.y,-.705+(x+.02)**2*.093),.0015,k===3?hi:shade,5);
      }
    }
  }
  // Left door pad, handle, triangular sail at the A-pillar.
  b.face(V(-.457,-.231,-.789),V(-.596,-.18,-.78),V(-.611,-.128,-.794),V(-.447,-.112,-.739),shade);
  for(let j=0;j<44;j++){
    let z=-.32-j*.011;
    b.beam(V(-.444,-.182,z),V(-.444,-.182,z-.0056),.00094,rgb(0xc28a58),4);
    b.beam(V(-.445,-.195,z),V(-.445,-.195,z-.011),.0029,hi,5);
  }
  let doorHandle=[V(-.475,-.282,-.472),V(-.451,-.288,-.488),V(-.428,-.267,-.552),V(-.422,-.256,-.654),V(-.451,-.239,-.723)];
  for(let j=1;j<doorHandle.length;j++)b.beam(doorHandle[j-1],doorHandle[j],.0068,hi,9,.0061);
  // A sloped windscreen with a very subtle cowl reflection, a tinted
  // frit strip and grazing sunlight. It's kept behind all interior geometry.
  let glass=new Batch(),wetView=U(null),wetBand=U(V());
  glass.face(V(-1.34,-.68,-1.74),V(2.31,-.68,-1.74),V(1.56,.67,-1.19),V(-.83,.67,-1.19));
  let mat=shader(`
    vec3 dir=vec3(dot(uSun.xz,uCar.zw),uSun.y,dot(uSun.xz,vec2(-uCar.w,uCar.z)));
    float alignment=max(0.,dot(D,normalize(vec3(dir.x,.204,dir.z))));
    float glint=pow(alignment,16.)*(1.-uTunnel);
    float sunMask=shadow(vec3(uCar.x,pilotY+1.32,uCar.y));
    float haze=glint*(.09+.91*sunMask)*directLight();
    vec2 coord=vec2(P.x,-P.y)/(-P.z);
    float dust=texture2D(grain,coord*3.61).r;
    float dashLine=coord.y+.107*exp(-abs(coord.x)*4.);
    float dash=(1.-smoothstep(.001,.007,abs(dashLine-.261)))*.029;
    float tint=smoothstep(.354,.511,-coord.y)*.19;
    float opacity=.009+.157*haze+dash+tint+smoothstep(.69,.83,dust)*.127*haze;
    col=mix(vec3(.28,.395,.48),vec3(.95,.751,.55),sat(haze*3.+dash*17.));
    ${dropsOnGlass}
    gl_FragColor=vec4(col,opacity);return;
  `,{transparent:true,depthWrite:false},vertex,{pilotY,wetView,wetBand});
  mat.fragmentShader='uniform float pilotY;uniform sampler2D wetView;uniform vec3 wetBand;\n'+mat.fragmentShader;
  let windscreen=glass.mesh(mat,world);
  windscreen.renderOrder=4;
  return {wetView,wetBand,offset:new T.Vector2()};
}
// Thin, discontinuous silver and dark edges lie on the driver side of
// the same inclined glass as the rain. Keep a clear cone around the road.
function laminatedGlass(world){
  const random=randomSource(3750),layers=[];
  for(let side of [-1,1]){
    const pts=[],tones=[];
    const x0=side<0?-.526:.778,y0=side<0?-.185:-.225;
    function line(x,y,X,Y,d){
      if(min(x,X)<-.672||max(y,Y)>.48||min(y,Y)<-.35||x*side<.233||X*side<.233)return;
      for(let j=0;j<2;j++){
        let l=j?.0023:0;
        for(let [u,v] of [[x,y+l],[X,Y+l]]){
          let z=1.458/(1.+.4074*v);
          pts.push(z*u,z*v,-z);
          tones.push(j?.054:.93,j?.083:.971,j?.108:1,d*(j?.74:1));
        }
      }
    }
    function ray(x,y,angle,length,opacity,fork=true){
      let initial=angle;
      for(let run=0;run<length;){
        let step=min(length-run,.004+random()*.023);
        angle=mix(angle,initial,.18)+random()*.42-.21;
        let X=x+cos(angle)*step,Y=y+sin(angle)*step;
        let d=opacity*(1.-.8*run/length)*(.4+.6*random());
        if(fork&&run>0&&random()<.14)ray(x,y,angle+Math.sign(random()-.5)*(.28+random()*.75),length*random()*.47,d*.82,false);
        line(x,y,X,Y,d);x=X;y=Y;run+=step;
      }
    }
    const knots=[];
    for(let i=0;i<19;i++){
      let angle=tau*(i+random()*.86)/19;
      let length=.045+.37*random()**2;
      if(i===4||i===7)length=.372;
      ray(x0,y0,angle,length,.64+.3*random());
      knots.push(angle);
    }
    for(let r of [.009,.018,.03,.052,.078]){
      let x=x0+r*cos(knots[0]),y=y0+r*sin(knots[0]);
      for(let i=1;i<=19;i++){
        let a=knots[i%19],d=r*(.61+random()*.74),X=x0+cos(a)*d,Y=y0+sin(a)*d;
        if(random()>.08+r*6)line(x,y,X,Y,.19+random()*.56);
        x=X;y=Y;
      }
    }
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setAttribute('tint',new T.Float32BufferAttribute(tones,4));
    let scale=U(0);
    let linework=new T.LineSegments(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{scale},
      vertexShader:'attribute vec4 tint;varying vec4 edge;void main(){edge=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec4 edge;uniform float scale;void main(){gl_FragColor=vec4(edge.rgb,edge.a*scale);}'
    }));
    linework.visible=false;linework.renderOrder=6;
    world.add(linework);layers.push({linework,scale});
  }
  return function(dents){
    for(let i=0;i<2;i++){
      let a=layers[i],d=max(dents[i],dents[i+2]*.74);
      a.scale.value=smooth((d-.376)/.353)*(1.-.34*atmosphere.value.z);
      a.linework.visible=a.scale.value>.01;
    }
  };
}

// Upholstered A-pillar with a twin stitched seam, an inset six-part speaker
// grille, a satin latch and a padded door rail that joins the corner glass.
function frontQuarter(b,detail){
  const tape=rgb(0x10151b),shell=rgb(0x22242a),lining=rgb(0x191b24),
    silver=rgb(0x8b8884),chrome=rgb(0xc5c4be),saddle=rgb(0x8d3d21);
  function sail(u,t,d=0){
    const foot=1-smooth(t*3.6),z=mix(-.719,-.298,t);
    const w=.067+.009*t+.042*foot;
    return V(mix(-.45,-.358,t)+w*(u-.5)+.021*foot-.008*sin(t*PI),
      -.238+.612*t-.007*u,z+.023*sin(u*PI)-.013*u+.013*sin(t*PI)+d);
  }
  for(let [l,h,c] of [[-.145,0,tape],[0,.088,lining],[.088,.851,shell],[.851,1,lining],[1,1.15,tape]]){
    loftPanel(b,(u,v)=>sail(mix(l,h,u),v),7,12,c);
  }
  for(let x of [.179,.221]){
    for(let i=0;i<48;i++)detail.beam(sail(x,i/48,.002),sail(x,(i+.585)/48,.002),.00062,x>.2?rgb(0xc4945f):rgb(0x675646),4);
  }
  // Soft transition from the door to the mirror stalk.
  b.box(origin,.151,.252,.691,tape,-.527,-.29,-.422);
  b.face(V(-.646,-.169,-.719),V(-.509,-.146,-.783),V(-.405,-.211,-.711),V(-.435,-.296,-.679),shell);
  for(let [l,h,c] of [[0,.51,shell],[.51,.595,saddle],[.595,.61,chrome],[.61,.76,tape],[.76,.8,silver],[.8,1,lining]]){
    loftPanel(b,(u,v)=>{
      let q=mix(l,h,u),d=.013*smooth(v);
      return V(-.425-.121*(1-q)*(1-q)-.016*v,-.157-.093*q*q+d,-.722+.618*v);
    },4,6,c);
  }
  const pt=(x,y,z)=>V(-.416+x,-.169+y,-.673+z);
  for(let i=0;i<9;i++){
    let k=i*.0056;
    b.beam(pt(-.006,-.005-k,.036),pt(-.006,-.005-k,.099-k),.00139,i===3?silver:lining,4);
  }
  // The two upper faces form the headliner and a narrow seal at the glass.
  function head(u,v){
    let x=mix(-.73,.91,u),h=.303-.083*x*x;
    return V(x,h+.025*v,-.646+.216*v+.141*x*x);
  }
  loftPanel(b,head,32,3,lining);
  loftPanel(b,(u,v)=>head(u,.038*v).add(V(0,-.006*v,.004)),36,1,tape);
}
