'use strict';
// Original keeps the first release's signal path and gain curves. Stereo
// separates the exhaust banks, adds intake and road layers, and places the
// sprint rival relative to the listener. No scripts run at audio rate.
// The shipped waveforms are deterministic outputs of the functions below.
// Decode pairs of 12-bit differential samples straight into the channel.
// One gain and predictor per block. Both sides use the previous *decoded*
// float32 samples, so the quantisation error cannot build up from frames.
function decodeBank(bytes,out){
  let i=0,p=0,last=0,before=0;
  while(i<out.length){
    const step=bytes[p++]|bytes[p++]<<8;
    const mode=step>>>14,unit=2**(((step&16383)-8192)/256);
    const a=mode===2?2:mode===1?1:mode===3?.5:0,b=mode===2?-1:0;
    const end=Math.min(i+64,out.length);
    while(i<end){
      let x=bytes[p++],y=bytes[p++],z=bytes[p++];
      const l=(x|((y&15)<<8))-2048,r=((y>>4)|(z<<4))-2048;
      const value=Math.fround(last*a+before*b+l*unit);
      out[i++]=value;
      before=last;last=value;
      if(i<end){
        const right=Math.fround(last*a+before*b+r*unit);
        out[i++]=right;
        before=last;last=right;
      }
    }
  }
  if(p!==bytes.length)throw Error('Audio payload length');
}
function storedSound(ac,name,clocked=false){
  if(typeof soundTable==='undefined'||window.runQA&&options.synth)return null;
  const key=clocked?ac.sampleRate+'-'+name:name;
  const entry=soundTable[key];
  if(!entry)return null;
  let raw;
  const data=typeof entry==='string'?entry:entry[1];
  if(Uint8Array.fromBase64)raw=Uint8Array.fromBase64(data);
  else{
    let bytes=atob(data);raw=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)raw[i]=bytes.charCodeAt(i);
  }
  delete soundTable[key];
  let b=ac.createBuffer(1,typeof entry==='string'?raw.byteLength/4:entry[0],ac.sampleRate);
  if(typeof entry==='string')b.copyToChannel(new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4),0);
  else decodeBank(raw,b.getChannelData(0));
  return b;
}
let stereo=!!readSave('stereo',true);
let volume=clamp(+readSave('level',9)||9,1,10);
const mixNames=['Off','Original','Stereo'];
function selectMix(dir) {
  const i=wrap((muted?0:stereo?2:1)+dir,3);
  if(i) {stereo=i===2;save('stereo',stereo);}
  if(muted!==(i===0))toggleMute();
  say('Mix   /   '+mixNames[i]);
}
function changeVolume(dir){
  volume=clamp(volume+dir,1,10);save('level',volume);
  say('Volume   /   '+volume*10+'%');
}
// Two mono manifolds are routed to a left-right pair with unity gain
// at the centre. This also preserves the first mix when both pans are 0.
function exhaustPair(ac,engine){
  let output=ac.createChannelMerger(2);
  output.connect(engine);
  function channel(){
    let input=ac.createGain(),l=ac.createGain(),r=ac.createGain();
    input.connect(l);input.connect(r);
    l.connect(output,0,0);r.connect(output,0,1);
    return {input,l,r};
  }
  return [channel(),channel()];
}
// Render several cycles of charge intake and induction resonances once.
// The loop's 2048-sample crank cycle follows two revolutions. The bank
// texture is supplemented by even firing orders and runner resonances.
function inductionBuffer(ac,spec){
  let stride=2048,n=stride*12,b=ac.createBuffer(1,n,ac.sampleRate),p=b.getChannelData(0);
  let rng=randomSource(7921+spec),cylinders=[8,10,6][spec];
  const shape=[
    [.22,.35,.58,1,.66,.28,.46,.20],
    [.38,.54,.36,1,.84,1,.52,.64,.45,.33],
    [.96,.39,1,.33,.65,.51],
  ][spec];
  for(let fire=0; fire<12*cylinders; fire++){
    let phase=Math.floor(fire*stride/cylinders+5*rng());
    let amp=(.84+.27*rng())*(.65+.45*shape[fire%cylinders]);
    let w=1+.013*(rng()-.5),k=tau*cylinders/stride;
    for(let j=0;j<701;j++){
      let t=j*k*w;
      let pressure=sin(t)*exp(-t*.18)+.63*sin(2.04*t)*exp(-t*.37);
      let rasp=(.41*sin(t*3.09)+.3*sin(t*4.06)+.17*(2*rng()-1))*exp(-t*.33);
      p[(phase+j)%n]+=amp*(pressure+rasp*(spec===2?.35:spec===1?1.33:.87));
    }
  }
  let mean=0;for(let x of p)mean+=x/n;
  for(let j=0;j<n;j++)p[j]=Math.tanh((p[j]-mean)*1.4);
  return b;
}
// An exhaust pressure burst with three lossy reflections. One reusable
// waveform for each engine. Playback is bounded to one short lift event
// every 0.42 s, with its own attack and filtered tail.
function liftBuffer(ac,spec){
  let b=ac.createBuffer(1,round(ac.sampleRate*.42),ac.sampleRate),p=b.getChannelData(0);
  let seed=randomSource(33+spec);
  let harmonics=[98,127,79][spec];
  for(let [offset,amp] of [[[.025,.92],[.126,.28]],[[.019,1],[.103,.54],[.194,.28]],[[.031,.69],[.086,.31]]][spec]){
    let n=round(offset*ac.sampleRate),tint=harmonics*(.91+.18*seed());
    let z=0;
    for(let i=0;i<.193*ac.sampleRate;i++){
      let t=i/ac.sampleRate,attack=1-exp(-t*2400);
      let phase=tau*tint*(t+.0037*(1-exp(-t*188)));
      z=z*.61+(seed()-.5)*.86;
      let tick=(z*2.3+.59*sin(3.414*phase))*exp(-t*124);
      let body=sin(phase)*exp(-t*44)+sin(1.54*phase)*.42*exp(-t*64);
      p[n+i]+=attack*amp*(tick+body);
    }
  }
  return b;
}
function liftOff(a,t,spec,strength){
  let m=a.space;
  let src=a.ac.createBufferSource(),level=a.ac.createGain();
  src.buffer=m.bursts[spec];
  src.playbackRate.value=.91+.25*m.rng();
  level.gain.value=[.119,.211,.084][spec]*strength;
  src.connect(level);
  level.connect(m.depth);
  level.connect(m.reflected);
  src.start(t);
}
// Separate transients for body resonance, bending steel, wood fibres,
// mineral chips, landing compression and water. Delay lines already in
// the engine graph supply reflections at the current location.
function foleyBank(ac) {
  let table={},H=ac.sampleRate;
  let data={
    vehicle:[.94,[[54,.97,.169],[92,.72,.117],[143,.64,.135],[387,.41,.084],[697,.18,.144],[1176,.098,.084],[2981,.041,.064]],52,.118],
    tire:[.34,[[86,.83,.058],[154,.66,.043],[229,.31,.037],[312,.08,.044]],4,.037],
    cone:[.28,[[211,.81,.049],[526,.28,.034],[927,.24,.021]],3,.024],
    crate:[.46,[[88,.66,.088],[212,.33,.08],[302,.21,.048],[608,.31,.058],[983,.17,.036]],22,.048],
    steel:[.71,[[78,.79,.121],[182,.35,.111],[427,.235,.228],[731,.145,.249],[1523,.071,.195],[2119,.05,.143]],23,.091],
    stone:[.53,[[55,.84,.14],[101,.75,.088],[240,.37,.091],[316,.17,.133],[847,.128,.061]],33,.046],
    wood:[.47,[[73,.81,.13],[154,.57,.065],[317,.37,.073],[670,.21,.064],[1042,.074,.062]],14,.061],
    landing:[.51,[[57,.86,.093],[108,.79,.086],[193,.29,.077],[341,.082,.058]],5,.064],
    water:[1.21,[[65,.29,.136],[82,.23,.177],[179,.115,.128]],74,.193]
  };
  for(let [kind,[duration,modes,ticks,loss]] of Object.entries(data)){
    if(table[kind]=storedSound(ac,kind,true))continue;
    let b=table[kind]=ac.createBuffer(1,round(duration*H),H);
    let p=b.getChannelData(0),seed=randomSource(619*ticks),bass=0,air=0;
    for(let i=0;i<p.length;i++){
      let t=i/H,src=seed()*2-1;
      bass+=.037*(src-bass);air+=.35*(src-air);
      let h=kind==='water'?(.19+smooth(t/.079)):.145+.86*exp(-t*48);
      let w=kind==='landing'?.52:1;
      let v=kind==='water'?
        (bass*2.61+air*.76+src*.068)*h*(.62+.28*sin(22*t+.112)+.13*sin(76*t))*exp(-t/(loss*2.28)):
        (bass*3.8+air*.97+src*.263)*h*w*exp(-t/(loss*1.94));
      for(let [f,m,d] of modes){
        let bend=(kind==='steel'?.0101:.0033)*(1-exp(-27*t));
        v+=m*sin(tau*f*(t+bend))*exp(-t/d);
      }
      p[i]=v*smooth(t/(kind==='water'?.051:.0012));
    }
    for(let j=0;j<ticks;j++){
      let start=round((.005+seed()**2*duration*.71)*H);
      let freq=(kind==='steel'?701:kind==='water'?153:490)*(1+3.12*seed());
      let amp=(.22+.78*seed())*(j===0?1.17:.57)*(kind==='landing'?.45:1);
      let fall=.002+.013*seed();
      if(kind==='water'){amp*=.238;fall*=1.55;freq*=2.73;}
      let previous=0;
      for(let i=0;i<min(fall*H*7,p.length-start);i++){
        let t=i/H;
        previous=.55*previous+.87*(seed()-.5);
        p[start+i]+=amp*(sin(tau*freq*t)*.7+previous*2.2)*exp(-t/fall)*smooth(t/.00076);
      }
    }
    // Two short buckling pulses followed by a quieter shower of loose
    // fragments. The high partials take over as the panel stops moving.
    if(kind==='vehicle'||kind==='crate'){
      const metal=kind==='vehicle';
      const count=metal?32:11;
      for(let n=0;n<count;n++){
        const onset=n<2?(n?.103:.032):.081+seed()**1.34*duration*.83;
        const size=n<2?.66:.029+.106*seed();
        const f0=(n===0?86:n===1?144:metal?1690+seed()*1840:377+seed()*426);
        const start=round(onset*H),length=round((n<2?.155:.084)*H);
        let lp=0;
        for(let i=0;i<length&&start+i<p.length;i++){
          let t=i/H;
          lp+=.19*(2*seed()-1-lp);
          let tail=exp(-t*(n<2?19:63))*smooth(t*1440);
          p[start+i]+=size*tail*(sin(tau*f0*t*(1-.45*t))+.51*sin(2.6*tau*f0*t)+lp*(n<2?3.6:1.3));
        }
      }
    }
    for(let j=0;j<p.length;j++)p[j]=Math.tanh(p[j]*(kind==='water'?.75:.93))*smooth((p.length-j)*.002);
  }
  return table;
}
// Metallic ringing and the short hollow knock of a composite panel.
// Synthesize once per material and route through the same location echoes.
function fixtureNote(ac,metal){
  const rate=ac.sampleRate;
  const b=ac.createBuffer(1,round((metal?.293:.164)*rate),rate);
  const p=b.getChannelData(0),noise=randomSource(metal?87021:71939);
  const modes=metal?[[397,.47,.037],[1163,.42,.067],[2248,.29,.028],[4525,.13,.013]]:
    [[216,.51,.052],[393,.35,.036],[584,.25,.031],[1442,.18,.016]];
  let air=0;
  for(let i=0;i<p.length;i++){
    let t=i/rate,n=noise()*2-1;
    air+=.372*(n-air);
    let v=(n-air*.58)*.769*exp(-t*133);
    for(const [hz,g,d] of modes)v+=sin(tau*hz*t)*g*exp(-t/d);
    p[i]=Math.tanh(v)*smooth(t*2190)*smooth((p.length-i)*.002);
  }
  return b;
}
function impactMix(c,a,t,back,set,inside){
  let m=a.space;
  let e=c.strike;
  if(e&&m.latest!==e&&e.force>1.86){
    m.latest=e;
    let gain=a.ac.createGain(),node=a.ac.createBufferSource();
    let depth=clamp((e.force-1.15)/24);
    node.buffer=m.sounds[e.kind]||m.sounds.stone;
    node.playbackRate.value=(1.07-.21*depth)*(.928+m.rng()*.15)*(c.replayRate||1);
    let pan=a.ac.createStereoPanner();
    pan.pan.value=clamp(e.side*.56*back,-.64,.64);
    gain.gain.value=(.083+.89*depth**.71)*(inside?.86:1);
    node.connect(gain);gain.connect(pan);pan.connect(m.depth);
    gain.connect(m.reflected);
    node.start(t);
    // A hard touchdown loads two axles at slightly different times.
    if(e.kind==='landing'&&depth>.19||e.kind==='vehicle'&&depth>.27){
      let echo=a.ac.createBufferSource(),k=a.ac.createGain();
      echo.buffer=m.sounds[e.kind==='landing'?'tire':'steel'];
      echo.playbackRate.value=(.74+m.rng()*.21)*(c.replayRate||1);
      k.gain.value=gain.gain.value*(e.kind==='landing'?.47:.37);
      echo.connect(k);k.connect(pan);echo.start(t+.037+.045*m.rng());
    }
  }
  if(c.cascade&&c.cascade!==m.chain){
    const f=m.chain=c.cascade,dx=f.x-c.x,dz=f.z-c.z;
    const d=max(1,hypot(dx,dz)),node=a.ac.createBufferSource(),gain=a.ac.createGain();
    const pan=a.ac.createStereoPanner(),yaw=cam===3?orbit:0;
    pan.pan.value=clamp((dx*cos(c.h+yaw)+dz*sin(c.h+yaw))/d,-.84,.84);
    gain.gain.value=(inside?.47:.72)*clamp(f.force/14)/(1+d*.069);
    node.buffer=m.sounds.vehicle;
    node.playbackRate.value=(1.09-.26*clamp(f.force/31))*(c.replayRate||1);
    node.connect(gain);gain.connect(pan);pan.connect(m.depth);gain.connect(m.reflected);
    node.start(t+min(.074,d/343));
  }
  const f=c.clink;
  if(f&&f!==m.clink){
    m.clink=f;
    const dx=f.x-c.x,dz=f.z-c.z,d=max(1,hypot(dx,dz)),yaw=cam===3?orbit:0;
    const metal=f.metal||f.index>=4;
    const note=a.ac.createBufferSource(),pan=a.ac.createStereoPanner(),gain=a.ac.createGain();
    note.buffer=metal?(m.ting??=fixtureNote(a.ac,true)):(m.thock??=fixtureNote(a.ac,false));
    note.playbackRate.value=([1.31,1.33,.79,.901,1.18,.96,.97][f.index]+.045*sin(41*f.age))*(c.replayRate||1);
    pan.pan.value=clamp((dx*cos(c.h+yaw)+dz*sin(c.h+yaw))/d,-.89,.89);
    gain.gain.value=(inside?.109:.238)*f.level**.77/(1+.081*d);
    note.connect(gain);gain.connect(pan);gain.connect(m.reflected);pan.connect(m.depth);
    note.start(t+min(.096,d/343));
  }
  let contact=c.grind;
  let rumble=contact*(c.rub?.kind==='steel'?.94:.52);
  let right=c.rub?-(c.rub.nx*cos(c.h)+c.rub.nz*sin(c.h)):0;
  set(m.scrape.gain,rumble*.44,.017);
  set(m.scrapePan.pan,clamp(right*.62*back,-.73,.73),.025);
  set(m.metal.frequency,610+12*c.speed+123*sin(t*9),.024);
  set(m.ring.frequency,1460+17.32*c.speed+160*sin(t*21),.027);
  set(m.splash.gain,c.wet?.28*smooth(c.speed/4):0,.065);
}

