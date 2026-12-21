'use strict';
// Share one set of six loads across lamps, glass, metal and trim. Vela uses
// authored offsets. The classic body still uses a continuous displacement.
const blankTransfer=new Float32Array(32);
function fitBodyDamage(body,sculpted=false){
  const rubMap=U(blankTransfer);
  let left=U(V()),right=U(V()),strength=U(0),detached=U(0);
  const declarations=`
    uniform float hasDent;
    uniform vec4 rubMap[8];
    uniform vec3 leftSide,rightSide;
    varying vec3 localMetal;
    varying vec3 unbent,bent;
    varying float scuff;
  `;
  const curve=`
    localMetal=position;
    scuff=0.;
    vec3 displaced=position;
    if(hasDent>.001){
      float h=position.y,w=position.x,z=position.z;
      vec3 zones=mix(leftSide,rightSide,smoothstep(-.49,.49,w));
      float end=mix(zones.x,zones.z,step(0.,z));
      float corner=smoothstep(1.18,2.33,abs(z));
      float sill=smoothstep(.54,.913,abs(w))*(1.-smoothstep(.58,1.61,abs(z)));
      float spread=1.-smoothstep(.835,1.131,h);
      float side=zones.y*sill;
      float crease=sin(w*15.+z*8.+h*13.)*.026+sin(z*35.+h*9.-w*4.)*.011;
      float crush=(end*corner+side)*spread;
      // One continuous displacement keeps the lamp, bumper, plate and
      // adjoining paint on the same fold. Leave the wheel arches supported.
      float buckle=.36+.64*abs(w);
      float fold=smoothstep(.43,.48,h+crease)*(1.-smoothstep(.52,.68,h+crease));
      float compression=end*corner*spread;
      displaced.z-=sign(z)*compression*(.205+.061*buckle+.071*fold+crease);
      displaced.x-=sign(w)*(.137*side*spread*(1.+.51*fold)+.087*compression*abs(w));
      displaced.y+=(crease+.069*sin(8.6*h+z*.83)+.022*fold+.015)*crush;
      float hood=smoothstep(.67,.788,h)*(1.-smoothstep(.871,1.,h));
      displaced.y+=end*hood*smoothstep(1.25,1.46,abs(z))*(1.-smoothstep(1.46,2.07,abs(z)))*(.083+crease);
      // A bent riser twists the wing down on its own side.
      float wing=smoothstep(.878,1.,h)*smoothstep(1.55,1.832,z)*zones.z;
      displaced.y-=wing*(.043+.11*w*w+.037*(z-2.));
      displaced.z-=wing*(.137+.16*abs(w));
      float mirror=side*smoothstep(.943,1.09,abs(w))*smoothstep(.68,.81,h);
      displaced.y-=mirror*.123;displaced.z+=mirror*.117;
      scuff=crush;
    }
    vec4 p=modelMatrix*vec4(displaced,1.);
  `;
  const normal=`
    if(hasDent>.001){
      // Rotate the smoothed original normal by the shortest rotation
      // between this triangle's old and new planes. No per-tick mesh
      // rebuild. Keep translation out of both derivatives for precision.
      vec3 before=cross(dFdx(unbent),dFdy(unbent));
      vec3 after=cross(dFdx(bent),dFdy(bent));
      before*=inversesqrt(max(1e-22,dot(before,before)));
      after*=inversesqrt(max(1e-22,dot(after,after)));
      vec3 spin=cross(before,after);
      float similarity=dot(before,after);
      vec3 tangent=cross(spin,n);
      vec3 moved=n+tangent+cross(spin,tangent)/max(.076,1.+similarity);
      n=normalize(mix(n,moved,.917*smoothstep(.0,.26,scuff)*smoothstep(-.94,-.47,similarity)));
    }
  `;
  const finish=`
    // One candidate per adjacent face. Read these only in the worn
    // material. The intact fast program has no extra texture or loop.
    int aIndex=localMetal.z<0.?0:1;
    int bIndex=localMetal.x<0.?2:3;
    vec4 ra=rubMap[aIndex],rb=rubMap[bIndex];
    vec4 ca=rubMap[aIndex+4],cb=rubMap[bIndex+4];
    vec2 aDelta=localMetal.xz-ra.xy,bDelta=localMetal.xz-rb.xy;
    vec2 aa=aDelta/vec2(max(.123,abs(ra.w)),.325);
    vec2 bb=bDelta/vec2(.294,max(.123,abs(rb.w)));
    float pa=ca.a*(1.-smoothstep(.081,1.24,dot(aa,aa)));
    float pb=cb.a*(1.-smoothstep(.081,1.24,dot(bb,bb)));
    float imprint=max(pa,pb);
    if(scuff>.026||imprint>.018){
      bool door=pb>pa;
      vec4 donor=door?cb:ca;
      vec4 stamp=door?rb:ra;
      float h=localMetal.y;
      float u=imprint>.012?(door?bDelta.y:aDelta.x):
        mix(localMetal.x,localMetal.z,1.-smoothstep(1.15,1.975,abs(localMetal.z)));
      u*=stamp.w<0.?-1.:1.;
      float level=imprint>.012?stamp.z:.43;
      float stroke=h-level+.017*u+.0011*sin(u*8.+.9)+.0006*sin(u*42.);
      vec2 sampleAt=vec2(u+.286*localMetal.z,h+.055*u);
      vec3 pocks=texture2D(grain,sampleAt*2.34).rgb;
      vec3 grainLine=texture2D(grain,vec2(.472*u,7.616*stroke+.009*pocks.g)).rgb;
      vec3 dust=texture2D(grain,vec2(.593*u,1.225*stroke)).rgb;
      float strength=smoothstep(.057,.91,scuff);
      float pressure=max(.37*strength,imprint);
      float edge=abs(stroke+.028*(dust.g-.48));
      float width=.024+.086*pressure;
      pressure*=1.-smoothstep(.021,width+.013,edge);
      float taper=smoothstep(.241,.592,dust.r+.198*grainLine.b);
      float scratch=pressure*taper*smoothstep(.54,.746,grainLine.r+.046*pocks.g);
      float dark=pressure*taper*smoothstep(.561,.757,grainLine.b);
      float peel=pressure*smoothstep(.642,.775,pocks.b*.73+dust.r*.32);
      float chip=smoothstep(.709,.88,pocks.r+.052*dust.g)*strength;
      vec3 alloy=vec3(.43,.456,.486)*(.561+.416*pocks.r+.217*max(.0,n.y));
      float exposure=.46+.39*light+.133*max(0.,dot(n,uSun))*directLight();
      vec3 transfer=donor.rgb*exposure+vec3(.037,.041,.045)*pocks.g;
      float stripe=abs(fract((stroke+.0017*dust.b)*67.)-.5);
      float wire=1.-smoothstep(.038,.188,stripe);
      wire*=1.-smoothstep(.001,.009,fwidth(stroke));
      vec3 primer=mix(alloy,transfer,smoothstep(.017,.22,imprint)*.876);
      col*=1.-strength*(.018+.081*pocks.r);
      col=mix(col,vec3(.041,.038,.042),.81*dark);
      col=mix(col,primer,max(scratch,peel)*.926);
      col=mix(col,alloy,max(.72*chip,.778*wire*pressure*taper*smoothstep(.27,.655,dust.g)));
    }
  `;
  const wearTrim=`
    if(scuff>.145){
      float s=smoothstep(.196,.86,scuff);
      vec3 chip=texture2D(grain,vec2(localMetal.x+localMetal.z,localMetal.y*1.7)).rgb;
      float scratch=smoothstep(.732,.858,chip.g);
      col=mix(col*(1.-s*.21),vec3(.382,.388,.401)*(.46+chip.b),s*scratch*.64);
      if(UV.x>2.51){
        float glitter=smoothstep(.704,.8,chip.b)*s;
        col=mix(col,vec3(.249,.265,.279)+.16*chip.r,glitter);
      }
    }
  `;
  const fracture=`
    if(scuff>.20){
      vec2 s=vec2(localMetal.x+localMetal.z*.13,localMetal.y);
      vec3 cut=texture2D(grain,s*2.21).rgb;
      float cell=fract(10.8*s.x+7.25*s.y+cut.g*.353);
      float broken=smoothstep(.21,.76,scuff+.11*cut.r+.12*step(.51,cell));
      vec3 lens=vec3(.038,.028,.034)+cut.b*vec3(.051,.047,.053);
      lens+=vec3(.23,.21,.217)*smoothstep(.922,.999,cell)*cut.r;
      col=mix(col,lens,broken);
    }
  `;
  let programs=new Map(),skins=[];
  body.traverse(o=>{
    if(!o.isMesh||!o.material?.isShaderMaterial)return;
    let m=o.material;
    if(!programs.has(m)){
      const lamp=m===mats.lit||m.uniforms.uBrake!==common.uBrake;
      const paint=m.uniforms.uPaint!==common.uPaint;
      const glazed=sculpted&&m===mats.glass;
      const layer=glazed?laminated:lamp?fracture:paint?finish:m===mats.trim?wearTrim:'';
      const framed=paint&&sculpted&&!(window.runQA&&options.folds==='0');
      let surface=new T.ShaderMaterial({
        uniforms:{...m.uniforms,rubMap,leftSide:left,rightSide:right,hasDent:strength,detached},
        vertexShader:(sculpted?keyAttributes:'')+declarations+m.vertexShader.replace(
          'vec4 p=modelMatrix*vec4(position,1.);',('unbent=mat3(modelMatrix)*position;'+(sculpted?keyDisplacement:curve)+'bent=mat3(modelMatrix)*displaced;')),
        fragmentShader:declarations+m.fragmentShader.replace('vec3 n=normalize(N);','vec3 n=normalize(N);'+(paint&&!framed?normal:'')).replace(
          'gl_FragColor=vec4(col,1.);',layer+(glazed?'gl_FragColor=vec4(col,min(1.,paneAlpha));':'gl_FragColor=vec4(col,1.);')),
        side:glazed?T.FrontSide:m.side,transparent:glazed,forceSinglePass:true
      });
      if(framed)surface.vertexShader=foldedShader(surface.vertexShader);
      // Layer ID for building the lightweight shared team geometry.
      surface.userData.part=paint?-1:m===mats.glass?-2:m===mats.lit?-4:
        lamp?-3:m.uniforms.carplate!==common.carplate||m===mats.plate?-5:m===mats.vent?1:0;
      programs.set(m,surface);
    }
    o.material=programs.get(m);
    if(sculpted&&m!==mats.glass)skins.push({o,clean:m,loaded:o.material});
  });
  body.brandPanels=skins;
  return function(d,bits=0,abrasion=null){
    rubMap.value=abrasion||blankTransfer;
    detached.value=bits;
    strength.value=max(bits ? .01 : 0,d[0],d[1],d[2],d[3],d[4],d[5]);
    left.value.set(d[0],d[2],d[4]);
    right.value.set(d[1],d[3],d[5]);
  };
}
function repairInPlace(c,notify=true){
  if(c.wreck && notify){say("Beyond repair   /   R to restart");return;}
  c.dents.fill(0);c.abrasion=null;c.revision++;c.coach=null;c.damageMask=0;c.clink=null;
  if(c===player)displayLooseParts(c);
  c.impact=c.kick=c.grind=0;
  c.strike=null;c.rub=null;
  if(notify)say('Bodywork restored',1.56);
}
// One dynamic draw for short trails of hot metal, splinters and water spray.
// Reuse all storage, including impact fragments, on a fixed-size ring.
const fragments=[];
let shardMesh, shardData, shardColor, shardCursor=0, lastStrike=null, rubTime=0;
function initDebris(){
  const n=144,base=new T.PlaneGeometry(2,2),g=new T.InstancedBufferGeometry();
  shardData=new Float32Array(n*6);
  shardColor=new Float32Array(n*6);
  g.setIndex(base.index);
  g.setAttribute('position',base.attributes.position);
  // A segment and a tint/shape tuple are shared with the 12 s history.
  // Project the streak in eye space. Glass and trim tumble independently.
  for(const [array,k,l] of [[shardData,'head','tail'],[shardColor,'tint','shape']]){
    const buffer=new T.InstancedInterleavedBuffer(array,6,1);
    buffer.setUsage(T.DynamicDrawUsage);
    g.setAttribute(k,new T.InterleavedBufferAttribute(buffer,3,0));
    g.setAttribute(l,new T.InterleavedBufferAttribute(buffer,3,3));
  }
  for(let i=0;i<n;i++)fragments.push({life:0});
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{light:atmosphere},
    vertexShader:`
      attribute vec3 head,tail,tint,shape;
      varying vec2 arc;
      varying vec4 colour;
      varying float kind;
      uniform vec4 light;
      void main(){
        vec3 a=(viewMatrix*vec4(head,1.)).xyz;
        vec3 b=(viewMatrix*vec4(tail,1.)).xyz;
        arc=position.xy;
        float f=shape.z;
        kind=shape.x;
        float angle=shape.y;
        bool ember=kind<.5;
        bool chip=kind>1.5;
        vec2 axis=chip?vec2(cos(angle),sin(angle)):normalize(a.xy-b.xy+vec2(.00001));
        vec2 across=vec2(-axis.y,axis.x);
        float radius=chip?mix(.012,.041,kind-2.):ember?.013:.012;
        float lengthHalf=chip?radius*1.71:max(radius,.51*length(a.xy-b.xy));
        if(chip)radius*=.24+.76*abs(cos(angle*1.39));
        radius=max(radius,-a.z*.00047);
        vec3 eye=mix(a,b,.5);
        eye.xy+=axis*lengthHalf*arc.x+across*radius*arc.y;
        vec3 c=tint;
        if(chip){
          c*=.774+.23*sin(angle*1.71)+.066*f;
          c+=pow(abs(cos(angle*.73)),22.)*vec3(.76,.73,.67);
        }
        c*=1.-(ember?.0:.67)*light.z;
        colour=vec4(c,smoothstep(0.,.32,f)*smoothstep(.35,1.25,-a.z));
        gl_Position=projectionMatrix*vec4(eye,1.);
      }`,
    fragmentShader:`
      varying vec2 arc;
      varying vec4 colour;
      varying float kind;
      void main(){
        vec4 c=colour;
        if(kind<1.5){
          float edge=1.-abs(arc.y);
          float fade=smoothstep(-1.,.55,arc.x);
          c.a*=edge*(.22+.78*fade);
          if(kind<.5)c.rgb+=vec3(.86,.56,.26)*edge*fade;
        }else{
          if(arc.y>min(.68+.53*arc.x,.69-.59*arc.x)||arc.x+.51*arc.y>1.)discard;
          if(arc.y<-.66)c.rgb*=.57;
        }
        gl_FragColor=c;
      }`
  });
  shardMesh=new T.Mesh(g,material);shardMesh.renderOrder=5;
  scene.add(shardMesh);
  shardMesh.frustumCulled=false;shardMesh.visible=false;
}
function showFragments(count){
  shardMesh.visible=!!count;
  if(!count)return;
  let g=shardMesh.geometry;
  g.instanceCount=count;
  g.attributes.head.data.needsUpdate=g.attributes.tint.data.needsUpdate=true;
}
function scatter(contact,c,count,drag=false){
  let {x,y,z,nx,nz,kind}=contact;
  let wet=kind==='water',steel=kind==='steel'||kind==='vehicle',wood=kind==='wood'||kind==='crate';
  let load=drag?.68:clamp(contact.force/21,.31,1);
  let range=(k)=>k*(2*fxRandom()-1);
  for(let j=0;j<count;j++){
    let a=fragments[shardCursor++%fragments.length];
    const car=kind==='vehicle'||(!drag&&!wet&&!wood&&contact.force>13);
    const glass=car&&j%3===1,trim=car&&j%3===2;
    const hot=!glass&&!trim&&!wet&&!wood&&(steel||fxRandom()>.78);
    let u=load*(.74+fxRandom()*12),v=range(13)*load;
    // A broad bumper impact sheds fragments at both lamp corners.
    // Hitting a sill or a narrow corner has one smaller source.
    let side=car&&abs(contact.front)>1.68&&abs(contact.side)<.41?(j%2?1:-1):0;
    if(side)v=side*load*(2.2+fxRandom()*7.8);
    a.x=x+range(wet?.92:.18)-nz*side*.805;
    a.z=z+range(wet?.97:.18)+nx*side*.805;
    a.y=y+range(.17)+(hot?-.19:.12);a.floor=min(c.y,y-.22);
    a.vx=nx*u-nz*v+c.vx*(car?.76:drag?.24:.33)+range(wet?4:1.4);
    a.vz=nz*u+nx*v+c.vz*(car?.76:drag?.24:.33)+range(wet?4:1.4);
    a.vy=(wet?1.2:.5)+load*fxRandom()*(hot?5.22:5.68);
    a.hot=hot;a.life=a.full=(hot?.21:wet?.32:.435)+fxRandom()*(wet?.23:.33);
    a.tint=glass?[.65,.77,.84]:trim?(j%4?[.076,.069,.083]:[.59,.063,.02]):hot?[1.16,.38+fxRandom()*.28,.026]:wet?[.76,.86,1]:wood?[.51,.28,.133]:[.54,.49,.46];
    a.kind=hot?0:wet?1:2+fxRandom()*(trim?1:.71);
    a.angle=range(PI);a.spin=range(36);
    a.bounce=0;
  }
}
function crashEffects(c,dt){
  let e=c.strike;
  rubTime-=dt;
  if(e&&lastStrike!==e){
    lastStrike=e;
    if(e.kind!=='landing'&&e.kind!=='cone'&&e.kind!=='tire'&&e.force>2.57)scatter(e,c,min(150,round(6+e.force*6.2)));
    let n=e.kind==='water'?7:e.kind==='vehicle'?9:e.force>9?4:1;
    // Short vibration for controllers that expose the standard dual motor.
    if(pad?.vibrationActuator?.playEffect&&!window.runQA&&e.force>4){
      const f=clamp(e.force/26);
      try{pad.vibrationActuator.playEffect('dual-rumble',{duration:round(51+185*f),
          strongMagnitude:f*.84,weakMagnitude:.16+.54*f}).catch(()=>{});}catch{}
    }
    for(let j=0;j<n&&e.force>3.4;j++){
      let a=smoke.find(s=>!s.visible);if(!a)break;
      a.visible=true;
      a.position.set(e.x+fxRandom()-.5,e.y+fxRandom()*.15,e.z+fxRandom()-.5);
      a.userData={age:fxRandom()*.28,wind:e.nx*.85+fxRandom()*.73,strength:min(.36,e.force*.023)};
      a.material.color.setHex(e.kind==='water'?0xe3f8ff:e.kind==='steel'||e.kind==='vehicle'?0x96969c:0xb39170);
      a.material.rotation=fxRandom()*tau;
      a.material.opacity=.17;
      a.scale.setScalar(.66+fxRandom()*.5);
    }
  }
  if(rubTime<=0&&c.grind>.11&&c.rub){
    scatter(c.rub,c,round(2+7*c.grind),true);rubTime=.031;
  }
  if(rubTime<=0&&c.wet&&c.speed>1.1){
    scatter({x:c.x,z:c.z,y:.09,nx:0,nz:0,kind:'water',force:1+c.speed*.59},c,6);rubTime=.056;
  }
  if(c.cascade&&activeUnit(c)&&unit.scatter!==c.cascade){
    let f=unit.scatter=c.cascade;
    scatter(f,unit.cars[f.by],min(49,round(7+f.force*3.41)));
  }
  let count=0;
  for(let a of fragments){
    if(a.life<=0)continue;
    let k=count*6;
    a.life-=dt;
    if(a.life<=0)continue;
    count++;
    let f=a.life/a.full;
    a.vy-=dt*14;
    a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;
    if(a.y<a.floor&&a.vy<0){
      a.y=a.floor+.02;a.vy*=-.37;a.vx*=.72;a.vz*=.72;
      if(++a.bounce>1)a.life=0;
    }
    let len=a.kind<1.5?(a.hot?.028:.017):0;
    a.angle+=dt*a.spin;
    shardData[k]=a.x;shardData[k+1]=a.y;shardData[k+2]=a.z;
    shardData[k+3]=a.x-a.vx*len;shardData[k+4]=a.y-a.vy*len;shardData[k+5]=a.z-a.vz*len;
    for(let j=0;j<3;j++)shardColor[k+j]=a.tint[j]*(.66+.41*f);
    shardColor[k+3]=a.kind;shardColor[k+4]=a.angle;shardColor[k+5]=f;
  }
  showFragments(count);
}
function viewShock(c,cam,inside){
  if(c.kick<.007&&c.grind<.01)return;
  let t=simTime,noise=c.grind*.0036*sin(t*143),k=c.kick*(inside?.030:.056);
  cam.translateX(k*(c.kickX+.3*cos(t*82))+noise);
  cam.translateY(k*(.8*sin(t*67)-.21)+noise);
  cam.translateZ(k*c.kickZ*1.68);
  if(c.strike?.kind==='vehicle'||c.strike?.kind==='stone'){
    cam.translateX(k*c.kickX*1.44);cam.rotateX(k*.263);
  }
  cam.rotateZ(k*(.26*sin(t*46)-c.kickX*.38)+noise*.27);
  cam.rotateX(k*(.26*cos(t*61)+c.kickZ*.26));
}
