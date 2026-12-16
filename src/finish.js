'use strict';
// Display-space finishing pass. Contrast controls a four-neighbour edge filter.
// The sun halo lives in the sky shader so tree branches still occlude it.
let filmOn = true,
  outputRT,
  filmCam,
  filmScene,
  film;
// Low-resolution light diffusion for Photo. Four bilinear taps collect
// highlights. Alpha carries only bright far light, so a solid building
// covering the sun clips the shafts without a separate visibility query.
function makeDiffusion(){
  const seed=new T.WebGLRenderTarget(2,2,{depthBuffer:false}),
        spread=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
  const solar=new T.Vector4(),step=new T.Vector2();
  const layer=(uniforms,shader)=>{
    const s=new T.Scene(),m=new T.ShaderMaterial({
      vertexShader:film.vertexShader,fragmentShader:shader,
      uniforms,depthTest:false,depthWrite:false});
    s.add(new T.Mesh(filmScene.children[0].geometry,m));return s;
  };
  const pre=layer({frame:U(outputRT.texture),Z:U(outputRT.depthTexture),stepUV:U(step),climate:atmosphere},`
  varying vec2 coord;
  uniform vec2 stepUV;
  uniform sampler2D frame,Z;
  uniform vec4 climate;
  vec4 incident(vec2 uv){
    vec3 v=texture2D(frame,uv).rgb;
    float farPlane=smoothstep(.9994,.99999,texture2D(Z,uv).r);
    float peak=max(max(v.r,v.g),v.b);
    float brightness=dot(v,vec3(.29,.60,.11));
    float threshold=mix(.758,.512,climate.z);
    float glow=smoothstep(threshold,1.,mix(brightness,peak,.48));
    return vec4(glow*v*v,farPlane*smoothstep(.57,.95,brightness));
  }
  void main(){
    vec2 d=stepUV*.245;
    gl_FragColor=(incident(coord+d)+incident(coord-d)+incident(coord+d*vec2(1.,-1.))+incident(coord+d*vec2(-1.,1.)))*.25;
  }`);
  const diffuse=layer({src:U(seed.texture),stepUV:U(step),solar:U(solar)},`
    varying vec2 coord;
    uniform vec4 solar;
    uniform vec2 stepUV;
    uniform sampler2D src;
    vec3 ring(vec2 shift){
      vec2 v=shift*stepUV,w=vec2(-shift.y,shift.x)*stepUV;
      return .25*(texture2D(src,coord+v).rgb+texture2D(src,coord-v).rgb+
                  texture2D(src,coord+w).rgb+texture2D(src,coord-w).rgb);
    }
    void main(){
      vec3 c=texture2D(src,coord).rgb*.088+ring(vec2(1.33,.36))*.40+
             ring(vec2(1.54,1.74))*.32+ring(vec2(3.99,1.19))*.192;
      vec2 delta=solar.xy-coord;
      float reach=length(delta*vec2(solar.z,1.));
      float weight=solar.w*(1.-smoothstep(.022,.71,reach));
      float rays=0.;
      if(weight>.001){
        for(int i=0;i<10;i++){
          float t=(float(i)+.5)*.056;
          rays+=texture2D(src,coord+delta*t).a*(.15-t*.18);
        }
        rays=weight*rays/(1.+reach*5.6);
      }
      gl_FragColor=vec4(c,rays);
    }`);
  return {pre,diffuse,solar,step,seed,spread,dir:V()};
}
let optics;
function diffuseLight(w,h){
  const uniforms=film.uniforms;
  uniforms.scatter.value=0;
  if(quality!==3||(window.runQA&&options.diffusion==='0'))return;
  const o=optics??=makeDiffusion(),c=atmosphere.value;
  const width=round(w/6),height=round(h/6);
  o.seed.setSize(width,height);o.spread.setSize(width,height);
  o.step.set(1/width,1/height);
  // Project the direction used in sky(), independent of camera translation.
  const v=o.dir.set(.48,.098,-.84).normalize().lerp(sun,c.w).transformDirection(camera.matrixWorldInverse);
  let strength=(1.-c.y)*(1.-c.z)*(1.-common.uTunnel.value);
  if(v.z>-.18)strength=0;
  if(strength>0){
    v.applyMatrix4(camera.projectionMatrix);
    strength*=1.-smooth((max(abs(v.x),abs(v.y))-.94)/.33);
    o.solar.set(.5+.5*v.x,.5+.5*v.y,w/h,strength);
  }else o.solar.set(-1,-1,w/h,0);
  renderer.setRenderTarget(o.seed);renderer.render(o.pre,filmCam);
  renderer.setRenderTarget(o.spread);renderer.render(o.diffuse,filmCam);
  uniforms.glowTex.value=o.spread.texture;
  uniforms.scatter.value=driverView?.69:1.;
  uniforms.dusk.value=c.z;
}