// A seeded stereo rain bed. Random decaying impacts supply the roof taps
// heard from inside. The tire and wiper layers follow speed and blade angle.
function rainBed(ac){
  const n=round(ac.sampleRate*3.271),rain=ac.createBuffer(2,n,ac.sampleRate);
  const rng=randomSource(13085);
  for(let j=0;j<2;j++){
    const x=rain.getChannelData(j);
    let low=0;
    for(let i=0;i<n;i++){
      let white=rng()-.5;
      low+=.055*(white-low);
      x[i]=.433*white+low*1.92;
    }
    for(let i=0;i<364;i++){
      let start=floor(n*rng()),frequency=(420+2120*rng())/ac.sampleRate;
      let dec=ac.sampleRate*(.00071+.00341*rng());
      let size=.126+.47*rng()**4;
      for(let h=0;h<dec*4;h++){
        x[(start+h)%n]+=size*exp(-h/dec)*(.72*sin(tau*frequency*h)+rng()-.5);
      }
    }
  }
  return rain;
}
function createAcoustics(a){
  let ac=a.ac,r=randomSource(9893);
  let vol=(to,v=0)=>{let g=ac.createGain();g.gain.value=v;if(to)g.connect(to);return g;};
  function filter(kind,hz,q,target){
    let f=ac.createBiquadFilter();f.type=kind;f.frequency.value=hz;f.Q.value=q;
    f.connect(target);return f;
  }
  function loop(b,to){
    let s=ac.createBufferSource();s.buffer=b;s.loop=true;s.connect(to);s.start();return s;
  }
  function pan(to){
    let p=ac.createStereoPanner();p.connect(to);return p;
  }
  const depth=vol(a.master);
  let diff=ac.createBuffer(2,Math.round(ac.sampleRate*2.037),ac.sampleRate);
  // Use independent channels, including at low speeds. Small scattered
  // impulses in the second band read as loose chips under the tires.
  let gravel=ac.createBuffer(2,Math.round(ac.sampleRate*1.36),ac.sampleRate);
  for(let c=0;c<2;c++){
    let data=diff.getChannelData(c),p=gravel.getChannelData(c);
    for(let i=0;i<data.length;i++)data[i]=2*r()-1;
    for(let i=0;i<143;i++){
      let j=Math.floor(r()*p.length),scale=.31+.68*r(),f=420+2630*r(),decay=.00041+.00187*r();
      let phase=0;
      for(let k=0;k<ac.sampleRate*decay*4;k++){
        let t=k/ac.sampleRate;
        phase+=tau*f/ac.sampleRate;
        p[(j+k)%p.length]+=scale*(sin(phase)*.24+1.17*(r()-.5))*exp(-t/decay);
      }
    }
  }
  let noise=ac.createBufferSource();
  noise.buffer=diff;noise.loop=true;noise.start();
  let  
      breeze=vol(depth),road=vol(depth),skirt=vol(depth);
  let reflected=vol(null,.8);
  let bursts=[0,1,2].map(i=>storedSound(ac,'lift'+i,true)||liftBuffer(ac,i));
  noise.connect(filter('lowpass',792,-2,breeze));
  noise.connect(filter('bandpass',2060,.84,road));
  noise.connect(filter('bandpass',223,1.5,skirt));
  let gravelPan=pan(depth), loose=vol(gravelPan), chips=loop(gravel,filter('lowpass',4340,-2,loose));
  let intakePan=pan(depth), intake=vol(intakePan);
  let mouth=filter('peaking',937,1.25,intake);
  mouth.gain.value=5.2;
  let throat=filter('lowpass',2300,-2,mouth);
  let profiles=[0,1,2].map(i=>storedSound(ac,'intake'+i)||inductionBuffer(ac,i));
  let runners=profiles.map(b=>{
    let g=vol(throat);
    return {voice: loop(b,g),g};
  });
  let patter=vol(depth),tireWater=vol(depth),rubberBlade=vol(depth);
  let roof=filter('lowpass',4300,.11,patter);
  noise.connect(filter('bandpass',2894,.17,tireWater));
  noise.connect(filter('bandpass',247,1.37,rubberBlade));
  let rivalPan=pan(depth),rivalGain=vol(rivalPan),muffle=filter('lowpass',1760,-3,rivalGain);
  let rivalVoice=loop(profiles[1],muffle),passWind=vol(rivalPan);
  noise.connect(filter('bandpass',811,.71,passWind));
  // Longer filtered stereo returns support the early reflections through
  // galleries. Send the uncompressed engine. Both feedback gains stay < 1.
  let tail=vol(depth),wet=filter('lowpass',1960,-3,tail);
  for(let sign of [-1,1]){
    let ear=pan(wet);ear.pan.value=sign*.81;
    let delay=ac.createDelay(.5),gain=vol(ear,sign<0?.42:.32);
    delay.delayTime.value=sign<0?.176:.217;
    let loss=filter('lowpass',1730,-3,gain);
    a.low.connect(delay);a.shift.connect(delay);intake.connect(delay);reflected.connect(delay);
    delay.connect(loss);gain.connect(delay);
  }
  // A slip tone with continuous frequency modulation underneath the noise
  // band, and a separate whine keyed to reverse wheel speed.
  let squealPan=pan(depth),squeal=vol(squealPan);
  let tone=ac.createOscillator(),secondary=ac.createOscillator(),beat=ac.createOscillator();
  beat.frequency.value=19.3;
  let wobble=vol(tone.frequency,9.4);beat.connect(wobble);
  tone.connect(squeal);secondary.connect(vol(squeal,.43));
  tone.start();secondary.start();beat.start();
  let reverse=vol(depth),whine=ac.createOscillator();
  whine.type='triangle';whine.connect(reverse);whine.start();
  // The lift-off transient uses the pressure/noise loops with an envelope.
  // No per-frame AudioBuffer allocation or unbounded list of voices.
  let pop=vol(depth),valve=vol(depth);
  noise.connect(filter('bandpass',105,.84,pop));
  noise.connect(filter('bandpass',2480,1.09,valve));
  let rumble=vol(depth),speed=ac.createOscillator();
  speed.type='triangle';speed.connect(rumble);speed.start();
  let sounds=foleyBank(ac),scrapePan=pan(depth),scrape=vol(scrapePan),splash=vol(depth);
  let metal=filter('bandpass',731,1.17,scrape),ring=filter('bandpass',1637,6.78,scrape);
  noise.connect(metal);noise.connect(ring);noise.connect(filter('lowpass',1860,-3,splash));
  return {patter,roof,tireWater,rubberBlade,sounds,scrape,scrapePan,splash,metal,ring,depth,bursts,reflected,rng:randomSource(20924),breeze,road,skirt,gravelPan,loose,chips,intakePan,intake,throat,runners,
    rivalPan,rivalGain,muffle,rivalVoice,passWind,tail,squeal,squealPan,tone,secondary,
    whine,reverse,pop,valve,speed,rumble,nextRelease:-1};
}

