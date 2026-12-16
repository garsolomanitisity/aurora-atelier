'use strict';
let skid,
  ink,
  stroke = 0,
  lastSkid = null,
  smoke = [],
  puffTime = 0,
  fxRandom = randomSource(461);
function initEffects() {
  const n = 256;
  ink = new Float32Array(n * 12);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(ink, 3).setUsage(T.DynamicDrawUsage));
  let ids = [];
  for (let i = 0; i < 4 * n; i += 4) ids.push(i, i + 1, i + 2, i, i + 2, i + 3);
  g.setIndex(ids);
  const strip=new Float32Array(n*8);
  for(let i=0;i<n;i++)strip.set([0,0,1,0,1,1,0,1],i*8);
  g.setAttribute('uv',new T.BufferAttribute(strip,2));
  skid = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      forceSinglePass:true,
      vertexShader:`varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`varying vec2 v;
      void main(){
        float w=fwidth(v.x);
        float edge=1.-smoothstep(.39,.5+.4*w,abs(v.x-.5));
        float groove=1.-smoothstep(.043,.087+.8*w,abs(fract(v.x*4.+.5)-.5));
        float tread=1.-.54*groove*(1.-smoothstep(.025,.123,w));
        gl_FragColor=vec4(.055,.041,.057,.665*edge*tread);
      }`,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -1,
    })
  );
  skid.frustumCulled = false;
  scene.add(skid);
  let cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  let d = cv.getContext('2d'),
    r = randomSource(491);
  for (let i = 0; i < 47; i++) {
    let x = r() * 70 + 29,
      y = r() * 70 + 29,
      h = 10 + r() * 19;
    let f = d.createRadialGradient(x, y, 0, x, y, h);
    f.addColorStop(0, '#ffffff78');
    f.addColorStop(1, '#ffffff00');
    d.fillStyle = f;
    d.fillRect(0, 0, 128, 128);
  }
  // A plume shares a single image, shader and draw. Keep the transform
  // data on the CPU for history, so any replay sample restores the smoke.
  const map = new T.CanvasTexture(cv);
  for(let i=0;i<32;i++)smoke.push({visible:false,position:V(),scale:V(),
     material:{opacity:0,rotation:0,color:new T.Color()},userData:{}});
  const quad=new T.PlaneGeometry(1,1),geo=new T.InstancedBufferGeometry();
  geo.setIndex(quad.index);geo.setAttribute('position',quad.attributes.position);
  geo.setAttribute('uv',quad.attributes.uv);
  for(let [name,stride] of [['centre',4],['shade',4],['phase',1]]){
    const stream=new T.InstancedBufferAttribute(new Float32Array(smoke.length*stride),stride);
    stream.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,stream);
  }
  const puff=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{t:common.uTime,sun:common.uSun,weather:common.uClimate,field:U(map),grain:common.grain},
    vertexShader:`
      attribute vec4 centre,shade;
      attribute float phase;
      varying vec4 tint;
      varying vec2 drift,tex;
      uniform float t;
      uniform vec4 weather;
      uniform vec3 sun;
      void main(){
        vec4 eye=viewMatrix*vec4(centre.xyz,1.);
        float u=cos(phase),v=sin(phase);
        vec2 local=mat2(u,-v,v,u)*position.xy;
        eye.xy+=vec2(local.x,local.y*.91)*centre.w;
        gl_Position=projectionMatrix*eye;
        float back=max(0.,dot(normalize(centre.xyz-cameraPosition),sun));
        float forward=pow(back,5.);
        vec3 col=shade.rgb*mix(vec3(.91,.974,1.1),vec3(1.63,1.37,1.12),forward);
        col*=.87+.29*local.y;
        col*=1.-.692*weather.z;
        tint=vec4(col,shade.a*smoothstep(.35,2.52,-eye.z));
        tex=uv;drift=uv*.332+vec2(phase+.08*t,phase*.19-.15*t);
      }`,
    fragmentShader:`
      uniform sampler2D field,grain;
      varying vec2 drift,tex;
      varying vec4 tint;
      void main(){
        float alpha=texture2D(field,tex).a;
        vec2 n=texture2D(grain,drift).rg;
        float a=alpha*(.71+.69*n.x+.17*n.y);
        gl_FragColor=vec4(tint.rgb*(.938+.132*n.y),min(.87,a*tint.a));
      }`
  });
  plumeMesh=new T.Mesh(geo,puff);plumeMesh.renderOrder=4;
  plumeMesh.frustumCulled=false;plumeMesh.visible=false;scene.add(plumeMesh);
}
let plumeMesh;
const orderedSmoke=[];
function updatePlumes(){
  if(!plumeMesh)return;
  const geo=plumeMesh.geometry;
  orderedSmoke.length=0;
  for(let p of smoke)if(p.visible&&p.material.opacity>.002){
    p.zsort=camera.position.distanceToSquared(p.position);
    orderedSmoke.push(p);
  }
  plumeMesh.visible=!!orderedSmoke.length;
  if(!plumeMesh.visible)return;
  orderedSmoke.sort((a,b)=>b.zsort-a.zsort);
  geo.instanceCount=orderedSmoke.length;
  const {centre,shade,phase}=geo.attributes;
  for(let n=0;n<orderedSmoke.length;n++){
    const p=orderedSmoke[n],mat=p.material,x=p.position,c=mat.color;
    centre.setXYZW(n,x.x,x.y,x.z,p.scale.x);
    shade.setXYZW(n,c.r,c.g,c.b,mat.opacity);
    phase.setX(n,mat.rotation);
  }
  centre.needsUpdate=shade.needsUpdate=phase.needsUpdate=true;
}
function clearSkids() {
  if (!ink) return;
  if(shardMesh){shardMesh.visible=false;for(let a of fragments)a.life=0;}
  lastStrike=null;rubTime=0;
  ink.fill(0);
  skid.geometry.attributes.position.needsUpdate = true;
  lastSkid = null;
  for (let s of smoke) s.visible = false;
}
function effects(dt) {
  let c = player,
    dirt = onLoose(c.q);
  for (let p of smoke)
    if (p.visible) {
      let age = (p.userData.age += dt);
      if (age > 1.32) {
        p.visible = false;
        continue;
      }
      p.scale.setScalar(0.64 + age * (p.userData.rate||2.07));
      p.material.opacity = (1 - age / 1.32) * p.userData.strength;
      p.position.y += dt * 0.64;
      p.position.x += dt * p.userData.wind;
      p.position.z += dt * (p.userData.drift??.4);
    }
  crashEffects(c,dt);
  puffTime-=dt;
  if(c.air||c.wet){lastSkid=null;return;}
  let spray=surfaceWater*smooth((c.speed-6)/24)*(!(c.q.id===0&&inSpan(c.q.s,tunnel))?1:0);
  if (!c.burnout&&((c.slip < 0.24 && !dirt&&spray<.08) || c.speed < 4)) {
    lastSkid = null;
    return;
  }
  let p = offset(c, 0, -c.pitch * 1.4, 1.4);
  p.h = c.h;
  const fresh=!lastSkid||p.distanceToSquared(lastSkid)>(c.burnout?.026:.19);
  if (!fresh&&(!c.burnout||puffTime>0))return;
  for (let sign of [-1, 1]) {
    let x = sign * 0.878;
    if (fresh&&!dirt && c.slip>.24 && lastSkid && p.distanceToSquared(lastSkid) < 20) {
      let i = (stroke++ % 256) * 12;
      // Each track follows the velocity of that wheel patch. The axle
      // alone gives zero area when a wheel is sliding broadside.
      let front=offset(p,x),back=offset(lastSkid,x);
      let wx=back.z-front.z,wz=front.x-back.x;
      const l=hypot(wx,wz)||1;
      const prev=lastSkid[sign];
      const ax=prev?prev.x:cos(p.h),az=prev?prev.z:sin(p.h);
      if(ax*wx+az*wz<0){wx=-wx;wz=-wz;}
      const dir=p[sign]={x:wx/l,z:wz/l};
      for(let [pt,n,d] of [[front,dir,-1],[front,dir,1],[back,prev||dir,1],[back,prev||dir,-1]]){
        let a=V(pt.x+n.x*.136*d,0,pt.z+n.z*.136*d);
        ink[i++] = a.x;
        ink[i++] = surface(a.x, a.z) + 0.021;
        ink[i++] = a.z;
      }
      skid.geometry.attributes.position.needsUpdate = true;
    }
    if (puffTime <= 0) {
      let a = smoke.find((s) => !s.visible);
      if (a) {
        a.visible = true;
        a.position.copy(offset(p, x, 0.18, 0.1));
        a.userData = {
          age: 0,
          wind:fxRandom()*1.3-.65+(c.burnout?sign*.8*cos(c.h)-.67*sin(c.h)+c.vx*.09:0),
          drift:c.burnout?sign*.8*sin(c.h)+.67*cos(c.h)+c.vz*.09:.4,
          rate:c.burnout?2.69:2.07,
          strength:c.burnout?.59*c.slip:spray>.08?.149*spray+.21*c.slip:dirt?.28:.28+c.slip*.37,
        };
        a.material.color.setHex(spray>.08?0xadc3d2:dirt?0xba9162:0xd9d7d4);
        a.material.rotation = fxRandom() * tau;
        a.scale.setScalar(0.61);
        a.material.opacity = spray>.08?.112*spray:.24;
      }
    }
  }
  if (puffTime <= 0) puffTime = c.burnout?.086:.07;
  if(fresh)lastSkid=p;
}
// Audio runs on Web Audio nodes. No main-thread sample processing during driving.
// Repeat 32 four-stroke cycles with small deviations per firing, then filter the
// uneven pulses through two separate exhaust paths and a common cabin filter.
function exhaustPulses(ac,bank){
  const stride = 2048,
    n = stride * 32;
  const b = ac.createBuffer(1, n, ac.sampleRate),
    pcm = b.getChannelData(0);
  const dice = randomSource(620 + bank),
    pattern = [0, 1, 0, 0, 1, 0, 1, 1];
  for (let j = 0; j < 256; j++) {
    let own = pattern[j % 8] === bank,
      fire = j * (stride / 8) + floor(14 * dice()) + (own ? 0 : 32);
    let strength = (own ? 0.77 : 0.26) * (0.78 + 0.41 * dice()),
      w = 0.9 + 0.22 * dice();
    for (let k = 0; k < 498; k++) {
      let t = k * w;
      let sweep = 1 + 0.96 * exp(-t * 0.044);
      let low = sin(0.024 * t) * exp(-0.0072 * t);
      let snap =
        (sin(t * 0.084 * sweep) + 0.5 * sin(t * 0.18) + 0.51 * (2 * dice() - 1)) * exp(-t * 0.022);
      pcm[(fire + k) % n] += strength * (1.39 * low + 0.78 * snap);
    }
  }
  return b;
}
function exhaustBank(ac,bank,output){
  let b=storedSound(ac,'bank'+bank)||exhaustPulses(ac,bank);
  const src = ac.createBufferSource();
  src.buffer = b;
  src.loop = true;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 51;
  src.connect(hp);
  hp.connect(output);
  // Short return paths for the reflected pulse. The low pass progressively
  // dissipates the high harmonics on each trip through the pipe.
  let delay = ac.createDelay(0.1),
    loss = ac.createGain(),
    pipe = ac.createBiquadFilter();
  loss.gain.value = bank ? 0.37 : 0.42;
  delay.delayTime.value = bank ? 0.00643 : 0.00922;
  pipe.frequency.value = bank ? 1270 : 1630;
  pipe.Q.value = -3;
  hp.connect(delay);
  delay.connect(pipe);
  pipe.connect(loss);
  loss.connect(output);
  loss.connect(delay);
  src.start();
  return src;
}
let sound = null,
  muted = readSave('muted', false);
function initSound(context = null) {
  if (muted || !window.AudioContext) return;
  if (sound) {
    clearTimeout(sound.timer);
    if (sound.ac.state === 'suspended') sound.ac.resume();
    return;
  }
  let ac = context || new AudioContext(),
    gain = () => ac.createGain(),
    master = gain(),
    engine = gain(),
    rumble = gain(),
    squeal = gain(),
    wind = gain(),
    thump = gain(),
    breath = gain(),
    shift = gain(),
    returnGain = gain(),
    gearbox = gain(),
    road = gain();
  let low = ac.createBiquadFilter(),
    air = ac.createBiquadFilter();
  low.type = 'lowpass';
  low.Q.value = -3;
  low.frequency.value = 1360;
  air.type = 'lowpass';
  air.frequency.value = 8500;
  air.Q.value = -4;
  let limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -15;
  limiter.ratio.value = 4.5;
  limiter.knee.value = 10;
  master.connect(air);
  air.connect(limiter);
  let output=gain();
  output.gain.value=volume/10;
  limiter.connect(output);output.connect(ac.destination);
  master.gain.value = 0.36;
  for (let a of [wind, squeal, rumble, thump, shift, gearbox, road]) a.connect(master);
  engine.connect(low);
  breath.connect(low);
  low.connect(master);
  let banks=exhaustPair(ac,engine);
  let left = exhaustBank(ac, 0, banks[0].input),
    right = exhaustBank(ac, 1, banks[1].input);
  let echoPans=[];
  // Early reflections inside the tunnel and between buildings.
  for (let [delayTime, amount] of [
    [0.032, 0.38],
    [0.083, 0.28],
    [0.14, 0.19],
  ]) {
    let d = ac.createDelay(0.25),
      attenuation = gain();
    d.delayTime.value = delayTime;
    attenuation.gain.value = amount;
    low.connect(d);
    shift.connect(d);
    squeal.connect(d);
    d.connect(attenuation);
    let p=ac.createStereoPanner();
    attenuation.connect(p);p.connect(returnGain);echoPans.push(p);
    attenuation.connect(d);
  }
  returnGain.connect(master);
  let r = randomSource(3761);
  function source(fn, n, out) {
    let buf = ac.createBuffer(1, n, ac.sampleRate),
      v = buf.getChannelData(0);
    for (let i = 0; i < n; i++) v[i] = fn(i / n, i);
    let s = ac.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    if (out) s.connect(out);
    s.start();
    return s;
  }
  let sub = source(
    (t) =>
      0.61 * sin(t * tau * 4) +
      0.36 * sin(t * tau * 8) +
      0.18 * sin(t * tau * 5 + 0.32) +
      0.17 * sin(t * tau * 2),
    2048,
    rumble
  );
  let transmission = source((t) => sin(t * tau * 23) + 0.23 * sin(t * tau * 46), 2048, gearbox);
  let rush = source(() => r() * 2 - 1, Math.floor(ac.sampleRate * 1.79), null);
  function noiseBand(node, hz, q) {
    let f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = q;
    rush.connect(f);
    f.connect(node);
    return f;
  }
  noiseBand(wind, 681, 0.67);
  noiseBand(road, 123, 0.73);
  let squeak = noiseBand(squeal, 1390, 4.3),
    intake = noiseBand(breath, 470, 0.84);
  noiseBand(thump, 125, 0.92);
  noiseBand(shift, 389, 0.76);
  for (let a of [engine, wind, squeal, rumble, thump, breath, shift, returnGain, gearbox, road])
    a.gain.value = 0;
  sound = {
    ac,
    master,
    output,banks,echoPans,
    left,
    right,
    sub,
    air,
    low,
    engine,
    rumble,
    wind,
    squeal,
    thump,
    squeak,
    breath,
    shift,
    returnGain,
    gearbox,
    intake,
    transmission,
    road,
    gear: 0,
    gas: 0,
  };
  sound.space=createAcoustics(sound);
}
function quiet() {
  if (!sound) return;
  sound.master.gain.setTargetAtTime(0, sound.ac.currentTime, 0.022);
  clearTimeout(sound.timer);
  if (sound.ac instanceof AudioContext)
    sound.timer = setTimeout(() => {
      if (muted || paused || !driving || event?.finish) sound.ac.suspend();
    }, 190);
}
function pulse(sound, at, hz, duration, volume) {
  let osc = sound.ac.createOscillator(),
    gain = sound.ac.createGain();
  osc.frequency.value = hz;
  osc.type = 'sine';
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain);
  gain.connect(sound.master);
  osc.start(at);
  osc.stop(at + duration + 0.01);
}
function updateSound(c, time = null) {
  if (!sound || muted) {
    c.hit = 0;
    return;
  }
  let a = sound,
    t = time ?? a.ac.currentTime,
    rate = ((c.rpm / 120) * 2048) / a.ac.sampleRate*(c.replayRate||1),
    // A fuel cut interrupts combustion while throttle and runner air
    // remain. Modulate the exhaust without chopping every voice at once.
    demand = c.limiter>0?max(c.gas,c.pedal||0):c.gas,
    load = clamp(demand) * (c.shift>.042?.18:c.air>.052?(c.limiter>0?.304:.689):c.limiter>0?.221:1),
    rev = clamp(c.rpm / 7800);
  let wet = c.q.id === 0 ? smooth((c.q.s - tunnel[0]) / 11) * smooth((tunnel[1] - c.q.s) / 11) : 0;
  let inside = cam === 4;
  function set(p, v, d = 0.04) {
    p.setTargetAtTime(v, t, d);
  }
  function bang(node, v, d) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(v, t);
    set(node.gain, 0, d);
  }
  if (event) {
    let count = max(0, min(3, Math.ceil(event.countdown)));
    if (a.previousCount !== undefined && count < a.previousCount) {
      pulse(a, t, count === 0 ? 890 : 545, count === 0 ? 0.27 : 0.126, 0.139);
    }
    if (
      a.previousGate !== undefined &&
      event.index > a.previousGate &&
      event.time - (event.splits.at(-1) ?? 0) < 0.12
    ) {
      pulse(a, t, 988, 0.085, 0.075);
      pulse(a, t + 0.054, 1318, 0.17, 0.059);
    }
    a.previousCount = count;
    a.previousGate = event.index;
  } else a.previousCount = a.previousGate = undefined;
  set(a.output.gain,volume/10,.032);
  set(a.master.gain,(inside ? 0.42 : 0.49)*(stereo?.929:1));
  set(a.air.frequency, inside ? (stereo?2470:1840) : 9600, 0.12);
  let tone = stereo ? (c.spec === 1?1.25:c.spec === 2?.75:1) : c.spec===2 ? .79:1;
  mixAcoustics(c,a,t,inside,wet,rev,load,rate,set,bang);
  set(a.left.playbackRate, rate * tone, 0.022);
  set(a.right.playbackRate, rate * tone * 1.0026, 0.024);
  set(a.sub.playbackRate, rate * tone * 0.5, 0.021);
  set(a.transmission.playbackRate, rate, 0.026);
  set(a.gearbox.gain, rev * rev * (0.009 + (inside ? 0.015 : 0.003)) * (0.5 + load * 0.5));
  set(a.engine.gain, (0.094 + load * 0.177 + 0.062 * rev + (stereo?.037*(1-load)*rev:0)) * (c.spec ? 1.09 : 1), 0.026);
  set(a.low.frequency, 420 + rev * (stereo?1024:802) + load * (c.spec === 2 ? 970 : c.spec ? 2150 : 1440), 0.036);
  // Muffle the broad intake turbulence behind the firewall and tail.
  // Keep the tonal runners, tire noise, stereo pass-bys and lift transients.
  const rear=cam===0||cam===1?1:cam===3?smooth(.5+.5*cos(orbit)):0;
  const intakeNoise=inside?.96:mix(stereo?.62:.83,stereo?.304:.366,rear);
  set(a.breath.gain,(.021+.29*load*rev)*intakeNoise,.038);
  set(a.intake.frequency,250+rev*(1000-227*rear));
  set(a.rumble.gain, 0.102 + 0.13 * load + 0.037 * rev);
  set(a.wind.gain, min(0.21,c.speed*c.speed*.000116)*(stereo?(inside?.264:.079):.48));
  let dirt=c.q.strip?0:dirtRoad(c.q.id)?.78:c.q.id>=0&&inTown(c.q.id,c.q.s)?0:smooth((c.q.d-4.8)/1.53);
  let asphalt=min(.72,c.speed*.013);
  set(a.road.gain,c.air?0:stereo?asphalt*.49+dirt*smooth(c.speed/19)*.35:asphalt+(!c.q.strip&&c.q.d>5.55&&c.speed>2?.58:0));
  set(a.squeal.gain,c.slip*(c.burnout?.34:stereo?.61*smooth(c.speed/9)*(1-dirt*.86):.92));
  set(a.squeak.frequency, 793 + 785 * c.slip);
  set(a.returnGain.gain, .084+wet*(stereo?.88:1.18)+(inTown(c.q.id,c.q.s)?.31:0),.067);
  if(c.hit>1.6)bang(a.thump,min(3.2,c.hit*.19)*(stereo&&c.strike?(c.strike.kind==='water'?.115:.43):1),.081);
  if (a.gear && a.gear !== c.gear && rev > 0.38) {
    bang(a.shift, c.gear > a.gear ? 0.81 : 0.39, 0.041);
    bang(a.thump, c.gear > a.gear ? 0.94 : 0.47, 0.048);
  } else if (a.gas > 0.73 && c.gas < 0.12 && rev > 0.67) bang(a.shift, 0.38, 0.025);
  a.gear = c.gear;
  a.gas = c.gas;
  c.hit = 0;
}

// The first impact needs two specialized materials and a smoke texture.
// Issue one subpixel draw per material during setup, without using the
// display framebuffer. Buffer and texture allocations are reused in play.
function primeEffects(){
  let pass=new T.Scene(),target=new T.WebGLRenderTarget(2,2);
  let saved=renderer.getRenderTarget();
  let counts=[];
  // Begin traffic warmup
  // A car can enter the frustum for the first time mid-drift. Submit both
  // body programs, the soft contact shadow and a plain depth caster here.
  // Reuse the two-pixel target, existing meshes and their GPU resources.
  const trafficCar=locals[0].car,shade=trafficCar.children[0];
  for(const mesh of [trafficCar,shade,locals[28].car,{geometry:shade.geometry,material:mats.depth}]){
    let proxy=new T.Mesh(mesh.geometry,mesh.material);
    proxy.frustumCulled=false;
    pass.add(proxy);
    counts.push(mesh.geometry.instanceCount);
  }
  // End traffic warmup
  // Prime impact variants before the first visible collision frame.
  for(let {o} of garage[0].body.brandPanels){
    let proxy=new T.Mesh(o.geometry,o.material);
    proxy.frustumCulled=false;pass.add(proxy);
    counts.push(o.geometry.instanceCount);
  }
  for(let mesh of [plumeMesh,shardMesh]){
    counts.push(mesh.geometry.instanceCount);
    let proxy=new T.Mesh(mesh.geometry,mesh.material);
    proxy.geometry.instanceCount=1;
    proxy.frustumCulled=false;
    pass.add(proxy);
  }
  try{
    renderer.setRenderTarget(target);
    renderer.render(pass,camera);
  }finally{
    renderer.setRenderTarget(saved);
    pass.children.forEach((m,i)=>m.geometry.instanceCount=counts[i]);
    target.dispose();
  }
}
