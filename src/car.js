'use strict';
// Vela S • hand lofted, section curves are in metres, nose toward -Z.
const shell = [
  // z, half-width, hood, shoulder, glass base, canopy height, roof half-width
  [-2.28, 0.65, 0.39, 0.38, 0.38, 0.39, 0.48],
  [-2.24, 0.797, 0.495, 0.495, 0.477, 0.495, 0.51],
  [-2.09, 0.924, 0.57, 0.596, 0.545, 0.57, 0.62],
  [-1.84, 0.969, 0.638, 0.737, 0.63, 0.638, 0.65],
  [-1.41, 0.992, 0.692, 0.822, 0.693, 0.692, 0.68],
  [-1.09, 0.967, 0.728, 0.806, 0.724, 0.728, 0.695],
  [-0.95, 0.951, 0.743, 0.782, 0.749, 0.753, 0.703],
  [-0.68, 0.924, 0.762, 0.77, 0.765, 0.902, 0.655],
  [-0.33, 0.909, 0.784, 0.775, 0.785, 1.117, 0.594],
  [-0.08, 0.912, 0.792, 0.791, 0.812, 1.218, 0.582],
  [0.2, 0.924, 0.815, 0.818, 0.832, 1.25, 0.597],
  [0.49, 0.954, 0.84, 0.843, 0.848, 1.234, 0.588],
  [0.74, 0.989, 0.857, 0.872, 0.862, 1.178, 0.568],
  [1.06, 1.019, 0.866, 0.914, 0.876, 1.074, 0.544],
  [1.386, 1.04, 0.853, 0.933, 0.884, 0.983, 0.52],
  [1.78, 1.007, 0.877, 0.927, 0.901, 0.911, 0.491],
  [2.04, 0.952, 0.896, 0.911, 0.9, 0.899, 0.49],
  [2.175, 0.858, 0.906, 0.884, 0.894, 0.906, 0.51],
  [2.211, 0.762, 0.854, 0.843, 0.842, 0.854, 0.5],
];
function section(z, profile = shell) {
  let i = 1;
  while (i < profile.length - 1 && profile[i][0] < z) i++;
  let a = profile[i - 1],
    b = profile[i],
    c = profile[max(0, i - 2)],
    d = profile[min(profile.length - 1, i + 1)];
  let t = clamp((z - a[0]) / (b[0] - a[0])),
    h = b[0] - a[0];
  return a.map(
    (v, j) =>
      mix(v, b[j], smooth(t)) +
      t * (1 - t) * h * (((1 - t) * (b[j] - c[j])) / (b[0] - c[0]) - (t * (d[j] - v)) / (d[0] - a[0]))
  );
}
function wheelArc(z) {
  let d = min(abs(z - 1.395), abs(z + 1.398));
  return d < 0.386 ? 0.333 + sqrt(0.386 * 0.386 - d * d) : 0.154;
}
function bodyPoint(z, i, side = 1) {
  let [, w, b, a, s, r, rw] = section(z),
    low = wheelArc(z);
  let lift = max(0, r - b),
    k = clamp(lift / 0.1);
  let t = 0.817 * w,
    cut = exp(-((z - 0.53) ** 2) * 4);
  let rows = [
    [0, r + 0.018 * k],
    [rw * 0.57, r + 0.009 * k - 0.003],
    [rw * 0.9, r - 0.012],
    [rw, r - 0.035 * k - 0.018],
    [mix(rw, t, 0.15), mix(r, s, 0.14) - 0.017],
    [mix(rw, t, 0.88), mix(r, s, 0.88) + 0.006],
    [t, max(s, low + 0.046)],
    [w * 0.895, max(a - 0.021, low + 0.053)],
    [w * 0.945, max(a, low + 0.07)],
    [w * 0.98, max(a - 0.018, low + 0.06)],
    [w, max(a - 0.076, low + 0.053)],
    [w * 0.996 - 0.038 * cut, mix(max(a - 0.076, low + 0.052), low, 0.26)],
    [w * 0.984 - 0.137 * cut, mix(max(a - 0.076, low + 0.049), low, 0.67)],
    [w * 0.98 - 0.048 * cut, low + 0.014],
    [w * 1.001, low],
    [w * 0.85, low - 0.014],
  ];
  return V(side * rows[i][0], rows[i][1], z);
}
function carMaterials() {
  printLivery();
  const coat=tinyDrops();
  let base = `
 float light=shadow(P)*(1.-uTunnel*.85);
 if(!gl_FrontFacing)n=-n;
 float edge=pow(1.-abs(dot(D,n)),3.4);
 vec3 r=reflect(D,n);
 // The upper and lower ends of the cube are analytic. Fade before a
 // vector crosses onto either unrendered face, even on a diagonal.
 #ifdef AURORA_STAND
 vec3 env=studio(vec3(P.x,abs(P.y),P.z),r,.076);
 vec3 broadEnv=env;
 #else
 vec3 env=sky(vec3(r.x,max(.002,r.y),r.z));
 vec3 roadReturn=mix(vec3(.148,.138,.134),vec3(.057,.072,.103),uClimate.z);
 roadReturn*=.65+.35*light;
 env=mix(roadReturn,env,smoothstep(-.12,.045,r.y));
 float cubeSide=max(abs(r.x),abs(r.z));
 float sideWeight=(1.-smoothstep(.81,.969,abs(r.y)/max(.001,cubeSide)))*uProbeWeight;
 vec3 local=textureCube(uProbe,r).rgb;
 env=mix(env,local,sideWeight);
 // A second, wider lobe samples reflections through the base pigment.
 // The GLSL optimizer drops it on non-painted materials.
 vec3 broadEnv=env;
 if(sideWeight>.001){
   vec3 sideR=vec3(r.z,0.,-r.x)*.025;
   vec3 upR=cross(r,sideR);
   vec3 hazeR=textureCube(uProbe,r+upR).rgb+textureCube(uProbe,r-upR).rgb+
              textureCube(uProbe,r+sideR).rgb+textureCube(uProbe,r-sideR).rgb;
   broadEnv=mix(env,hazeR*.25,sideWeight*.8);
 }
 #endif
 float alphaSun=sat(dot(r,sourceLight()));
 // The sky panorama has a clipped solar disc. Give the surrounding
 // bright reflection a wider lobe, attenuated by the incident shadow.
 float sunWash=pow(sat(dot(r,uSun)),145.)*.86;
 float glint=(sunWash+pow(alphaSun,84.)*.32+pow(alphaSun,984.)*2.1)*directLight();

 `;
  // Interpolate view ray in object space for glazing and continuous livery.
  const pass='varying vec3 metalPoint,viewLocal;\n';
  const skinVertex=pass+vertex.replace('P=p.xyz;',`
    metalPoint=position;
    viewLocal=position-(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
    P=p.xyz;`);
  mats.paint = shader(
    base +
      `
 // Approximate linear intensities from display-space inputs. Resolve
 // reflected light before the shoulder instead of adding a white stripe.
 float NoV=sat(abs(dot(n,D)));
 float rimLight=sq(1.-NoV);
 float clearF=.041+.959*sq(rimLight)*(1.-NoV);
 float top=smoothstep(-.35,.89,n.y);
 float metallic=1.-smoothstep(.47,.94,dot(uPaint,vec3(.268,.62,.112)));
 vec3 flake=texture2D(grain,metalPoint.xy*3.1+metalPoint.zz*vec2(2.6,1.13)).rgb;
 vec3 bodyLight=lighting(vec3(1.),n,light);
 vec3 pigment=uPaint*vec3(.995,1.006,.916);
 float dust=1.-smoothstep(.08,.39,metalPoint.y);
 vec3 diffuse=bodyLight*pigment*mix(.64,.819,top);
 // More light returns towards the observer as metallic particles face
 // the sun. Keep the sill darker and veil the flakes where the car is wet.
 float grazing=pow(alphaSun,18.)*directLight()*light;
 vec3 specBase=broadEnv*pigment*(.34+.66*metallic);
 vec3 sparkle=vec3(.925,.785,.631)*grazing*(.21+.39*metallic)*pigment;
 vec3 baseEnergy=diffuse*diffuse+specBase*specBase+sparkle*sparkle;
 baseEnergy*=1.+(.10+.16*grazing)*(flake.g-.5);
 float polish=1.-dust*(.19+.2*flake.r);
 // Both lobes use the scene. Remap the brightest values in the LDR
 // reflection to reserve a little energy for specular highlights.
 float hot=smoothstep(.52,.96,dot(env,vec3(.299,.59,.111)));
 vec3 clearEnergy=env*env*(clearF+.017)*(1.+hot*1.97)*polish;
 clearEnergy+=glint*vec3(1.22,.916,.635)*light;
 vec3 clear=sqrt(max(vec3(0.),clearEnergy));
 col=sqrt(max(vec3(0.),baseEnergy*sq(1.-clearF)*polish+clearEnergy))*C;
 // Roll off bright channels before handing them to the LDR target.
 vec3 knee=max(vec3(0.),col-.712);
 col=col-knee+knee/(vec3(1.)+knee*3.14);
 // metalPoint is interpolated in the original panel coordinates, even
 // during a fold. Mirror only the door coordinate, never the lettering.
 float tailHeight=mix(.862,.784,series);
 bool onDeck=metalPoint.z>mix(2.181,2.222,series);
 bool onDoor=abs(metalPoint.x)>.744&&abs(metalPoint.z+.183)<.353;
 if(privateer>.5&&(onDoor||onDeck)){
   float numbered=step(.89,raceTrim);
   float y=mix(mix(.585,.698,numbered),.541,series);
   vec2 uvMark=onDeck
     ?vec2(metalPoint.x/mix(.694,.542,series),(metalPoint.y-tailHeight)/mix(.091,.064,series))
     :vec2(-(metalPoint.z+.183)*sign(metalPoint.x)/mix(.681,.595,numbered),(metalPoint.y-y)/mix(.112,.09,numbered));
   if(max(abs(uvMark.x),abs(uvMark.y))<.5){
     vec4 vinyl=texture2D(badgeMap,vec2(.66406,.72461)+uvMark*vec2(.65039,.19531));
     col=mix(col,vinyl.rgb*(.75+.236*light)+clear*.46,vinyl.a);
   }
 }else if(privateer<.5&&series<.5&&onDeck&&abs(metalPoint.x)<.305){
   vec2 p=vec2(metalPoint.x/.609+.5,(metalPoint.y-.858)/.06+.5);
   if(p.y>0.&&p.y<1.){
     float logo=texture2D(badgeMap,vec2(p.x*.33,.625+p.y*.198)).a;
     col=mix(col,vec3(.68,.646,.608)+env*.462,logo);
   }
 }
 if(raceTrim>.5){
   float x=abs(metalPoint.x);
   float edgeAA=clamp(fwidth(x),.001,.029);
   float stripe=1.-smoothstep(.071-edgeAA,.071+edgeAA,abs(x-.099));
   float pin=1.-smoothstep(.008-edgeAA,.008+edgeAA,abs(x-.193));
   float m=smoothstep(.427,.47,metalPoint.y)*smoothstep(.17,.57,n.y);
   m*=1.-smoothstep(2.15,2.212,metalPoint.z);
   vec3 carbon=vec3(.032,.043,.059)+env*(.19+.55*rimLight)+glint*.67;
   col=mix(col,carbon,stripe*m);
   col=mix(col,vec3(.97,.716,.29)*(.62+light*.39)+env*.24,pin*m);
   float band=1.-smoothstep(.012,.021,abs(metalPoint.y-.214-.024*metalPoint.z));
   float sillMask=smoothstep(.726,.861,x)*(1.-smoothstep(.73,1.,abs(metalPoint.z)));
   col=mix(col,vec3(.85,.606,.222)*(.675+.325*light),band*sillMask);
   float sideStripe=1.-smoothstep(.019,.024,abs(metalPoint.y-.262-.024*metalPoint.z));
   col=mix(col,carbon,sideStripe*sillMask);
   vec2 number=vec2((metalPoint.z+.183)*(-sign(metalPoint.x))/.557+.5,(metalPoint.y-.469)/.372+.5);
   if(raceTrim>.89&&x>.51&&min(min(number.x,1.-number.x),min(number.y,1.-number.y))>0.){
     vec4 stamp=texture2D(badgeMap,vec2(.388*number.x,.015+.593*number.y));
     col=mix(col,stamp.rgb*(.64+.287*light)+clear*.74,stamp.a);
   }
   if(raceTrim>.89&&x>.688&&abs(metalPoint.z-1.756)<.113&&abs(metalPoint.y-.735)<.056){
     vec2 badge=vec2(.707-.57*sign(metalPoint.x)*(metalPoint.z-1.756)/.226,.306+(metalPoint.y-.735)*4.58);
     vec4 ink=texture2D(badgeMap,badge);
     col=mix(col,ink.rgb*(.84+.16*light)+env*.107,ink.a);
   }
 }
 ${beadTint}
 col*=mix(vec3(1.),vec3(.54,.47,.45),uTunnel);
 `
  );
  mats.paint.vertexShader=skinVertex;
  mats.paint.uniforms.filmDrops=coat;
  mats.paint.fragmentShader=pass+'uniform sampler2D badgeMap,filmDrops;uniform float raceTrim,series,privateer;\n'+mats.paint.fragmentShader;
  mats.paint.uniforms.raceTrim=U(0);mats.paint.uniforms.series=U(0);mats.paint.uniforms.privateer=U(0);
  mats.glass = shader(
    base +
      `
 vec3 ray=normalize(viewLocal);
 float t=dot(vec3(0.,.91,.26)-metalPoint,ray);
 vec3 interior=metalPoint+max(.0,t)*ray;
 float headrest=1.-smoothstep(.14,.167,length(vec2(abs(interior.x)-.343,(interior.y-.963)*1.28)));
 float seat=1.-smoothstep(.187,.217,length(vec2(abs(interior.x)-.343,(interior.y-.73)*.8)));
 float panel=smoothstep(.74,1.27,interior.y)*(1.-max(headrest,seat))*smoothstep(.0,.32,t);
 float demist=(1.-smoothstep(.035,.078,abs(fract(metalPoint.z*13.)-.5)))*smoothstep(.62,.81,metalPoint.z);
 vec3 tint=vec3(.012,.023,.034)+panel*vec3(.106,.144,.166)*(.42+.58*light);
 float interiorKey=smoothstep(.726,1.2,metalPoint.y);
 float horizon=pow(sat(1.-abs(ray.y+.061)*1.89),7.);
 tint+=vec3(.028,.041,.061)*interiorKey+vec3(.033,.042,.052)*horizon;
 float seam=abs(abs(interior.x)-.343);
 float mark=(1.-smoothstep(.078,.124,seam))*(1.-smoothstep(.014,.029,abs(interior.y-.966)));
 tint+=vec3(.15,.106,.07)*mark;
 tint+=vec3(.031,.046,.056)*smoothstep(.16,.31,abs(ray.x));
 col=(tint+env*vec3(.565,.645,.712)*(.66+.83*edge)+glint*.9+demist*.035)*C*(1.-.57*uTunnel);
 col+=vec3(.04,.061,.092)*uClimate.z;
 if(metalPoint.z>.746&&metalPoint.y>.91){
   col=vec3(.017,.028,.046)+env*(.334+.519*edge)+glint*.92+vec3(.011)*demist;
 }
 `
  );
  mats.glass.vertexShader=skinVertex;
  mats.glass.uniforms.filmDrops=coat;
  mats.glass.fragmentShader='uniform sampler2D crystal,filmDrops;\n'+pass+mats.glass.fragmentShader;
  mats.glass.uniforms.crystal=makeCrystal();
  // Machining and twill are material properties stored with each Blender surface.
  // They stay in object coordinates, including on a rotating rim.
  mats.trim = shader(
    base + `
    float metal=step(1.5,UV.x)*(1.-step(2.5,UV.x));
    float lens=step(2.5,UV.x);
    float carbon=step(.999,UV.x)*(1.-step(1.1,UV.x));
    float factor=.86+.14*abs(n.y);
    vec3 diff=lighting(C,n,light)*factor;
    vec3 flash=env*(.028+.093*edge);
    if(metal>.5){
      float sweep=pow(sat(1.-abs(r.y-.17)*1.84),4.);
      vec3 chrome=env*(.635+.266*edge)+vec3(.186,.187,.211)*sweep;
      diff=.325*diff+C*(.077+chrome*1.14)+glint*light*vec3(.919,.898,.812);
      flash*=.77;
    }else if(carbon>.5){
      vec2 warp=vec2(metalPoint.x+.43*metalPoint.z,metalPoint.y-.73*metalPoint.z)*173.;
      float distant=smoothstep(.26,1.35,length(fwidth(warp)));
      float twill=sin(warp.x*.9+warp.y)*cos(warp.y-warp.x);
      diff=diff*(.758+.175*twill*(1.-distant));
      flash=env*(.058+.219*edge)+vec3(.019,.021,.024)*pow(max(.0,n.y),2.);
    }else if(lens>.5){
      float rim=pow(1.-abs(dot(n,D)),1.96);
      diff=.613*diff+C*.076;
      flash=env*(.124+.613*rim)*(.59+.41*C.r);
    }
    col=(diff+flash+glint*(.15+.77*lens)*light)*(1.-.46*uTunnel);
    // Local red spill in the two recessed sockets, attached to the original surface.
    if(metalPoint.z>2.09 && metalPoint.y>.615 && metalPoint.y<.851){
      float x=abs(metalPoint.x);
      float pair=step(.65,x);
      vec2 p=vec2(x,metalPoint.y)-mix(vec2(.556,.721),vec2(.741,.741),pair);
      p.x-=.255*p.y;
      p/=mix(vec2(.092,.063),vec2(.083,.058),pair);
      vec2 q=p*p;
      float arc=abs(dot(q,q)-.721);
      float flood=1./(1.+1.871*arc);
      float strip=sat(1.-28.*abs(metalPoint.y-.732))*(1.-smoothstep(.431,.5,x));
      vec3 glow=vec3(.148,.013,.008)*max(flood,strip*.62);
      col+=glow*(.77+.87*uClimate.z+uBrake);
    }
    `
  );
  mats.trim.vertexShader=skinVertex;
  mats.trim.fragmentShader=pass+mats.trim.fragmentShader;
  mats.wiper=new T.ShaderMaterial({uniforms:mats.trim.uniforms,side:mats.trim.side,
    vertexShader:servoHeader+skinVertex.replace('P=p.xyz;',servoTransform+'P=p.xyz;'),fragmentShader:mats.trim.fragmentShader});
  mats.tail = shader(`
    float streak=abs(fract(UV.x*24.)-.5);
    float prism=smoothstep(.37,.49,streak)*(1.-smoothstep(.008,.046,fwidth(UV.x)));
    float hot=1.-abs(dot(normalize(N),D));
    float gain=.917+.132*(1.-hot)+.226*uClimate.z;
    col=C*(gain+uBrake*1.22)*(1.-.162*prism);
    col+=vec3(.06,.229,.086)*uBrake+vec3(.101,.023,.012)*(1.-hot)*C.r;
  `);
  // A microprism strip under clear glass. The curved lamps use .51 of V.
  // Integrate the narrow emitters when seen at small screen sizes.
  mats.prism=shader(base+`
    float x=abs(metalPoint.x),facing=sat(abs(dot(n,D)));
    float ring=step(.456,x)*(1.-step(.824,x));
    float v=UV.y*mix(1.,1.96078,ring);
    float pitch=mix(30.,24.,ring);
    float footprint=fwidth(v),cells=fwidth(UV.x)*pitch;
    float period=fract(UV.x*pitch+.17);
    float beam=1.-smoothstep(.052,.374,abs(v-.49));
    float cut=1.-smoothstep(.036,.116,abs(period-.5));
    float lensEdge=smoothstep(.24,.537,abs(v-.5));
    float defocus=smoothstep(.19,.84,footprint);
    float seam=mix(cut,.153,smoothstep(.156,.63,cells));
    beam=mix(beam,.529,defocus);
    lensEdge=mix(lensEdge,.253,defocus);
    float facet=(.5-abs(period-.5))*(1.-smoothstep(.13,.91,cells));
    float fiber=step(.0001,UV.x+UV.y);
    float lobe=(.791+.209*facing)*(1.-.38*seam);
    float sparkle=(1.-smoothstep(.015,.083,abs(v-.208)))*(1.-defocus);
    float cold=1.-smoothstep(.59,.682,C.r);
    float turn=sat((metalPoint.y-.762)*24.);
    float running=mix(.566,.256,cold);
    float face=mix(running,1.22+uClimate.z*.12,beam*.94);
    face*=lobe*(1.-.381*lensEdge);
    float field=mix(.692+.12*facing,face,fiber);
    vec3 ruby=C*(field+.12*uClimate.z);
    ruby+=vec3(.317,.105,.038)*beam*fiber*lobe;
    ruby+=vec3(.128,.062,.044)*sparkle;
    ruby+=vec3(.092,.04,.021)*facet*fiber;
    ruby+=vec3(.154,.049,.04)*uBrake + C*vec3(.94+.4*turn,.376,.76)*uBrake;
    vec3 cover=env*(.047+.151*lensEdge+.296*edge);
    col=ruby+cover+vec3(.79,.726,.7)*glint*light;
    if(UV.x>1.5)col=vec3(.041,.053,.079)+cover+vec3(.871,.968,1.087)*uReverseLamp;
  `);
  mats.prism.vertexShader=skinVertex;
  mats.prism.fragmentShader='uniform float uReverseLamp;\n'+pass+mats.prism.fragmentShader;
  mats.vent = shader(
    base +
      `
 vec2 grid=UV*vec2(11.,7.);
 grid.x+=mod(floor(grid.y),2.)*.5;
 vec2 uv=fract(grid)-.5;
 float k=smoothstep(.27,.48,max(abs(uv.x)*.95+abs(uv.y)*.36,abs(uv.y)));
 col=(vec3(.029,.032,.036)+k*vec3(.089,.083,.082)*(.8+uv.y))*C+env*.037;
 `
  );
  mats.plate = shader('col=texture2D(carplate,UV).rgb*(.9+.1*shadow(P));');
}
const origin = { x: 0, y: 0, z: 0, h: 0 };
function assembleCar(car, body, wheels, kit, classic) {
  const black = rgb(0x090a0d),
    carbon = rgb(0x1b1a1c),
    chrome = rgb(0xbdc1c1);
  for (let front of [true, false])
    for (let sign of [-1, 1]) {
      let hub = new T.Group(),
        wheel = new T.Group();
      car.add(hub);
      hub.add(wheel);
      hub.position.set((classic ? 0.813 : front ? 0.847 : 0.889) * sign, 0.353, front ? -1.398 : 1.395);
      if(!classic){
        const side=front?'front':'back';
        installGroup(wheel,side);installGroup(hub,side+'Brake');
        hub.scale.x=sign;
        wheels.push({ hub,wheel,front });
        continue;
      }
      let rim = new Batch(),
        tire = new Batch(),
        half = classic ? 0.121 : front ? 0.145 : 0.157;
      let caliper=new Batch();
      forgeWheel(rim,tire,caliper,classic,half,sign,front);
      caliper.mesh('trim', hub);
      tire.mesh('rubber', wheel);
      rim.mesh('trim', wheel);
      wheels.push({ hub, wheel, front });
    }
  if(classic)chassisDetail(body,classic);
  const discHeat=U(new T.Vector2());
  if(!classic){
    // Hot rotor, fixed calliper. Neither heat nor its local radial bands
    // add another pass. This shader also works with partial rim index sets.
    const heat=new T.ShaderMaterial({
      uniforms:{...mats.trim.uniforms,discHeat},
      vertexShader:mats.trim.vertexShader,side:mats.trim.side,
      fragmentShader:'uniform vec2 discHeat;\n'+mats.trim.fragmentShader.replace('gl_FragColor=vec4(col,1.);',`
        if(abs(UV.x-1.25)<.01){
          float hot=mix(discHeat.y,discHeat.x,UV.y);
          float r=length(metalPoint.yz);
          float groove=sin(r*763.)*.039+sin(r*296.)*.075;
          float fade=smoothstep(.101,.15,r)*(1.-smoothstep(.198,.218,r));
          float glow=hot*fade*(.85+groove);
          col=col*(1.+groove*.71)+vec3(1.23,.207*hot+.063,.026)*glow;
        }
        gl_FragColor=vec4(col,1.);`)
    });
    for(let w of wheels)for(let part of w.wheel.children)if(part.material===mats.trim)part.material=heat;
  }
  let finish = U(common.uPaint.value.clone());
  let paintMat = mats.paint.clone();
  let raceTrim=U(0),privateer=U(1);
  paintMat.uniforms = { ...mats.paint.uniforms, uPaint: finish,raceTrim,privateer,series:U(+classic) };
  let brakeLamp = U(0),reverseLamp=U(0),
    lightMaterial=classic?mats.tail:mats.prism,
    stopMat=lightMaterial.clone();
  stopMat.uniforms = { ...lightMaterial.uniforms, uBrake: brakeLamp, uReverseLamp:reverseLamp };
  let plateMat = mats.plate;
  if (classic || garage[0]) {
    plateMat = mats.plate.clone();
    plateMat.uniforms = {
      ...mats.plate.uniforms,
      carplate: paintPlate(classic ? 'NE 076 GT' : 'VE 012 RS'),
    };
  }
  body.traverse((o) => {
    if (o.material === mats.plate) o.material = plateMat;
    if (o.material === mats.paint) o.material = paintMat;
    if (o.material === mats.tail) o.material = stopMat;
  });
  let damage=fitBodyDamage(body,!classic);
  if(weatherReady)reflectScenery(car);
  return { car, body, wheels, kit, finish, brakeLamp, reverseLamp,classic,damage,raceTrim,privateer,discHeat };
}
function updateCar(model, c) {
  let { car, body, wheels } = model;
  const reversing=!model.classic&&isBacking(c);
  model.brakeLamp.value = +(!!c.brake&&!reversing);
  if(model.reverseLamp)model.reverseLamp.value=+reversing;
  model.discHeat?.value.set(smooth(((c.rotorFront||0)-590)/733),smooth(((c.rotorRear||0)-485)/618));
  const loads=c.coach?.load||c.dents;
  if(model.damage)model.damage(loads,c.damageMask||0,c.abrasion);
  if(model.service)model.service.visible=max(loads[0],loads[1])>.11;
  if(model.wing){
    const a=(c.airBrake||0)*-.476;
    model.wing.rotation.x=a;
    model.wing.position.set(0,1.095*(1-cos(a))+1.993*sin(a),1.993*(1-cos(a))-1.095*sin(a));
  }
  let roll=c.barrel||0;
  let side=.61*sin(roll+c.bank);
  car.position.set(c.x+cos(c.h)*side,c.y+.005+(c.tilt||0)+.61*(1-cos(roll+c.bank)),c.z+sin(c.h)*side);
  car.rotation.set(c.pitch, -c.h, c.bank+roll, 'YXZ');
  body.position.y = c.spring + 0.014;
  body.rotation.z = c.roll - c.bank;
  for (let i = 0; i < wheels.length; i++) {
    let w = wheels[i];
    w.hub.position.y = 0.348 + c.wheelsY[i];
    w.wheel.rotation.x = -c.spin-(w.front?0:c.spinRear||0);
    const corner=loads?loads[i<2?i:i+2]:0;
    const deformation=model.classic?0:smooth((corner-.412)/.568);
    const side=i%2?1:-1;
    w.hub.rotation.y=(w.front?-(c.wheelAngle||c.steer*clamp(4/(c.speed+5),.09,.44)):0)+side*.117*deformation;
    w.hub.rotation.z=side*.143*deformation;
    w.hub.position.z=(w.front?-1:1)*(1.395-.074*deformation+(w.front?.003:0));
    w.hub.position.x=side*((model.classic?.813:w.front?.847:.889)-.047*deformation);
  }
}