function initFilm() {
  filmScene = new T.Scene();
  filmCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2);
  filmCam.position.z = 1;
  outputRT = new T.WebGLRenderTarget(2, 2, { depthBuffer: true, stencilBuffer: false,depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType) });
  film = new T.ShaderMaterial({
    uniforms: {
      frame: U(outputRT.texture),
      rangeZ:U(outputRT.depthTexture),
      shutter:U(V()),clip:U(new T.Vector4()),toBody:U(new T.Matrix4()),toFilm:U(new T.Matrix4()),
      wheel:U(new T.Vector4()),offsetY:U(new T.Vector4()),track:U(new T.Vector2()),
      pixel: U(new T.Vector2()),
      scatter:U(0),glowTex:U(null),dusk:U(0),
      recess: U(0), printAlpha: U(1),
      boost: U(0),
      clock: common.uTime,
    },
    vertexShader: `varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   varying vec2 coord;
   uniform sampler2D frame,rangeZ,glowTex;
   uniform float scatter,dusk;
   uniform vec3 shutter;
   uniform vec4 clip;
   uniform mat4 toBody,toFilm;
   uniform vec4 wheel,offsetY;
   uniform vec2 track;
   uniform vec2 pixel;
   uniform float boost,clock,printAlpha,recess;
   float luma(vec3 a){return dot(a,vec3(.25,.606,.144));}
   vec3 sampleAt(vec2 st){return texture2D(frame,st).rgb;}
   float invDepth(vec2 uv){
     float d=texture2D(rangeZ,uv).x;
     return (1.-d)*clip.x+d*clip.y;
   }
   // Reciprocal Z varies linearly over a flat polygon. Opposite taps
   // cancel that slope, even at a grazing angle on the road. Reject
   // discontinuities far beyond a local contact instead of outlining cars.
   float creasePair(vec2 p,vec2 stepUV,float z,float s){
     vec2 pair=vec2(invDepth(p-stepUV),invDepth(p+stepUV))-z;
     float hi=max(abs(pair.x),abs(pair.y));
     return smoothstep(.14*s,2.9*s,pair.x+pair.y)*(1.-smoothstep(3.*s,10.*s,hi));
   }
   float recessLight(vec2 uv){
     float z=invDepth(uv);
     if(z<.017)return 1.;
     float f=smoothstep(.017,.045,z);
     vec2 tap=pixel*floor(clamp(z*.029/pixel.y,2.,6.5)+.5);
     float s=z*tap.y*clip.w*2.;
     float a=creasePair(uv,vec2(tap.x,0.),z,s);
     vec2 diag=pixel*floor(tap/pixel*vec2(.56,.89)+.5);
     a+=creasePair(uv,diag,z,s);
     a+=creasePair(uv,vec2(-diag.x,diag.y),z,s);
     return 1.-a*.118*f;
   }
   vec4 trail(vec2 uv,float z){
     // Avoid dragging nearby paint onto distant asphalt or distant sky
     // onto a passing tree. Weights renormalize across silhouettes.
     float dz=abs(invDepth(uv)-z);
     float cover=1.-smoothstep(.079*z,.205*z,dz);
     return vec4(sampleAt(uv)*cover,cover);
   }
   vec3 rim(vec2 uv,vec3 c,vec3 q){
     // Resolve the rotation about the axle, with its current steering
     // angle and individual spring travel. The disc centre is stationary.
     float rear=step(0.,q.z);
     float t=mix(wheel.x,wheel.y,rear);
     if(t<.018||abs(q.x)<.71||abs(abs(q.z)-1.396)>.39)return c;
     vec2 heights=mix(offsetY.xy,offsetY.zw,rear);
     float s=sign(q.x);
     vec3 r=q-vec3(s*mix(track.x,track.y,rear),.348+mix(heights.x,heights.y,step(0.,s)),mix(-1.398,1.395,rear));
     vec3 axle=mix(vec3(-wheel.z,0.,wheel.w),vec3(0.,0.,1.),rear);
     float z=dot(r,axle);
     float d=length(vec2(r.y,z));
     if(d>.324||d<.022||s*dot(r,vec3(axle.z,0.,-axle.x))<.045)return c;
     // Project a short second-order arc. It includes the back part of
     // the tyre only when visible. Limit exposure across the orange caliper.
     vec4 base=toFilm*vec4(q,1.);
     vec4 tangent=toFilm*vec4(axle*r.y-vec3(0.,z,0.),0.);
     vec4 inward=toFilm*vec4(-.5*(axle*z+vec3(0.,r.y,0.)),0.);
     float angle=t*.25;
     vec3 result=c;
     for(int i=1;i<=4;i++){
       float w=angle*float(i);
       vec4 mid=base+inward*w*w;
       vec4 a=mid+tangent*w,b=mid-tangent*w;
       result+=sampleAt(.5+.5*a.xy/a.w)+sampleAt(.5+.5*b.xy/b.w);
     }
     float opacity=.955-.69*smoothstep(.17,.48,c.r-c.g);
     return mix(c,result/9.,opacity*smoothstep(.018,.11,t)*(1.-smoothstep(.27,.324,d)));
   }
   vec3 shutterSample(vec2 uv,vec3 c){
     float z=invDepth(uv);
     vec2 side=uv-.5;
     vec2 motion=(shutter.xy+side*shutter.z)*z/pixel;
     float n=length(motion);
     if(z>.028){
       vec3 v=vec3(2.*side*clip.zw,-1.)/z;
       vec3 q=(toBody*vec4(v,1.)).xyz;
       float x=abs(q.x),z0=abs(q.z);
       // Leave painted road markings underneath the floor in motion.
       bool hub=x>.697&&x<1.074&&abs(z0-1.397)<.363&&q.y>-.048&&q.y<.76;
       bool shell=x<1.053&&z0<2.345&&q.y>.077&&q.y<1.34;
       bool mirror=x<1.165&&abs(q.y-.837)<.096&&abs(q.z+.381)<.461;
       if(hub||shell||mirror)return rim(uv,c,q);
     }
     if(n<.45)return c;
     // At small projected speeds five positions already cover the
     // exposure at subpixel intervals. Retain depth tests at the edges.
     if(n<4.45){
       vec2 shortStep=motion*pixel*.20;
       vec4 box=vec4(c,1.)+trail(uv-shortStep,z)+trail(uv+shortStep,z)
                 +trail(uv-2.*shortStep,z)+trail(uv+2.*shortStep,z);
       return mix(c,box.rgb/box.a,smoothstep(.45,2.15,n));
     }
     // Sample the centre of each of nine equal shutter intervals.
     // Limit the spacing of neighbouring taps at very high speed.
     vec2 scale=motion*pixel*min(.888889,boost/n);
     vec4 sum=vec4(c,1.);
     for(int i=1;i<=4;i++){
       vec2 d=scale*(float(i)*.25);
       sum+=trail(uv+d,z)+trail(uv-d,z);
     }
     return mix(c,sum.rgb/sum.a,smoothstep(.45,2.15,n));
   }
   void main(){
    vec2 uv=coord;
    vec3 c=sampleAt(uv);
    vec3 o=sampleAt(uv-pixel*.5),p=sampleAt(uv+pixel*vec2(.5,-.5));
    vec3 q=sampleAt(uv+pixel*vec2(-.5,.5)),r=sampleAt(uv+pixel*.5);
    float a=luma(o),b=luma(p),d=luma(q),e=luma(r);
    float lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));
    if(hi-lo>max(.031,hi*.096)){
     vec2 dir=vec2(a+b-d-e,d+a-b-e);
     dir.y=-dir.y;
     dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.04),vec2(-4.),vec2(4.))*pixel;
     vec3 aa=(sampleAt(uv+dir*.19)+sampleAt(uv-dir*.19))*.5;
     vec3 alt=aa*.5+.25*(sampleAt(uv+dir*.52)+sampleAt(uv-dir*.52));
     float Y=luma(alt);
     c=mix(c,(Y<lo||Y>hi)?aa:alt,.81);
    }
    vec2 side=uv-vec2(.5,.51);
    float rr=dot(side,side);
    if(boost>0.)c=shutterSample(uv,c);
    float k=-smoothstep(.072,.34,rr)*boost;
    if(k>.012){
     vec2 motion=side*k*.033;
     c=.34*c+.165*(sampleAt(uv-motion)+sampleAt(uv+motion)+sampleAt(uv+motion*.44)+sampleAt(uv-motion*.44));
    }
    if(recess>.5)c*=recessLight(uv);
    c=clamp(c,0.,1.);
    // Contrast with a neutral toe and gently desaturated high values.
    c+=.142*(c-.387)*4.*c*(1.-c);
    float y=luma(c);
    c+=vec3(.012,.022,.033)*pow(max(0.,1.-y),3.);
    c=mix(vec3(y),c,.919-.15*smoothstep(.72,1.,y));
    if(scatter>0.){
      vec4 soft=texture2D(glowTex,uv);
      vec3 glare=soft.rgb*mix(.192,.45,dusk)+soft.a*vec3(.381,.223,.111);
      c+=(1.-c)*glare*scatter;
    }
    c*=1.033-.27*rr;
    gl_FragColor=vec4(c,printAlpha);
   }`,
    depthTest: false,
    depthWrite: false,
  });
  filmScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), film));
}
// Shutter time is tied to vehicle motion, independent of the browser's
// display cadence. The body is in focus even during a replay or a slide.
let shutterMode=clamp(readSave('shutter',1)|0,0,2);
const shutterNames=['Off','Natural','Cinema'];
function setShutter(dir){
  shutterMode=wrap(shutterMode+dir,shutterNames.length);
  save('shutter',shutterMode);
}
const photoVelocity=new T.Vector4();
function expose(c){
  const u=film.uniforms, mode=window.runQA&&options.shutter!==undefined?+options.shutter:shutterMode;
  const legacy=mode===3;
  u.boost.value=0;
  u.recess.value=quality===3&&wantsPrint&&!driverView&&!(window.runQA&&options.recess==='0')?1:0;
  const proj=camera.projectionMatrix.elements;
  u.clip.value.set(1/camera.near,1/camera.far,1/proj[0],1/proj[5]);
  if(driverView||mode===0)return;
  if(legacy){u.boost.value=-smooth((c.speed-15)/39);return;}
  const v=photoVelocity.set(c.vx,c.vy||0,c.vz,0).applyMatrix4(camera.matrixWorldInverse);
  const rate=replay&&replay.cut?cutSpeed(replay):1;
  const halfTime=(mode===2?.0091:.0044)*(.46+.54*rate);
  const exposure=halfTime*smooth((c.speed-4)/13);
  const fwd=c.vx*sin(c.h)-c.vz*cos(c.h);
  const front=min(.487,abs(fwd)*halfTime/.346);
  const rear=min(.487,abs(fwd+(c.spinDiff||0))*halfTime/.346);
  const spin=!(window.runQA&&options.rim==='0')&&max(front,rear)>.018;
  if(spin){
    const steer=c.wheelAngle||0;
    u.wheel.value.set(front,rear,sin(steer),cos(steer));
    u.track.value.set(model.classic?.813:.847,model.classic?.813:.889);
    u.offsetY.value.fromArray(c.wheelsY);
    u.toFilm.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(model.car.matrixWorld);
  }else u.wheel.value.set(0,0,0,1);
  u.shutter.value.set(v.x*.5*proj[0]*exposure,v.y*.5*proj[5]*exposure,v.z*exposure);
  u.toBody.value.copy(model.car.matrixWorld).invert().multiply(camera.matrixWorld);
  u.boost.value=(exposure>0||spin)?(mode===2?11.61:8.18)*clamp(gl.drawingBufferHeight/720,.83,1.38):0;
}
// Four translated projections, no history or extra full-screen buffers.
// Accumulate into the canvas in display space within one browser frame.
// World time, physics, probes, mirrors and the instrument screens stay fixed.
let wantsPrint=false,printSample=0;
function printPose(fn){
  const previous=wantsPrint;
  wantsPrint=true;
  try{fn();}finally{wantsPrint=previous;}
}
const printGrid=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];
function stillRender(eye,w,h,fn,seat){
  if(!wantsPrint){fn();return;}
  const views=[eye];
  if(seat)views.push(seat);
  const saved=views.map(v=>v.projectionMatrix.clone());
  try{
    for(let i=0;i<printGrid.length;i++){
      const [dx,dy]=printGrid[i];
      for(let j=0;j<views.length;j++){
        const v=views[j],p=v.projectionMatrix.copy(saved[j]);
        p.elements[8]+=2*dx/w;p.elements[9]+=2*dy/h;
        v.projectionMatrixInverse.copy(p).invert();
      }
      printSample=i;
      fn();
    }
  }finally{
    for(let j=0;j<views.length;j++){
      const v=views[j];v.projectionMatrix.copy(saved[j]);
      v.projectionMatrixInverse.copy(saved[j]).invert();
    }
    printSample=0;
  }
}
function presentFilm(){
  if(!printSample){renderer.render(filmScene,filmCam);return;}
  const clear=renderer.autoClear,blend=film.blending;
  try{
    renderer.autoClear=false;
    film.blending=T.CustomBlending;
    film.blendSrc=T.SrcAlphaFactor;
    film.blendDst=T.OneMinusSrcAlphaFactor;
    film.blendEquation=T.AddEquation;
    // The page canvas is opaque. Preserve its alpha for PNG readback as well.
    film.blendSrcAlpha=T.ZeroFactor;film.blendDstAlpha=T.OneFactor;
    film.uniforms.printAlpha.value=1/(1+printSample);
    renderer.render(filmScene,filmCam);
  }finally{
    film.uniforms.printAlpha.value=1;
    renderer.autoClear=clear;
    film.blending=blend;
  }
}
let stats = {};
function compose(c) {
  if(!wantsPrint||!filmOn||quality===0){composeOnce(c);return;}
  stillRender(camera,gl.drawingBufferWidth,gl.drawingBufferHeight,()=>composeOnce(c),driverView&&cabin&&cabin.eye);
}
function composeOnce(c) {
  let w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight,
    post = filmOn && quality !== 0;
  selectEyes(c);
  let focus=focusCar(w,h,c);
  if (post) {
    if (w !== outputRT.width || h !== outputRT.height) outputRT.setSize(w, h);
    renderer.setRenderTarget(outputRT);
  }
  const nose=sightLine();
  try{renderer.render(scene, camera);}
  finally{
    if(nose)nose.visible=false;
    restoreEyes();
  }
  if(focus){model.car.visible=true;focusPass.quad.visible=false;}
  stats.calls = renderer.info.render.calls+focusPass.calls;
  stats.tris = renderer.info.render.triangles+focusPass.tris;
  drawCabin();
  if (post) {
    diffuseLight(w,h);
    renderer.setRenderTarget(null);
    film.uniforms.pixel.value.set(1 / w, 1 / h);
    expose(c);
    presentFilm();
  }
}