// Track the listener in the same coordinate system as the camera. All
// automation can be scheduled either in real time or on the offline clock.
function mixAcoustics(c,a,t,inside,wet,rev,load,rate,set,bang){
  let m=a.space, k=stereo?1:0, spec=c.spec||0;
  set(m.depth.gain,k,.034);
  let lookingBack=keys.has('KeyQ')||pad?.buttons[4]?.pressed;
  let yaw=(cam===3?orbit:cam===4||cam===2?0:angle(look-c.h))+(lookingBack?PI:0);
  let back=cos(yaw),side=sin(yaw);
  let shift=inside?0:cam===3?.38*side:0;
  let size=(inside?.092:cam===3?.244:cam===2?.10:.173)*back;
  for(let i=0;i<2;i++){
    const pos=k*(shift+(i===0?-size:size));
    let bank=a.banks[i];
    set(bank.l.gain,1-pos,.05);
    set(bank.r.gain,1+pos,.05);
  }
  for(let i=0;i<a.echoPans.length;i++)
    set(a.echoPans[i].pan,k*[-.68,.73,-.35][i]*(.36+.64*wet),.072);
  if(!stereo){
    m.nextRelease=t+.23;m.latest=c.strike;m.chain=c.cascade;m.clink=c.clink;
    return;
  }
  impactMix(c,a,t,back,set,inside);
  let weight = inside?.86:cam===2?1.16:.79+.28*(1-back);
  for(let i=0;i<m.runners.length;i++){
    let runner=m.runners[i];
    set(runner.g.gain,i===spec?1:0,.034);
    if(i===spec)set(runner.voice.playbackRate,rate,.019);
  }
  set(m.intakePan.pan,inside?-.058:-shift*.91);
  const flow=c.limiter>0?max(load,.61*(c.pedal||0)):load;
  set(m.intake.gain,(.015+(.023+rev*.085)*flow+rev*.018)*[.77,1.21,.92][spec]*weight,.03);
  set(m.throat.frequency,420+rev*1160+load*[1120,2000,870][spec]);
  let town=c.q.id>=0 && inTown(c.q.id,c.q.s);
  let nearWall=c.q.id>=0 && c.q.d<8 && wallAt(c.q.id,c.q.s,Math.sign(c.q.t))===2;
  set(m.tail.gain,(wet*.93+(town?.26:nearWall?.114:.021))*(inside?.78:1),.095);
  let velocity=c.speed, fraction=clamp(velocity/51), roll=smooth(velocity/20);
  let off=c.q.strip?0:dirtRoad(c.q.id)?max(.78,smooth((c.q.d-3.48)/1.1)):smooth((c.q.d-4.8)/1.53);
  let grass=town?0:off, wash=grass*smooth(velocity/12)*(c.air||c.wet?0:1);
  let pan=Number.isFinite(c.q.t)?clamp(c.q.t/6,-1,1):0;
  let edge=!c.q.strip&&Number.isFinite(c.q.t)?(1-smooth(abs(c.q.d-4.82)/.59))*roll:0;
  let drive=sin(c.h)*c.vx-cos(c.h)*c.vz;
  let speedSign=drive<-.6?-1:1;
  let rumble=town?off*.063+edge*.026:edge*.013;
  if(fallingRain&&!m.downpour){
    m.downpour=a.ac.createBufferSource();m.downpour.buffer=rainBed(a.ac);
    m.downpour.loop=true;m.downpour.connect(m.roof);m.downpour.start(t);
  }
  let rain=fallingRain*(1-wet),spray=surfaceWater*(1-wet);
  set(m.patter.gain,rain*(inside?.147:.169),.19);
  set(m.roof.frequency,inside?1940:6450,.072);
  set(m.tireWater.gain,(c.air?0:spray)*smooth(velocity/31)*(inside?.047:.057),.101);
  let now=typeof simTime==='undefined'?t:simTime;
  let phase=clamp(wrap(now*.812,1)*1.29);
  let sweep=abs(sin(tau*phase))**.54;
  set(m.rubberBlade.gain,inside?fallingRain*(.016+.097*sweep):0,.039);
  set(m.breeze.gain,(inside?.061:.025)*fraction*fraction*(1-.35*wet),.13);
  set(m.road.gain,c.air?0:(inside?.047:.031)*fraction*(1-.72*grass)+wash*.093);
  set(m.skirt.gain,c.air?0:roll*(.048+.135*off+.084*edge),.052);
  set(m.speed.frequency,22+velocity*2.67,.02);
  set(m.rumble.gain,rumble*roll,.02);
  set(m.gravelPan.pan,pan*.45*back);
  set(m.chips.playbackRate,.64+fraction*.85,.078);
  set(m.loose.gain,wash*(.135+.11*load+.14*c.slip)*(inside?.59:1),.046);
  set(m.reverse.gain,drive<-.6?.023*smooth(-drive/10):0);
  set(m.whine.frequency,118+min(abs(drive),14)*43);
  let sideways = clamp(abs(c.vx*cos(c.h)+c.vz*sin(c.h))*.14);
  let slip=smooth((c.slip-.11)/.75)*(c.burnout?.8:smooth(velocity/16))*(1-grass);
  set(m.tone.frequency,930+sideways*173+velocity*5.31,.038);
  set(m.secondary.frequency,1312+velocity*7.73-sideways*261,.058);
  set(m.squeal.gain,slip*(.024+sideways*.018),.03);
  set(m.squealPan.pan,-clamp(c.w*.45,-.61,.61)*speedSign*back);
  if(a.gas>.68&&c.gas<.12&&rev>.6&&t>=m.nextRelease){
    liftOff(a,t,spec,rev);
    bang(m.pop, (spec===1?.73:.43)*rev,.071);
    bang(m.valve,(spec===1?.128:.033)*rev,.078);
    m.nextRelease=t+.42;
  }else if(a.gear&&a.gear!==c.gear&&rev>.5){
    if(c.gear>a.gear&&t>=m.nextRelease){
      liftOff(a,t,spec,.7*rev);
      m.nextRelease=t+.42;
    }
    bang(m.pop,(spec===1?.47:.24)*rev,.045);
    if(spec===1)bang(m.valve,.091,.04);
  }
  let carVoice=mode===1&&rival&&!event?.rivalTime?rival:!mode&&typeof nearestMotor!=='undefined'?nearestMotor:null;
  if(carVoice){
    let rival=carVoice;
    let dx=rival.x-c.x,dz=rival.z-c.z;
    // A car underneath the player is a few metres away even when both
    // map positions coincide. Attenuation and pass pitch are 3D as well.
    let dy=(rival.y??c.y)-c.y;
    let dist=max(.1,hypot(dx,dy,dz)),h=c.h+yaw;
    let radial=((rival.vx-c.vx)*dx+(rival.vz-c.vz)*dz+((rival.vy||0)-c.vy)*dy)/dist;
    let ratio=clamp(343/(343+radial),.82,1.17);
    let distanceGain=(1-smooth((dist-34)/53))/(1+(dist/11)**1.29);
    let orientation=1-.29*clamp((dx*sin(rival.h)-dz*cos(rival.h))/dist,-1,1);
    set(m.rivalPan.pan,clamp(.9*(dx*cos(h)+dz*sin(h))/dist,-.91,.91),.03);
    set(m.rivalVoice.playbackRate,(rival.rpm/120)*2048/a.ac.sampleRate*ratio,.026);
    set(m.rivalGain.gain,(.067+.142*rival.gas)*distanceGain*orientation*(inside?.63:1),.058);
    let pass=smooth(hypot(rival.vx-c.vx,rival.vz-c.vz)/38)*distanceGain**2;
    set(m.passWind.gain,pass*(inside?.14:.101),.034);
    set(m.muffle.frequency,512+1900*distanceGain);
  }else {set(m.rivalGain.gain,0,.067);set(m.passWind.gain,0,.067);}
}
