'use strict';
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(55, 16 / 9, 0.11, 5300);
let renderer,
  gl,
  shadowRT,
  quality = 1,
  scale = 1,
  simTime = 0;
const presets = [
  { name: 'Eco', w: 960, shadow: 768, range: 235, foliage: 155, detail: 88, cap: 30 },
  { name: 'Coast', w: 1280, shadow: 1280, range: 360, foliage: 260, detail: 130, cap: 60 },
  { name: 'Vista', w: 1600, shadow: 2048, range: 500, foliage: 360, detail: 190, cap: 60 },
  { name: 'Photo', w: 1920, shadow: 3072, range: 620, foliage: 450, detail: 240, cap: 60 },
];
const tex = {},
  mats = {},
  chunks = [],
  U = (value) => ({ value }),
  sun = V(0.48, 0.29, -0.84).normalize();
// Single-channel, one metre per texel ambient visibility. Soft footprint
// splats are baked during world construction, independent of sunlight.
const visibility = new Uint8Array(1024 * 2048).fill(255);
function occlude(x, z, r, strength) {
  x += 831.5;
  z += 1023.5;
  let scale = 1 / (r * r);
  for (let j = max(1, Math.ceil(z - r)); j <= min(2046, z + r); j++) {
    let dz = (j - z) ** 2;
    for (let i = max(1, Math.ceil(x - r)); i <= min(1022, x + r); i++) {
      let k = 1 - ((i - x) ** 2 + dz) * scale;
      if (k <= 0) continue;
      let index = j * 1024 + i;
      visibility[index] = max(95, round(visibility[index] * (1 - strength * k * k)));
    }
  }
}
function groundOcclusion() {
  let t = new T.DataTexture(visibility, 1024, 2048, T.RedFormat);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
// Per-model silhouette fit. Columns store half extents and centre Y.
// The last four values are centre Z. Rebuild with lab/lightfit.cjs.
const shadowHull=[
  [.757,.123,2.085,-.247, .85,.124,1.064,.161, .836,.091,.773,.025, .458,.065,.49,.358, -.01,1.008,-1.029,.229],
  [.805,.115,2.085,-.268, .819,.162,1.109,.135, .853,.084,.783,.016, .496,.079,.486,.344, -.017,.972,-1.018,.237],
  [.734,.126,2.133,-.195, .819,.117,1.076,.104, .796,.094,.799,.038, .491,.079,.49,.396, -.048,.958,-1.053,.303]
];
const common = {
  uAmbient: U(groundOcclusion()),
  uHills: U(null),
  uHillMix: U(1),
  uTime: U(0),
  seaImage: U(null),
  seaStrength: U(0),
  seaMatrix: U(new T.Matrix4()),
  uSun: U(sun),
  uShadow: U(null),
  uShadeMat: U(new T.Matrix4()),
  uBoxes:U(new T.Matrix4()),uOffsetZ:U(new T.Vector4()),
  uToChassis:U(new T.Matrix4()),uRay:U(new T.Vector4()),uWheelDark:U(new T.Vector4()),uAero:U(0),
  uCar: U(new T.Vector4()),
  uOther: U(new T.Vector4(1e5, 1e5, 1, 0)),
  uLift:U(0),uLodBand:U(new T.Vector4()),
  uTunnel: U(0),
  uBrake: U(0),
  uPaint: U(V(0.92, 0.16, 0.035)),
  uNight: U(0),
};
const vertex = `
attribute vec3 tint;
varying vec3 P,N,C;
varying vec2 UV;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 P=p.xyz;N=mat3(modelMatrix)*normal;UV=uv;C=tint;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const head = `
varying vec3 P,N,C;
varying vec2 UV;
uniform vec3 uSun,uPaint;
uniform mat4 seaMatrix;
uniform sampler2D seaImage;
uniform float seaStrength;
uniform samplerCube uProbe;
uniform float uProbeWeight;
uniform vec4 uCar,uOther;
uniform float uTime,uTunnel,uBrake,uLift,uDetailScan;
uniform sampler2D aggregate,slopes;
uniform mat4 uShadeMat,uToChassis,uBoxes;
uniform vec4 uOffsetZ;
uniform vec4 uRay,uWheelDark;
uniform float uAero;
uniform highp sampler2DShadow uShadow;
uniform sampler2D uHills;
uniform float uHillMix;
uniform sampler2D uAmbient,cloud,road,scrub,stone,grass,wall,tile,trees,garden,facade,carplate,grain,board;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
// x film of water, y cloud, z twilight and w high sun.
uniform vec4 uClimate,uDriverLamp,uRoadCar;
uniform vec3 uBulbs;
uniform float uRoadBrake;
uniform sampler2D uLightPool,uPuddleMap;
uniform mat4 uWetMatrix;
uniform float uPlanarWet,uShiftSky;
float beamAt(vec3 p){
  if(uDriverLamp.z<.005)return 0.;
  vec2 delta=p.xz-uCar.xy;
  float front=dot(delta,vec2(uCar.w,-uCar.z));
  if(front<1.4||front>65.)return 0.;
  float height=p.y-uDriverLamp.x-.69-sin(uDriverLamp.y)*front;
  float x=dot(delta,uCar.zw)-front*uDriverLamp.w;
  float width=.81+.207*front;
  float off=abs(abs(x)-.669)/width;
  float flood=(1.-smoothstep(.39,1.64,off))*(1.-smoothstep(.08,1.43,height-.011*front));
  flood*=(1.-smoothstep(.68,2.1,-height/(.42+front*.106)));
  // Blend the adjacent pools through their common footprint. A hit on
  // one wing must not switch off both beams, even on a banked road.
  float weight=smoothstep(-.73*width,.73*width,x);
  float bulbs=mix(uBulbs.x,uBulbs.y,weight);
  return bulbs*uDriverLamp.z*smoothstep(2.29,3.78,front)*flood*(1.-smoothstep(10.,62.,front));
}
float lampField(vec3 p){
  vec2 f=texture2D(uLightPool,(p.xz+vec2(833.,1025.))*vec2(1./1088.,1./2048.)).rg;
  return f.r*(1.-smoothstep(4.8,12.,abs(p.y-f.g*255.)))*max(uClimate.z,smoothstep(.5,.93,uClimate.y)*.53);
}
vec3 sourceLight(){
 return mix(normalize(vec3(.48,.098,-.84)),uSun,uClimate.w+smoothstep(.74,1.,uClimate.z));
}
float directLight(){
 return (1.-uClimate.y*.834)*(1.-uClimate.z*.87);
}
vec3 sky(vec3 d){
 vec2 uv=vec2(.528+uShiftSky+atan(d.x,-d.z)*.159155,.50+asin(clamp(d.y,-1.,1.))*.31831);
 vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 uv.y=1.-(1.-uv.y)*(2048./1104.);dx.y*=2048./1104.;dy.y*=2048./1104.;
 vec3 s=textureGrad(cloud,uv,dx,dy).rgb;
 float f=max(0.,dot(d,sourceLight()));
 if(uClimate.w>.5)return s*vec3(.865,.966,1.067)+vec3(.82,.749,.6)*pow(f,714.);
 if(uClimate.z>.042)return s*mix(vec3(.92,.85,.917),vec3(.79,.88,1.),uClimate.z);
 if(uClimate.y>.7)return s*vec3(.907,.961,1.068);
 s=mix(s,s*vec3(1.09,.95,.88),.67);
 s+=vec3(.34,.147,.057)*pow(f,16.)+vec3(1.,.76,.37)*pow(f,610.);
 s=mix(s,vec3(1.,.82,.66),.38*exp(-abs(d.y)*23.));
 return s;
}
float shadow(vec3 p){
 vec3 q=(uShadeMat*vec4(p,1.)).xyz*.5+.5;
 float border=max(abs(q.x-.5),abs(q.y-.5));
 if(uHillMix<.5){
   if(border>=.495||q.z<0.||q.z>1.)return 1.;
   return mix(texture(uShadow,vec3(q.xy,q.z-.00039)),1.,smoothstep(.39,.498,border));
 }
 vec2 height=texture2D(uHills,(p.xz+vec2(833.,1025.))*vec2(1./1024.,1./2048.)).rg*255.-24.-p.yy;
 float farMask=smoothstep(.355,.5,border);
 float inside=step(max(abs(p.x+320.)/1023.,abs(p.z)/2047.),.499)*uHillMix;
 float hills=(1.-.61*inside*smoothstep(1.5,6.,height.x));
 float props=1.-.57*inside*smoothstep(.7,5.,height.y);
 if(border>=.495||q.z<0.||q.z>1.)return hills*props;
 // Linear depth comparison performs the four neighbouring depth tests
 // before filtering. The result is visibility rather than average depth.
 float v=texture(uShadow,vec3(q.xy,q.z-.00039));
 return hills*mix(v,props,farMask);
}
float carShade(vec4 car){
 vec2 a=P.xz-car.xy;vec2 right=car.zw,back=vec2(-right.y,right.x);
 vec2 local=vec2(dot(a,right),dot(a,back));
 vec2 b=abs(local);
 float ao=1.-smoothstep(.19,1.04,length(max(b-vec2(.72,1.61),vec2(0.))));
 float tire=1.-smoothstep(.06,.29,length(b-vec2(.9,1.35)));
 vec2 light=vec2(dot(uSun.xz,right),dot(uSun.xz,back));
 vec2 proj=abs(local+light*1.06);
 float hard=1.-smoothstep(.14,.39,length(max(proj-vec2(.83,1.77),vec2(0.))));
 return min(.88,.62*ao+.24*tire+.36*hard*(1.-uTunnel));
}
// Orthographic transport of rounded boxes. Rays along d map to the
// same Q = cross(point,d). The six support lines are parallel pairs
// normal to d cross each body axis. Project half extents onto those
// normals, then join pieces by taking the minimum signed edge offset.
float bodyBox(vec3 q,vec3 a,vec3 k,vec3 b,float radius){
 vec3 h=a.yzx*b.zxy+a.zxy*b.yzx;
 vec3 dist=(abs(q)-h)*k;
 return max(max(dist.x,dist.y),dist.z)-radius;
}
float movingShade(vec3 p,vec3 d){
 vec3 r=p-vec3(0.,.61,0.);
 vec3 q=cross(r,d);
 float rr=dot(q,q);
 if(rr>11.6||P.y>uRay.w+1.64)return 0.;
 float along=-dot(r,d);
 if(along< -2.57)return 0.;
 vec3 a=abs(d);
 vec3 k=inversesqrt(max(vec3(.00001),vec3(1.)-d*d));
 // The cabin, sills, rear haunches, splitter and tyres form a union.
 vec3 vertical=vec3(d.z,0.,-d.x),axial=vec3(-d.y,d.x,0.);
 float shade=bodyBox(q-vertical*uBoxes[0].w-axial*uOffsetZ.x,a,k,uBoxes[0].xyz,.158);
 shade=min(shade,bodyBox(q-vertical*uBoxes[1].w-axial*uOffsetZ.y,a,k,uBoxes[1].xyz,.084));
 shade=min(shade,bodyBox(q-vertical*uBoxes[2].w-axial*uOffsetZ.z,a,k,uBoxes[2].xyz,.108));
 shade=min(shade,bodyBox(q-vertical*uBoxes[3].w-axial*uOffsetZ.w,a,k,uBoxes[3].xyz,.202));
 if(uAero>.5)shade=min(shade,bodyBox(q-vertical*.439-axial*2.064,a,k,vec3(.916,.019,.076),.041));
 vec3 axle=vec3(0.,-d.z,d.y);
 vec3 front=q+1.398*axial+.264*vertical;
 vec3 rear=q-1.395*axial+.264*vertical;
 vec3 tire=vec3(.012,.193,.18);
 shade=min(shade,bodyBox(front-axle*.847-vertical*uWheelDark.y,a,k,tire,.142));
 shade=min(shade,bodyBox(front+axle*.847-vertical*uWheelDark.x,a,k,tire,.142));
 shade=min(shade,bodyBox(rear-axle*.889-vertical*uWheelDark.w,a,k,tire,.151));
 shade=min(shade,bodyBox(rear+axle*.889-vertical*uWheelDark.z,a,k,tire,.151));
 float penumbra=.022+.0081*max(0.,along)+min(.079,.00076*length(P-cameraPosition));
 return (1.-smoothstep(-penumbra,penumbra,shade))*(1.-smoothstep(0.,98.,along)*.59);
}
float contact(){
 if(uRay.w> -900.){
   vec3 delta=P-vec3(uCar.x,uRay.w,uCar.y);
   float local=dot(delta,delta);
   float ambient=0.;
   if(local<18.){
     vec2 v=P.xz-uCar.xy;
     vec2 b=abs(vec2(dot(v,uCar.zw),dot(v,vec2(-uCar.w,uCar.z))));
     float ao=1.-smoothstep(.09,.919,length(max(b-vec2(.69,1.61),vec2(0.))));
     float tire=1.-smoothstep(.039,.367,length((b-vec2(.894,1.395))*vec2(1.18,.89)));
     float rubberAO=1.-smoothstep(.03,.195,length((b-vec2(.877,1.395))*vec2(.84,1.1)));
     float closeBody=1.-smoothstep(.08,.61,length(max(b-vec2(.77,1.785),vec2(0.))));
     ambient=min(.96,.41*ao+.297*closeBody+.175*tire+.254*rubberAO)*(1.-smoothstep(.06,1.47,uLift));
   }
   if(dot(P.xz-uOther.xy,P.xz-uOther.xy)<25.)ambient=max(ambient,carShade(uOther));
   float time=directLight()*(1.-uTunnel);
   if(time<.033||local>9604.)return ambient;
   float s=movingShade((uToChassis*vec4(P,1.)).xyz,uRay.xyz);
   return ambient+(1.-ambient)*.53*time*s;
 }

 if(uLift>.11){
   vec2 d=P.xz-uCar.xy+uSun.xz*(.36+uLift*.66);
   vec2 sides=abs(vec2(dot(d,uCar.zw),dot(d,vec2(-uCar.w,uCar.z))));
   float blur=min(uLift*.129,1.45);
   float footprint=1.-smoothstep(.066,.44+blur,length(max(sides-vec2(.74,1.93),vec2(0.))));
   return mix(carShade(uCar),footprint*.71*exp(-uLift*.054),smoothstep(.11,1.22,uLift));
 }
 if(dot(P.xz-uCar.xy,P.xz-uCar.xy)<25.)return carShade(uCar);
 if(dot(P.xz-uOther.xy,P.xz-uOther.xy)<25.)return carShade(uOther);
 return 0.;
}
vec3 haze(vec3 col,vec3 d,float dist){
 float glow=pow(max(dot(d,sourceLight()),0.),5.);
 vec3 fog=mix(vec3(.64,.735,.82),vec3(1.,.785,.585),.14+glow*.83);
 float k=.00085+.00034*glow;
 if(uClimate.w>.5)fog=mix(vec3(.68,.817,.93),vec3(.92,.952,.976),glow*.65);
 if(uClimate.y>0.||uClimate.z>0.){
   float night=uClimate.z,cloudiness=uClimate.y;
   fog=mix(fog,vec3(.48,.552,.61),cloudiness);
   fog=mix(fog,mix(vec3(.46,.40,.50),vec3(.055,.087,.144),smoothstep(.52,1.,night)),night);
   k+=cloudiness*cloudiness*.00194*(1.-night);
 }
 return mix(col,fog,1.-exp(-dist*k));
}
float visibilityAt(vec3 p) {
 return texture2D(uAmbient,(p.xz+vec2(832.,1024.))*vec2(1./1024.,1./2048.)).r;
}
vec3 lighting(vec3 albedo,vec3 n,float sunlit){
 float light=max(dot(n,uSun),0.);
 vec3 ambient=mix(vec3(.32,.31,.37),vec3(.715,.78,.865),n.y*.5+.5);
 vec3 key=mix(vec3(.99,.758,.49),vec3(.84,.808,.751),uClimate.w);
 ambient+=vec3(.018,.039,.048)*uClimate.w;
 ambient=mix(ambient,ambient*vec3(.889,.938,.976),uClimate.y);
 // The indirect term is cooler under cover. Sunlit ground contributes
 // warm return on vertical surfaces, fading out under cloud and at night.
 float direct=directLight();
 vec3 underSky=vec3(.764,.844,.975)+uClimate.w*vec3(.034,.011,-.029);
 vec3 reflected=vec3(.094,.054,.026)*sat(.87-n.y)*(.24+.76*sunlit);
 ambient+=direct*(ambient*(underSky-1.)+reflected);
 vec3 lightSum=ambient+key*sunlit*(.062+1.105*light)*direct;
 if(uClimate.z>0.||uClimate.y>.7){
   float night=uClimate.z;
   lightSum*=mix(vec3(1.),vec3(.141,.212,.316),night);
   lightSum+=vec3(1.24,.736,.375)*lampField(P);
 }
 if(uDriverLamp.z>.01)lightSum+=vec3(1.31,1.27,1.17)*beamAt(P);
 return albedo*lightSum;
}
`;
function shader(body, opts = {}, vs = vertex, uni = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...common, ...uni },
    vertexShader: vs,
    fragmentShader:
      head +
      `void main(){vec3 D=P-cameraPosition;float dist=length(D);D/=max(.00001,dist);
 vec3 n=normalize(N);vec3 col;\n` +
      body +
      '\n gl_FragColor=vec4(col,1.);}',
    side: T.DoubleSide,
    ...opts,
  });
}
function buildShaders() {
  // The sky has no parallax. Force its depth to the far plane so it
  // also appears behind the short-range environment probe.
  mats.sky = shader(
    'col=sky(D);',
    { depthWrite: false, side: T.BackSide },
    `
    varying vec3 P,N,C;
    varying vec2 UV;
    void main(){
      P=cameraPosition+position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`
  );
  mats.water = shader(`
 vec2 uv=P.xz;
 vec2 w=texture2D(grain,uv*vec2(.007,.021)+uTime*.008).rg-.5;
 w+=texture2D(grain,uv*vec2(.026,.075)-uTime*.016).gb-.5;
 w+=texture2D(grain,uv*vec2(.081,.26)+uTime*.019).rg-.5;
 // Long low-frequency swells survive the grazing-angle mip footprint.
 vec2 fetchAxis=vec2(dot(uv,vec2(.872,.49)),dot(uv,vec2(.49,-.872)));
 vec2 swell=texture2D(grain,fetchAxis*vec2(.0012,.0023)+vec2(.0004,-.0024)*uTime).rg-.5;
 vec2 crests=textureLod(grain,fetchAxis*vec2(.0037,.0062)+vec2(-.0013,-.0052)*uTime,1.6+smoothstep(410.,1100.,dist)*1.4).rg-.5;
 vec2 rough=swell+.83*crests;
 w+=vec2(.68*rough.x+.43*rough.y,.38*rough.x-.81*rough.y);
 vec3 norm=normalize(vec3(w.x*.177,1.,w.y*.16));
 float fres=pow(1.-sat(dot(-D,norm)),4.);
 vec3 r=reflect(D,norm);
 float g=max(0.,dot(r,sourceLight()))*directLight();
 col=mix(vec3(.035,.355,.403),vec3(.09,.245,.334),sat(dist*.002))+w.x*.054;
 col=mix(col,vec3(.51,.675,.776),fres*.73);
 float obstruction=0.;
 if(seaStrength>0.){
  vec4 proj=seaMatrix*vec4(P,1.);
  vec2 st=proj.xy/max(proj.w,.01)*.5+.5;
  vec2 edge=min(st,1.-st);
  float k=seaStrength*smoothstep(.002,.05,min(edge.x,edge.y));
  float ripple=texture2D(grain,uv*vec2(.017,.044)-uTime*.023).b-.5;
  vec2 wobble=vec2(.012*w.x,.083*w.y+.061*ripple)*(.49+sat(540./dist));
  vec4 echo=texture2D(seaImage,st+wobble);
  obstruction=echo.a*k;
  col=col*(1.-obstruction)+echo.rgb*k*vec3(.69,.78,.84);
 }
 col+=vec3(1.,.72,.42)*(pow(g,24.)*.26+pow(g,360.)*.71+pow(g,2000.)*2.6)*(1.-obstruction*.87);
 col=mix(col,col*vec3(.641,.737,.872),uClimate.y);
 col=mix(col,col*vec3(.127,.16,.261)+sky(r)*(.24+.42*fres),uClimate.z);
 col=haze(col,D,dist*.63);`);
  const landVertex=vertex.replace('void main(){','uniform vec4 uCar,uLodBand;void main(){')
    .replace('P=p.xyz;',`
    float r=length(p.xz-uCar.xy);
    p.y+=dot(uv,smoothstep(uLodBand.xz,uLodBand.yw,vec2(r)));
    P=p.xyz;`);
  mats.land = shader(`
 float slope=1.-abs(n.y);
 vec2 xy=vec2(P.x+P.z*.64,P.y+P.z*.24-P.x*.17);
 vec3 b=texture2D(stone,xy*.074).rgb;
 b*=.74+.57*texture2D(stone,vec2(P.z*.019-P.x*.009,P.y*.022)).rgb;
 vec3 a=texture2D(scrub,P.xz*.064).rgb;
 vec3 detail=texture2D(grass,P.xz*.21).rgb;
 vec3 basin=texture2D(grain,P.xz*.00041).rgb;
 float k=texture2D(grain,P.xz*.005).r;
 float macro=basin.r*.9+.52*basin.g-.7;
 vec2 scree=vec2(P.x*.017-P.z*.029,P.y*.046+P.z*.005);
 b*=.82+.53*texture2D(stone,scree+basin.gb*.18).rgb;
 a*=mix(vec3(.65,.86,.76),vec3(1.24,1.08,.94),sat(.5+1.4*macro));
 vec3 c=mix(a*vec3(.88,1.07,.82),b*vec3(1.23,1.19,1.14),smoothstep(.10,.38,slope+.24*(k-.46)));
 c*=.79+detail*.57;
 float sand=1.-smoothstep(.67,3.1,P.y+macro*.68+.21*k);
 c=mix(c,vec3(.84,.69,.50)*(.67+.82*detail)*(.71+.27*smoothstep(.05,.52,P.y)),sand);
 c*=.99+.37*macro;
 c*=mix(vec3(1.),vec3(.66,.78,.795),smoothstep(140.,550.,dist));
 col=lighting(c*C,n,shadow(P))*(1.-contact())*mix(.14,1.,visibilityAt(P));
 col=haze(col,D,dist);`,{},landVertex);
  // Limestone is sampled in world space so tilted faces don't stretch or
  // repeat a full scan per triangle. Mix broad vertex and chipped face normals.
  mats.crag = shader(`
 vec3 facet=normalize(cross(dFdx(P),dFdy(P)));
 vec3 face=gl_FrontFacing?n:-n;
 n=normalize(mix(face,facet,.42));
 vec3 w=n*n;w*=w;w/=max(.0001,w.x+w.y+w.z);
 vec3 pt=P*.112;
 vec3 cliff=texture2D(stone,pt.zy).rgb*w.x + texture2D(stone,pt.xz).rgb*w.y + texture2D(stone,pt.xy).rgb*w.z;
 vec2 minor=vec2(P.x*.046+P.z*.037,P.y*.12+P.z*.007-P.x*.029);
 float ridge=texture2D(grain,minor*.21).b;
 float strata=abs(fract(minor.y*1.96+.46*ridge)-.5);
 vec3 dust=texture2D(stone,minor.yx*5.2).rgb;
 vec3 base=cliff*(.81+.63*dust)*mix(vec3(.83,.88,.95),vec3(1.27,1.19,1.05),ridge);
 base*=.80+.26*smoothstep(.00,.102,strata);
 base=mix(base,base*vec3(.65,.85,.55),smoothstep(.6,1.,n.y)*smoothstep(.38,.84,ridge));
 col=lighting(C*base,n,shadow(P))*(.90+.10*visibilityAt(P));
 col=haze(col,D,dist);`);
  mats.asphalt = shader(`
 float s=UV.y,x=abs(UV.x);
 vec3 a=texture2D(road,UV*vec2(.085,.085)).rgb;
 vec3 b=texture2D(road,UV*.51).rgb;
 float dust=texture2D(grass,UV*.18).r;
 float wear=texture2D(grain,UV*vec2(.19,.036)).g;
 float tire=1.-smoothstep(.08,.56,abs(abs(x-2.34)-.89));
 float edge=smoothstep(4.94,5.68,x+dust*.4+wear*.14);
 vec3 asphalt=(a*.72+b*.28)*vec3(.87,.87,.84)*(.97+wear*.1-tire*.098);
 vec3 grainN=n;
 float openness=.5;
 if(uDetailScan>.5){
   // Recover the road's two local axes in screen space. Every road surface
   // already carries lateral and longitudinal metre coordinates.
   vec2 u=dFdx(UV),v=dFdy(UV);
   vec3 du=dFdx(P),dv=dFdy(P);
   vec3 right=normalize(du*v.y-dv*u.y)*sign(u.x*v.y-u.y*v.x);
   vec3 forward=cross(n,right);
   vec4 layer=texture2D(aggregate,UV*vec2(.063,.061));
   vec2 pair=texture2D(slopes,UV*.214).ag-.5;
   vec2 broad=texture2D(slopes,UV*.063).ag-.5;
   float fade=1.-smoothstep(13.,51.,dist);
   vec2 pitch=(pair*.31+broad*.188)*fade;
   grainN=normalize(n+right*pitch.x+forward*pitch.y);
   openness=layer.a;
   vec3 fleck=mix(vec3(.392),b,.39+.33*fade);
   vec3 scan=.58*layer.rgb+.28*fleck+.14*a;
   // The bitumen shows a cooler aggregate along the wheel paths and a
   // broken, dusty line where the edge meets the shoulder.
   float age=wear*.61+layer.a*.39;
   vec3 surface=scan*vec3(.852,.856,.868)*(.89+.172*age-.109*tire);
   surface*=.97+.09*(a.r-.36)+.072*(layer.a-.5);
   asphalt=mix(asphalt,surface,C.b);
   edge=smoothstep(4.97,5.61,x+dust*.355+age*.159);
 }
 asphalt=mix(asphalt,vec3(.91,.78,.61)*dust,edge);
 // Shared with the runway, whose lane-paint block is generated separately.
 float pitting=texture2D(grain,UV*vec2(.61,.58)).r;
 float fw=min(.16,fwidth(UV.x)*.64+.004);
 float line=1.-smoothstep(.069-fw,.069+fw,abs(x-4.87));
 float dash=1.-smoothstep(1.62,1.7,abs(mod(s+1.1,8.)-4.));
 line=max(line,dash*(1.-smoothstep(.069-fw,.069+fw,x)))*C.r;
 // Break the line edges where paint wears off individual gravel peaks.
 float ragged=(1.-smoothstep(11.,33.,dist))*(1.-smoothstep(.08,.24,fw));
 float chip=sat(.49+openness*.55+.21*dust);
 chip*=1.-ragged*(.37*(1.-smoothstep(.21,.387,pitting))+.18*abs(line*2.-1.)*(.85-pitting));
 asphalt=mix(asphalt,vec3(1.,.975,.85),line*mix(sat(.52+dust*.9),chip,uDetailScan));
 if(C.b<.51){
   vec3 coarse=texture2D(scrub,UV*.088).rgb;
   vec3 grit=texture2D(stone,UV*.64).rgb;
   float strip=1.-smoothstep(.14,.6,abs(x-.91)+.19*(dust-.5));
   float rut=(.5+wear)*strip;
   float margin=smoothstep(2.8,4.5,x+.37*wear);
   asphalt=mix(.53*b+.24*coarse+.36*grit,.81*coarse+.24*a,margin);
   asphalt=asphalt*vec3(1.52,1.13,.82)*(.87+.36*wear-.146*rut);
   asphalt+=vec3(.081,.048,.033)*(1.-margin);
 }
 float sh=shadow(P)*C.g;
 float spec=pow(max(0.,dot(reflect(D,n),mix(normalize(vec3(.48,.19,-.84)),uSun,uClimate.w))),15.)*directLight();
 col=lighting(asphalt,n,sh)+vec3(1.,.77,.47)*spec*sh*(.08+.35*b.r+.16*wear)*(.21+.79*C.b);
 if(uDetailScan>.5&&C.b>.5){
   vec3 r=reflect(D,grainN);
   float incidence=sat(1.+dot(D,grainN));
   float g=sat(dot(r,mix(normalize(vec3(.48,.173,-.84)),uSun,uClimate.w)));
   float broad=pow(g,11.);
   float direct=pow(g,86.);
   float sheen=(.49+.61*(1.-openness))*(.89+.34*tire)*(1.-.61*line);
   vec3 stretch=vec3(.91,.743,.553)*(.118*broad+.175*direct);
   float pavement=.965+.046*wear+.111*(pitting-.5)*(1.-smoothstep(9.,26.,dist));
   col=lighting(asphalt*pavement,grainN,sh)+stretch*sheen*sh*directLight();
   // Sun picked up by the short stone faces along the wheel tracks.
   float grazing=pow(sat(dot(reflect(D,grainN),sourceLight())),67.);
   col+=vec3(.197,.149,.088)*grazing*sh*directLight()*(.51+.63*pitting+.31*tire)*(1.-line*.81);
   col+=vec3(.047,.058,.071)*incidence*incidence*(.25+.75*sh)*(1.-edge)*(1.-.81*uClimate.z);
 }
 // Rough wet aggregate transitions to smooth standing water in hollows.
 if(uClimate.x>.022&&C.b>.51){
   vec2 st=UV*vec2(.039,.073);
   vec3 puddles=texture2D(grain,st).rgb;
   float sheet=uClimate.x*smoothstep(.19,.87,C.g);
   float depression=.72*puddles.g+.24*puddles.r+.27*(1.-openness)-.106*tire;
   float shallow=smoothstep(.38,.78,depression+.169*(sheet-.74));
   float water=sheet*(.32+.68*shallow);
   float cosEye=sat(1.+dot(n,D));
   float angle=.16+.71*pow(cosEye,3.26);
   vec2 ripple=(grainN-n).xz*(.49-.22*shallow)+(puddles.rb-.5)*.037;
   vec3 specDir=reflect(D,normalize(n+vec3(ripple.x,0.,ripple.y)));
   vec3 blueness=sky(specDir);
   vec3 mirror=mix(vec3(.144,.163,.221),blueness,smoothstep(-.07,.39,specDir.y));
   if(uPlanarWet>.1){
     vec4 clip=uWetMatrix*vec4(P,1.);
     vec2 uv=clip.xy/max(clip.w,.01)*.5+.5;
     vec2 corner=min(uv,1.-uv);
     float visible=smoothstep(.005,.052,min(corner.x,corner.y))*step(.1,clip.w);
     vec4 image=texture2D(uPuddleMap,uv+ripple*vec2(.274,.485));
     mirror=mix(mirror,image.rgb,visible*image.a*.935);
   }
   vec3 gleam=mix(vec3(1.,.71,.45),vec3(.87,.94,1.),uClimate.w);
   float specular=pow(sat(dot(specDir,sourceLight())),192.)*directLight()*sh;
   float smoothness=water*angle*(1.-.48*edge)*(1.-.64*line);
   float track=1.-.056*tire-.076*(openness-.5);
   col=mix(col*(1.-.287*sheet)*track,mirror*(.77+.15*openness),smoothness);
   col+=gleam*water*specular*(.66+.44*shallow);
   col+=vec3(.172,.144,.106)*sheet*beamAt(P)*(.63+shallow);
   col+=vec3(.164,.096,.047)*sheet*lampField(P)*(.34+shallow);
 }
 if(uDriverLamp.z>.12||uBrake>.12||uBulbs.z>.5){
   vec2 delta=P.xz-uCar.xy;
   float back=dot(delta,vec2(-uCar.w,uCar.z)),lateral=abs(dot(delta,uCar.zw));
   float spread=abs(lateral-.65);
   float glare=(1.-smoothstep(.17,.69+.042*max(0.,back),spread))*(1.-smoothstep(1.87,5.3,back))*smoothstep(1.67,2.38,back);
   col+=vec3(.24,.023,.006)*glare*(uBrake*(1.-uBulbs.z)+.44*uDriverLamp.z)*(.24+.76*uClimate.x);
   if(uBulbs.z>.5){
     float trail=smoothstep(2.23,2.78,back)*(1.-smoothstep(3.2,9.7,back));
     float core=1.-smoothstep(.26,1.2+.24*max(0.,back),spread);
     col+=vec3(.143,.161,.181)*(glare+trail*core)*(.17+.83*uDriverLamp.z);
   }
   vec2 q=P.xz-uRoadCar.xy;
   if(dot(q,q)<1800.&&uDriverLamp.z>.01){
     float side=abs(dot(q,uRoadCar.zw));
     float range=dot(q,vec2(uRoadCar.w,-uRoadCar.z));
     float beam=(1.-smoothstep(.73,1.7+.31*max(0.,range),side))*(1.-smoothstep(7.,39.,range))*smoothstep(1.6,3.1,range);
     float taillight=(1.-smoothstep(.1,.692,abs(side-.612)))*smoothstep(1.71,2.5,-range)*(1.-smoothstep(2.35,7.,-range));
     col+=(vec3(.21,.201,.182)*beam+vec3(.17,.023,.006)*taillight*(.66+uRoadBrake))*(.39+.61*openness)*uDriverLamp.z;
   }
 }
 col*=mix(vec3(.55,.59,.66),vec3(1.),C.g);
 col+=vec3(.85,.48,.16)*(1.-C.g)*(.28+.12*cos(s*.52));
 col*=(1.-contact())*mix(.56,1.,visibilityAt(P));
 col=haze(col,D,dist);
 `);
  mats.flat = shader(`
    float sunlit=shadow(P);
    if(abs(C.r-.00392157)<.0003&&min(C.g,C.b)>.396){
      vec2 st=(C.gb-.4)/.6;
      float folded=step(st.y,.88);
      float groove=1.-smoothstep(.0,.135,abs(st.y-.44));
      float overlap=1.-smoothstep(.0,.024,st.x);
      vec3 normalZ=gl_FrontFacing?n:-n;
      vec3 rayZ=reflect(D,normalZ);
      float horizonZ=smoothstep(-.22,.24,rayZ.y);
      float specZ=pow(sat(dot(rayZ,sourceLight())),36.)*directLight()*sunlit;
      float patina=texture2D(grain,vec2(st.x*3.1,st.y*.24)+P.xz*.05).g;
      // Twin fasteners flanking the join. Fade before subpixel aliasing.
      vec2 boltUV=vec2((st.x-.038)*10.,abs(st.y-.44)-.203);
      float boltZ=length(boltUV);
      float patchZ=(1.-smoothstep(.024,.062,boltZ))*(1.-smoothstep(.025,.089,fwidth(st.y)));
      vec3 zinc=vec3(.57,.592,.614)*(.871+.251*patina-.26*groove-.18*overlap-.31*patchZ);
      zinc*=.83+.18*horizonZ;
      col=lighting(zinc,normalZ,sunlit);
      col+=vec3(.187,.202,.217)*horizonZ*(.36+.64*sunlit)*(1.-.88*uClimate.z)*(1.-.29*folded);
      col+=vec3(.99,.765,.503)*specZ*(.53+.34*patina);
      col+=vec3(.84,.833,.815)*patchZ*smoothstep(-.02,.025,boltUV.y)*sunlit*directLight();
    }else col=lighting(C,n,sunlit);
    col=haze(col,D,dist);`);
  mats.lit = shader('col=haze(C,D,dist);');
  mats.sail = shader('col=haze(C*(C.r>1.05?1.:1.-.31*uClimate.y-.61*uClimate.z),D,dist);');
  for (let kind of ['wall', 'tile', 'facade', 'stone']) {
    mats[kind] = shader(
      'vec3 albedo=texture2D(' +
        kind +
        ',UV).rgb*C;' +
        (kind === 'wall'
          ? `albedo*=mix(.36,1.,visibilityAt(P))* (1.-contact());
      if (C.r>1.92 && C.g>1.94 && n.y>.82) {
        vec2 slab=UV*vec2(4.545,6.75); slab.x+=.5*mod(floor(slab.y),2.);
        vec2 join=abs(fract(slab)-.5);
        float seam=smoothstep(.453,.498,max(join.x,join.y));
        float wear=texture2D(stone,P.xz*.4).r;
        albedo*=.88+.41*wear-.24*seam;
      }`
          : '') +
        (kind === 'facade' ? `
          // Shaded reveals around glass, weathered plaster and runoff
          // that stays in world space across repeated facade tiles.
          vec2 wallPos=vec2(P.x+P.z,P.y);
          vec2 age=texture2D(grain,wallPos*vec2(.17,.038)).rg;
          float reveal=fract(UV.y*2.);
          albedo*=(.77+.23*smoothstep(0.,.24,reveal))*(.854+.161*age.x+.126*age.y);
          albedo*=mix(.55,1.,visibilityAt(P));
        ` : '') +
        'col=haze(lighting(albedo,n,shadow(P)),D,dist);'+
        (kind==='facade'?`
          if(uClimate.z>.01||uClimate.y>.8){
            vec2 a=fract(UV*2.);
            float lighted=step(.5,fract(UV.x));
            float v=step(.338,a.x)*step(a.x,.663)*step(.253,a.y)*step(a.y,.821);
            float pane=step(.012,abs(a.x-.5))*step(.012,abs(a.y-.637))*step(.012,abs(a.y-.441));
            float house=dot(floor(31.*C.rg),vec2(7.6,11.3));
            float variation=fract(sin(dot(floor(UV*2.),vec2(36.31,21.733))+house)*4382.87);
            lighted*=smoothstep(.16,.34,variation);
            pane*=.76+.23*smoothstep(.25,.81,a.y);
            float l=max(uClimate.z,.31*step(.8,uClimate.y));
            col+=vec3(1.,.676,.371)*l*v*lighted*pane*(.54+.42*variation)*exp(-dist*.0017);
          }
        `:'')
    );
  }
  mats.trees = shader(`vec4 a=texture2D(trees,UV); if(a.a<.39)discard;
 col=haze(a.rgb*C*mix(vec3(.61,.68,.75),vec3(1.15,1.03,.91),shadow(P)),D,dist);`);
  mats.depth = new T.MeshBasicMaterial({ side: T.DoubleSide });
  mats.cutout = new T.MeshBasicMaterial({ map: tex.trees, alphaTest: 0.37, side: T.DoubleSide });
}
function noiseMap() {
  let w = 256,
    data = new Uint8Array(w * w * 4);
  for (let j = 0; j < w; j++)
    for (let i = 0; i < w; i++) {
      let k = (i + j * w) * 4;
      for (let c = 0; c < 3; c++)
        data[k + c] = 255 * (noise(i / 4 + c * 60, j / 4) * 0.63 + noise(i / 2 + c * 60, j / 2) * 0.37);
      data[k + 3] = 255;
    }
  let t = new T.DataTexture(data, w, w);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
async function setupRenderer() {
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#game'),
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
  });
  gl = renderer.getContext();
  renderer.setClearColor(0xc8c2c0);
  // Limit concurrent full-size decodes. Setup overlaps with mesh decompression.
  const pending=Object.keys(images);
  async function worker(){
    while(pending.length){
      const k=pending.shift();
      const t=tex[k]=await loadPhoto(images[k],k==='cloud');
      t.anisotropy=k==='road'?4:k==='facade'?2:1;
      common[k]=U(t);delete images[k];
    }
  }
  await Promise.all(Array.from({length:stagingMode()>=3?2:pending.length},worker));
  common.grain = U(noiseMap());
  prepareSurfacing();
  buildShaders();
  let skyMesh = new T.Mesh(new T.SphereGeometry(3800, 32, 16), mats.sky);
  skyMesh.renderOrder = 9;
  scene.add(skyMesh);
  let sea = new T.Mesh(new T.PlaneGeometry(8000, 8000), mats.water);
  sea.rotation.x = -PI / 2;
  sea.renderOrder = 4;
  scene.add(sea);
}
const lightCam = new T.OrthographicCamera(-65, 65, 53, -53, 0.5, 420);
lightCam.layers.set(1);
let shadowAt = V(1e6, 1e6, 1e6),
  casters = [];
function applyPreset(i) {
  quality = i;
  sizeProbe(i);
  enableSurfacing();
  common.uHillMix.value = quality >= 2 ? 1 : 0;
  let p = presets[i];
  if (shadowRT) shadowRT.dispose();
  shadowRT = new T.WebGLRenderTarget(p.shadow, p.shadow, {
    format: T.RedFormat,
    depthTexture: new T.DepthTexture(p.shadow, p.shadow, T.UnsignedIntType),
  });
  shadowRT.depthTexture.compareFunction = T.LessEqualCompare;
  shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = T.LinearFilter;
  common.uShadow.value = shadowRT.depthTexture;
  shadowAt.x = 1e6;
  scale = 1;
  resize();
}
function resize() {
  let aspect = innerWidth / innerHeight;
  let w = round((min(presets[quality].w, innerWidth * devicePixelRatio) * scale) / 2) * 2;
  let h = round(w / aspect / 2) * 2;
  if (h > w * 0.85) {
    h = round(w * 0.85);
    w = round(h * aspect);
  }
  renderer.setSize(w, h, false);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
let midBand=true;
function drawWorld(c) {
  let p = presets[quality],
    x = c.x,
    z = c.z;
  let threshold = quality === 0 ? 210 : quality === 1 ? 295 : 445;
  let inner=midBand&&lodOn?[135,173,213,260][quality]:threshold;
  if(midBand&&lodOn)common.uLodBand.value.set(inner-101,inner-70,threshold-117,threshold-70);
  else common.uLodBand.value.set(6000,6001,6002,6003);
  for (let t of groundLOD) {
    let d=(t.x-x)**2+(t.z-z)**2;
    let choice=lodOn&&d>threshold*threshold?t.far:lodOn&&d>inner*inner?t.mid:t.near;
    if(t.active===choice)continue;
    t.active=choice;
    if (t.batch) {
      t.batch.setVisibleAt(t.near,choice===t.near);
      t.batch.setVisibleAt(t.mid,choice===t.mid);
      t.batch.setVisibleAt(t.far,choice===t.far);
    } else t.mesh.geometry=choice;
  }
  for (let b of chunks) {
    let d2 = (x - b.x) ** 2 + (z - b.z) ** 2,
      r = p[b.kind] + b.r;
    if (b.batch) b.batch.setVisibleAt(b.handle, d2 < r * r);
    else b.mesh.visible = d2 < r * r;
  }
  if (shadowAt.distanceToSquared(V(x, c.y, z)) > 19 * 19) {
    shadowAt.set(x, c.y, z);
    let center = V(x + sin(c.h) * 16, c.y, z - cos(c.h) * 16);
    lightCam.position.copy(center).addScaledVector(sun, 195);
    lightCam.lookAt(center);
    lightCam.updateMatrixWorld();
    // Keep the shadow texels on a fixed world lattice as the camera moves.
    let originClip = V().project(lightCam);
    let half = p.shadow * 0.5;
    let delta = V(
      ((originClip.x * half - round(originClip.x * half)) * 65) / half,
      ((originClip.y * half - round(originClip.y * half)) * 53) / half,
      0
    );
    lightCam.position.add(delta.applyQuaternion(lightCam.quaternion));
    lightCam.updateMatrixWorld();
    common.uShadeMat.value.multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse);
    for (let m of casters) m.material = m.userData.shadow || mats.depth;
    renderer.setRenderTarget(shadowRT);
    renderer.render(scene, lightCam);
    renderer.setRenderTarget(null);
    for (let m of casters) m.material = m.userData.base;
  }
  if (rivalModel.car.visible) common.uOther.value.set(rival.x, rival.z, cos(rival.h), sin(rival.h));
  else common.uOther.value.x = 1e5;
  common.uTime.value = simTime;
  common.uCar.value.set(x, z, cos(c.h), sin(c.h));
  common.uLift.value=c.clearance;
  const ray=common.uRay.value;
  if(quality>0&&(!window.runQA||options.shade!=='0')){
    model.car.updateMatrixWorld(true);
    const mat=common.uToChassis.value.copy(model.car.matrixWorld).invert();
    ray.set(sun.x,sun.y,sun.z,0).applyMatrix4(mat);
    ray.w=c.y;
    common.uWheelDark.value.fromArray(c.wheelsY);
    common.uAero.value=+model.kit.visible;
    const hull=shadowHull[model.classic?2:model.kit.visible?1:0];
    common.uBoxes.value.fromArray(hull);
    common.uOffsetZ.value.fromArray(hull,16);
  }else ray.w=-1000;
  common.uTunnel.value =
    c.q.id === 0 ? smooth((c.q.s - tunnel[0]) / 8) * smooth((tunnel[1] - c.q.s) / 8) : 0;
  common.uBrake.value = +!!c.brake;
  camera.updateMatrixWorld();
  drawLocals(c,replay?replay.motor:traffic);
  drawItems(c);
  updatePlumes();
  updateWeather(c);
  reflectCoast(c);
  if (!driverView) updateProbe(c);
  updateCabin(c);
  horizonCull.test(c,midBand?threshold-47:threshold);
  compose(c);
  horizonCull.release();
}
