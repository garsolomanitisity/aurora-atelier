'use strict';
// Camera-local drops advect in world space. The vertex shader moves every
// streak and clips the rain under cover. One small transparent draw.
function initializeRain(){
  let g=new T.BufferGeometry(),count=960;
  let p=new Float32Array(count*6),edge=new Float32Array(count*2);
  let random=randomSource(1093);
  for(let i=0;i<count;i++){
    let x=random(),y=random(),z=random();
    for(let j=0;j<2;j++){
      p.set([x,y,z],i*6+j*3);edge[i*2+j]=j;
    }
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('end',new T.BufferAttribute(edge,1));
  let m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{t:common.uTime,wind:U(V()),intensity:U(0)},
    vertexShader:`
    attribute float end;
    varying float alpha;
    uniform vec3 wind;uniform float t,intensity;
    void main(){
      float v=10.+position.x*6.;
      vec3 cell=vec3(31.,13.,31.);
      vec3 fall=vec3(-2.9,-v,1.18);
      vec3 p=mod(position*cell+fall*t-cameraPosition,cell)-.5*cell;
      float r=length(p);
      alpha=(.096+.13*position.z)*intensity*smoothstep(1.55,3.,r)*(1.-smoothstep(11.,15.,r));
      p+=cameraPosition+(fall-wind)*end*(.012+.008*position.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.81,.86,.95,alpha);}`
  });
  stormFX=new T.LineSegments(g,m);
  stormFX.renderOrder=5;stormFX.visible=false;stormFX.frustumCulled=false;scene.add(stormFX);
}
function updateRain(c,amount){
  stormFX.visible=amount>.1;
  if(!stormFX.visible)return;
  stormFX.material.uniforms.wind.value.set(c.vx,0,c.vz);
  stormFX.material.uniforms.intensity.value=amount*(driverView?.74:1);
  stormFX.geometry.setDrawRange(0,quality?1920:1120);
}
// A projected pair of blades masks the droplet field between sweeps. Time
// is simulation time, so a paused game or a replay has matching blade pose.
// Only the upper part of the world colour buffer is needed. A single GPU
// copy replaces the need to shade the village twice through the lens field.
function glassBackdrop(state){
  const {wetBand,wetView}=state;
  if(!fallingRain||quality===0||scale<.896||(window.runQA&&options.lensRain==='0')){
    wetBand.value.set(0,0,0);
    return;
  }
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,base=floor(h*.292);
  const band=h-base;
  let tex=wetView.value;
  if(!tex||tex.image.width!==w||tex.image.height!==band){
    if(tex)tex.dispose();
    tex=new T.FramebufferTexture(w,band);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex.generateMipmaps=false;
    wetView.value=tex;
  }
  wetBand.value.set(1/w,1/band,base);
  renderer.copyFramebufferToTexture(state.offset.set(0,base),tex);
}
const dropsOnGlass=`
  if(uClimate.y>.84){
    vec2 pane=vec2(coord.x,-coord.y);
    float phase=fract(uTime*.812);
    float sweep=.5-.5*cos(min(phase*1.29,1.)*6.2831853);
    float blade=0.,clear=0.,rail=0.,smear=0.;
    for(int i=0;i<2;i++){
      vec2 pivot=vec2(.206+float(i)*.759,-.441);
      vec2 rel=pane-pivot;
      float edge=.064+1.513*sweep;
      vec2 bladeDir=vec2(-cos(edge),sin(edge));
      float a=dot(rel,bladeDir);
      float tangent=dot(rel,vec2(-bladeDir.y,bladeDir.x));
      float wiped=atan(rel.y,-rel.x);
      float radius=length(rel);
      float arc=smoothstep(.111,.132,radius)*(1.-smoothstep(.919,.934,radius));
      float last=acos(clamp(1.-2.*(wiped-.064)/1.513,-1.,1.))/6.2831853;
      float delta=min(fract(phase-last/1.29),fract(phase-(1.-last)/1.29));
      float arcMask=step(.059,wiped)*(1.-step(1.584,wiped))*arc;
      clear=max(clear,(1.-smoothstep(.018,.61,delta))*arcMask);
      smear=max(smear,arcMask*exp(-delta*6.)*(.48+.52*texture2D(grain,vec2(radius*3.6,.18)).r));
      float w=smoothstep(.123,.126,a)*(1.-smoothstep(.923,.927,a));
      float curve=.041*sq(a-.53);
      float d=tangent-curve;
      float rib=.008+.0085*(1.-smoothstep(.012,.38,abs(a-.505)));
      float rubber=(1.-smoothstep(rib-.0016,rib+.0005,abs(d)))*w;
      float strip=(1.-smoothstep(.0005,.0027,abs(d+rib-.004)))*w;
      float wide=abs(tangent+.033*sin(6.01*a));
      float arm=(1.-smoothstep(.007,.010,wide))*smoothstep(.012,.022,a)*(1.-smoothstep(.515,.531,a));
      float mount=1.-smoothstep(.027,.03,length(vec2((a-.50)*.4,d)));
      rail=max(rail,max(strip,.54*arm*smoothstep(.003,.008,wide))*(1.-mount));
      blade=max(blade,max(mount,max(rubber,arm)));
    }
    // An analytic bead magnifies/inverts a small patch of the actual
    // road scene. Random phases let fresh rain accumulate after the blade.
    vec2 paneUV=pane*vec2(21.7,20.9);
    vec2 cell=floor(paneUV);
    vec3 hash=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
    hash+=dot(hash,hash.yxz+33.33);
    vec3 seed=fract((hash.xxy+hash.yzz)*hash.zyx);
    vec2 local=fract(paneUV)-(.28+.44*seed.xy);
    float age=fract(seed.z*3.7+uTime*(.42+.65*seed.x));
    float fall=smoothstep(.33,.94,age);
    local.y+=.194*fall*seed.z-.061;
    float sz=(.044+.155*seed.y*seed.z+.057*step(.864,seed.x))*(.77+.37*age);
    vec2 lens=local/vec2(sz,sz*(1.04+.53*fall));
    float r=length(lens);
    float gate=smoothstep(.014,.148,age)*(1.-smoothstep(.82,1.,age));
    float body=1.-smoothstep(.784,1.155,r);
    float wake=(1.-smoothstep(.072,.32,abs(lens.x)))*smoothstep(.37,.83,lens.y)*(1.-smoothstep(.9,2.12,lens.y))*fall;
    float bead=gate*(body+.26*wake);
    vec2 dew=fract(pane*vec2(44.,49.)+seed.xy)-.5;
    float micro=(1.-smoothstep(.011,.144,length(dew)))*smoothstep(.59,.86,seed.z);
    float water=max(bead,micro*.74)*(.974-.927*clear)*(1.-.986*uTunnel);
    vec2 st=(gl_FragCoord.xy-vec2(0.,wetBand.z))*wetBand.xy;
    vec3 refractCol=vec3(.46,.585,.67);
    if(wetBand.x>0.&&water>.035){
      vec2 delta=-clamp(lens,-1.,1.)*vec2(.024,.067);
      refractCol=texture2D(wetView,clamp(st+delta,vec2(.001),vec2(.999))).rgb;
    }
    float specular=1.-smoothstep(.032,.295,length(lens-vec2(-.32,.49)));
    float reflected=1.-smoothstep(.05,.276,abs(r-.81));
    float shade=smoothstep(-.32,.42,lens.y);
    vec3 wetCol=refractCol*(.79+.24*shade)+vec3(.132,.18,.246)*smoothstep(.01,.74,-lens.y);
    wetCol=mix(wetCol,vec3(.09,.122,.167),reflected*(.72-.35*shade));
    wetCol+=vec3(.47,.59,.69)*specular+micro*.362;
    col=mix(col,wetCol,min(1.,water*2.9));
    opacity=min(1.,opacity+water*.915+.035*smear);
    col=mix(col,vec3(.026,.033,.043)+vec3(.235,.242,.259)*rail,blade);
    opacity=max(opacity,.994*blade);
  }
`;
