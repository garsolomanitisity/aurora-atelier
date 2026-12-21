'use strict';
const player = lineup(0),
  keys = new Set(),
  hud = document.getElementById('hud'),
  ctx = hud.getContext('2d');
const garage = [];
let orbitRange=5.3,orbitLift=.61,orbitLens=42;
function zoomOrbit(direction,lens=false){
  if(lens)orbitLens=clamp(orbitLens+direction*3,22,72);
  else orbitRange=clamp(orbitRange*Math.pow(1.105,direction),2.85,16);
  if(!driving) draw(0);
}
let handling=clamp(readSave("handling",1)|0,0,2);
let mechanical=!!readSave("mechanical",true);
let manual=!!readSave('manual',false);
function gearboxMode(useManual){
  manual=useManual;
  save('manual',manual);
  say(manual?'Sequential   /   Z −    X +':'Automatic');
}
let model,
  cam = 0,
  look = player.h,
  fps = 0,
  paused = false,
  driving = false,
  prevTime = 0,
  since = 0,
  count = 0,
  acc = 0;
function paintPlate(name) {
  // Emboss the plate once, including the recessed seal, rim and fasteners.
  // No additional mesh, font file, or per-frame canvas upload.
  const node=document.createElement('canvas');
  node.width=512;node.height=120;
  const g=node.getContext('2d');
  const color=g.createLinearGradient(0,0,0,120);
  for(let [t,v] of [[0,'#525558'],[.056,'#cbcacf'],[.31,'#eeeee7'],[.76,'#e7e5dc'],[.94,'#cfceca'],[1,'#686968']])color.addColorStop(t,v);
  g.fillStyle='#161a20';g.fillRect(0,0,512,120);
  g.beginPath();g.roundRect(1,1,510,118,8);g.clip();
  g.fillStyle=color;g.fillRect(0,0,512,120);
  g.fillStyle='#113689';g.fillRect(0,0,46,120);g.fillRect(466,0,46,120);
  g.lineWidth=2;g.strokeStyle='#101e319a';g.beginPath();g.roundRect(4,4,504,112,7);g.stroke();
  g.strokeStyle='#fff7d650';g.beginPath();g.roundRect(6,7,500,107,5);g.stroke();
  function disc(x,y,r,col){
    g.beginPath();g.fillStyle=col;g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  for(let i=0;i<12;i++){
    let a=i*Math.PI/6;disc(24+12*cos(a),28+12*sin(a),1.63,'#f8dc73');
  }
  g.textAlign='center';g.fillStyle='#fff';g.font='bold 38px Arial';g.fillText('I',24,95);
  disc(488,29,14.6,'#f5d36f');g.fillStyle='#202a45';g.font='bold 17px Arial';g.fillText('26',488,35);
  g.fillStyle='#edf2f7';g.font='bold 20px Arial';g.fillText('RA',488,92);
  const serial=name.trim().split(' ');
  if(serial.length===3){
    disc(196,68,7,'#a8b1ba');disc(196,68,5,'#d1d7d0');disc(196,68,2.5,'#8b92a2');
  }
  g.font='700 92px Bahnschrift, Arial';g.letterSpacing='3px';
  function raised(word,x,width){
    g.save();g.translate(x,0);g.scale(width/g.measureText(word).width,1);
    g.fillStyle='#ffffff';g.fillText(word,0,95);
    g.fillStyle='#747579';g.fillText(word,-1.5,91);
    g.fillStyle='#151923';g.fillText(word,0,93);g.restore();
  }
  if(serial.length===3){
    raised(serial[0],128,107);raised(serial[1],279,140);raised(serial[2],406,93);
  }else raised(name,256,365);
  for(let x of [60,452])for(let y of [17,103]){
    disc(x,y,4.5,'#626262');disc(x,y-.8,3.4,'#dadcd9');disc(x,y,2.4,'#656766');
    g.fillStyle='#3d434c';g.fillRect(x-2,y-.64,4,1.28);
  }
  return U(new T.CanvasTexture(node));
}
function updateView(c, dt) {
  updateCar(model, c);
  displayLooseParts(c);
  look = angle(look + angle(c.h - look) * (1 - exp(-dt * 7)));
  let h = look,
    back = 6.76,
    up = 2.24,
    reach = 5;
  const chase=cam===0||cam===1;
  if (cam === 1) {
    back = 8.9;
    up = 3.81;
  }
  let flight=smooth(c.clearance/4.8)*smooth(c.air/.32);
  let momentum=atan2(c.vx*cos(c.h)+c.vz*sin(c.h),max(3,c.vx*sin(c.h)-c.vz*cos(c.h)));
  if(chase){
    // Stay closer to the velocity vector as the tail steps out. On long
    // jumps, ease the lens to one side so the landing zone stays in view.
    h+=clamp(momentum,-.68,.68)*smooth(c.speed/9)*.44;
    h+=flight*(cam===0?.39:.13);
    back+=.035*clamp(c.ax||0,-10,9)+flight*2.18;
    up+=flight*(cam===0?.76:1.55)+.19*smooth(c.speed/31);
    reach=mix(reach,1.83,flight);
  }
  if (cam === 2) {
    back = -0.88;
    up = 1.15;
    reach = 15;
    h = c.h;
  }
  if (cam === 3) {
    back = orbitRange;
    up = .81+orbitLift*back/5.3;
    h = c.h + orbit;
    reach = 0.8;
  }
  let behind = keys.has('KeyQ') || pad?.buttons[4]?.pressed;
  driverView = cam === 4 && !behind;
  model.car.visible = !driverView;
  if (driverView) {
    let v = offset(c, -0.327, (1.064+.015*seatHeight) + c.spring * 0.4, 0.143);
    let cant=c.barrel+c.roll;
    v.y+=(c.tilt||0)-.45*(1-cos(cant));
    v.x-=cos(c.h)*.45*sin(cant);v.z-=sin(c.h)*.45*sin(cant);
    camera.position.copy(v);
    let balance=smooth(c.air/.377);
    let pitch=c.pitch*(1.-.61*balance)-.088-.062*balance-clamp(c.ax*.00057,-.01,.009);
    camera.rotation.set(pitch,-c.h-clamp(c.w*.062,-.071,.071),cant-.495*c.roll*(1.-smooth(c.air/.12)),'YXZ');
    viewShock(c,camera,true);
    camera.fov = 65;
    camera.updateProjectionMatrix();
    return;
  }
  if (behind) {
    h += PI;
    back = 5.9;
    up = 1.55;
    reach = 1.2;
  }
  camera.position.set(
    c.x - sin(h) * back,
    c.y + up + .66*(c.tilt||0) - back * clamp(c.pitch,-.32,.32) * (chase?.72-.62*smooth(c.air/.23):.65) * cos(c.h - h),
    c.z + cos(h) * back
  );
  if(!behind&&cam===3&&!replay){
    camera.position.y=max(camera.position.y,c.y+.21);
  }
  if(cam!==2&&(c.q.strip||c.q.d>2.95||cam===3||c.air||abs(angle(c.h-look))>.33||c.shock))constrainCamera(c,camera.position);
  camera.lookAt(
    c.x + sin(h) * reach,
    c.y + 0.81 + c.pitch * reach * (chase?.53:.75) * cos(c.h - h),
    c.z - cos(h) * reach
  );
  if(chase)camera.rotateZ(clamp((c.ay||0)*-.0019,-.032,.032));
  viewShock(c,camera,false);
  camera.fov = (cam === 3 ? orbitLens : 53 + min(7, c.speed * 0.16));
  camera.updateProjectionMatrix();
}
let noInput = 0,
  pendingFrame = false,
  orbit = 0.77,
  padState = [],
  pad = null,
  quietTime = 0,
  perfT = 0,
  perfCount = 0,
  warmFrames = 2;
function pollPad() {
  pad = Array.from(navigator.getGamepads?.() || []).find((x) => x?.connected) || null;
  if (!pad) {
    padState = [];
    return;
  }
  let buttons = pad.buttons.map((b) => b.pressed),
    actions = {
      0: paused ? 'Enter' : 'Space',
      1: paused ? 'Escape' : 'KeyR',
      2: salone?'KeyB':'KeyC',
      10: 'Home',
      3: salone?'KeyV':'KeyT',
      5: salone?'Space':!mode&&!showMap&&!replay?'Stage'+wrap(player.launchId+1,9):'KeyQ',
      11:'Enter',
      8: 'Tab',
      9: 'Escape',
      12: paused?'ArrowUp':'KeyX',
      13: paused?'ArrowDown':'KeyZ',
      14: 'ArrowLeft',
      15: 'ArrowRight',
    };
  for (let i in actions) if (buttons[i] && !padState[i] && (paused || i < 11 || i==='12'||i==='13'||i==='11')) command(actions[i]);
  padState = buttons;
}
function input() {
  let has = (a, b) => +(keys.has(a) || keys.has(b));
  let axis = pad?.axes[0] || 0;
  let analog = Math.sign(axis) * clamp((abs(axis) - 0.12) / 0.88);
  return {
    feather: player.launchId===3&&player.q.strip&&has('ShiftLeft','ShiftRight'),
    digital: !analog || !!(has('KeyD','ArrowRight')||has('KeyA','ArrowLeft')),
    manual,
    gas: max(has('KeyW', 'ArrowUp'), pad?.buttons[7]?.value || 0),
    brake: max(has('KeyS', 'ArrowDown'), pad?.buttons[6]?.value || 0),
    handling,
    steer: clamp(has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + analog, -1, 1),
    hand: keys.has('Space') || pad?.buttons[0]?.pressed,
  };
}
let lastJump=null,jumpBest=+readSave('airBest',0)||0;
function toggleFlight(c){
  c.noclip=!c.noclip;
  c.q=nearest(c.x,c.z);
  const deck=max(.035,terrainHeight(c.x,c.z,c.q,c.y));
  c.y=max(c.y,deck+(c.noclip?.55:.05));
  c.initializedGround=false;
  c.wet=c.turnOver=c.roof=false;
  c.beach=null;
  c.barrel=c.barrelRate=c.roll=c.pitch=c.rollRate=c.pitchRate=c.tilt=0;
  c.vy=c.w=c.slip=c.grind=c.pedal=c.gas=0;
  c.air=.01;
  c.onSea=deck===.035;
  say(c.noclip?'NOCLIP   /   Space up   Shift down   ` exit':'Driving   /   Water enabled',3);
}
function flyCar(c,dt,input){
  c.h+=input.steer*dt*2.1;
  const forward=(input.gas-input.brake)*56;
  const lift=Number(input.hand||false)-Number(keys.has('ShiftLeft')||keys.has('ShiftRight'));
  c.vx=sin(c.h)*forward;
  c.vz=-cos(c.h)*forward;
  c.vy=lift*25;
  c.speed=abs(forward);
  // Stay within the terrain lookup bounds while ignoring all obstacles.
  c.x=clamp(c.x+c.vx*dt,-949,240);
  c.z=clamp(c.z+c.vz*dt,-1049,1049);
  c.y=clamp(c.y+c.vy*dt,-50,500);
  c.q=nearest(c.x,c.z);
  c.air=.01;
  c.clearance=max(0,c.y-max(.035,terrainHeight(c.x,c.z,c.q,c.y)));
}
function physics(dt, controls) {
  acc += dt;
  while (acc >= 1 / 120) {
    let flying=player.air;
    player.swatch=bodyCoats[colorIndex];
    controls.wear=mechanical&&!event&&player.spec!==2;
    if(player.noclip && (event||trip))toggleFlight(player);
    if(player.noclip)flyCar(player,1/120,controls);
    else {
    stepEvent(1 / 120, controls);
    if(!event&&unit)stepUnit(player,1/120,surfaceWater);
    if(!event)moveItems(player,1/120);
    if(!event)tickSkills(player,flying,1/120);
    }
    stepHardware(player,1/120);
    acc -= 1 / 120;
    simTime += 1 / 120;
  }
  toastTime -= dt;
  effects(dt);
  keepMoment();
}
function draw(dt) {
  if(salone){renderStand();paintHUD();return;}
  if(replay){presentReplay();return;}
  if(driving&&!paused&&(!window.runQA||options.live))covered.visit(player);
  followDestination(player);
  updateView(player, dt);
  updateRace();
  drawWorld(player);
  paintHUD();
}
function schedule() {
  if (!pendingFrame && !document.hidden) {
    pendingFrame = true;
    requestAnimationFrame(frame);
  }
}
function frame(ms) {
  pendingFrame = false;
  if (document.hidden) return;
  pollPad();
  if(replay){replayFrame(ms);return;}
  if (paused || event?.finish) return;
  let dt = (ms - prevTime) / 1000;
  if (dt < 1 / presets[quality].cap - 0.001) {
    schedule();
    return;
  }
  // A callback queued during loading can carry a timestamp from before
  // shader compilation. Seed a fresh pair of frame intervals on resume.
  if (warmFrames > 0) {
    dt = 1 / presets[quality].cap;
    warmFrames--;
  }
  prevTime = ms;
  since += dt;
  count++;
  perfT += dt;
  perfCount++;
  if (since >= 0.6) {
    fps = round(count / since);
    since = count = 0;
  }
  // React early on Photo, before spending a full interval at an
  // unsustainable size. Use a longer sample for upward adjustments.
  if (perfT > (quality===3&&scale===1?1.03:1.7)) {
    let avg = perfCount / perfT,
      target = presets[quality].cap;
    if (dynamic) {
      let before = scale;
      if(quality===3){
        // Three sizes reduce repeated render-target churn. Keep 900p
        // while feasible and allow one more drop under heavy contention.
        if(avg<35)scale=scale<=.835?.75:5/6;
        else if(avg<46&&scale>.835)scale=5/6;
        else if(avg<51&&scale===1)scale=11/12;
        else if(avg>58.7&&perfT>1.65)scale=scale<.8?5/6:scale<.9?11/12:1;
      }else if (avg < target * 0.82) scale = max(0.67, scale - 0.085);
      else if (avg > target * 0.972) scale = min(1, scale + 0.04);
      if (before !== scale) resize();
    }
    perfT = perfCount = 0;
  }
  let controls = input();
  physics(min(dt, 0.09), controls);
  draw(min(dt, 0.09));
  if (event?.finish) {
    quiet();
    return;
  }
  updateSound(player);
  if (!controls.gas && !controls.brake && !controls.steer && !controls.hand) noInput += dt;
  else noInput = 0;
  if (noInput > 24) {
    pause();
    return;
  }
  if (noInput > 0 && player.speed < 0.27) quietTime += dt;
  else quietTime = 0;
  if (quietTime > 12) {
    if (event) {
      pause();
      return;
    }
    quiet();
    driving = false;
    fps = 0;
    paintHUD();
    return;
  }
  schedule();
}
function start() {
  if(replay)return;
  if (event?.finish) return;
  initSound();
  if (!driving || paused) {
    driving = true;
    paused = false;
    prevTime = quietTime = noInput = 0;
    since = count = perfT = perfCount = 0;
    warmFrames = 2;
    schedule();
  }
}
function pause() {
  if(replay){stopReplay();paintHUD();return;}
  if (event?.finish) return;
  paused = true;
  covered.flush();
  quiet();
  keys.clear();
  menuIndex = 0;
  paintHUD();
}
function toggleMute() {
  muted = !muted;
  save('muted', muted);
  if (muted) quiet();
  else if (driving && !paused) initSound();
  say(muted ? 'Audio off' : 'Audio on');
}
function changeGraphics(i) {
  applyPreset(wrap(i, presets.length));
  save('quality', quality);
  warmFrames = 2;
  perfT = perfCount = 0;
  say('Graphics   /   ' + presets[quality].name);
}
function changeCar(dir, paint = false) {
  if (event && !paint) return;
  if (paint) colorIndex = wrap(colorIndex + dir, paints.length);
  else selectedCar = wrap(selectedCar + dir, classes.length);
  save('car', selectedCar);
  save('paint', colorIndex);
  variant(model, selectedCar, colorIndex);
  player.spec = selectedCar;
  clearHistory();if(!paint)repairInPlace(player,false);
  if (rivalModel) variant(rivalModel, 1, colorIndex === 1 ? 3 : 1);
  say(classes[selectedCar] + '   /   ' + paints[colorIndex][0]);
}
function menuSelect(dir = 1) {
  if (menuIndex < 4) {
    if (menuIndex) startEvent(menuIndex - 1);
    start();
    return;
  }
  switch (menuIndex) {
    case 4:
      changeCar(dir);
      break;
    case 5:
      changeCar(dir, true);
      break;
    case 6:
      cam = wrap(cam + dir, 5);
      break;
    case 7:
      changeGraphics(quality + dir);
      break;
    case 8:
      dynamic = !dynamic;
      save('dynamic', dynamic);
      scale = 1;
      resize();
      break;
    case 9:
      showFps = !showFps;
      save('fps', showFps);
      break;
    case 10:
      selectMix(dir);
      break;
    case 11:
      paceIndex = wrap(paceIndex + dir, paceNames.length);
      save('pace', paceIndex);
      break;
    case 12:
      lineMode = wrap(lineMode + dir, lineNames.length);
      save('line', lineMode);
      break;
    case 18:setShutter(dir);break;
    case 19:if(event)say('Garage opens in free drive');else enterStand();return;
    case 17:cycleWeather(dir);break;
    case 16:changeDensity(dir);break;
    case 15:
      gearboxMode(!manual);break;
    case 14:
      changeVolume(dir);
      break;
    case 13:
      openMap();
      return;
  }
  draw(0);
}
function photo() {
  updateView(player, 0);
  let visible = lineMesh.visible;
  lineMesh.visible = false;
  try{captureStill(()=>drawWorld(player));}finally{lineMesh.visible=visible;}
  say('Photo saved');
}
// Driving may have borrowed resolution to keep up. Use the full preset
// for a still. Restore both the driving scale and the contents of the canvas.
function captureStill(render){
  const oldScale=scale,full=quality===3&&oldScale<1;
  try{
    if(full){scale=1;resize();}
    printPose(render);
    downloadFrame();
  }finally{
    if(full){scale=oldScale;resize();render();}
  }
}
function downloadFrame(){
  let a = document.createElement('a');
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = 'Aurora-' + Date.now() + '.png';
  a.click();
}
function command(code) {
  if (code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => say('Use F11 for fullscreen'));
    return;
  }
  if(salone){standKey(code);return;}
  if (event?.finish) {
    if (code === 'Enter' || code === 'KeyT' || code === 'Space') restart();
    else if (code === 'Digit1' || code === 'Escape') startEvent(0);
    else return;
    paused = false;
    driving = false;
    start();
    return;
  }
  if(replay){replayAction(code);return;}
  if (showMap) {mapCommand(code);return;}
  if(code==='Home'){if(event)say('Garage opens in free drive');else enterStand();return;}
  if(code==='KeyI'){openReplay();return;}
  if(code==='Enter'&&!paused&&!event&&driving){instantHighlight();return;}
  if (code === 'Tab') {
    openMap();
    return;
  }
  if (code === 'Escape') {
    if (paused) start();
    else pause();
    return;
  }
  if(code==='Digit9'&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))){goVolare(8);return;}
  if(/^Stage[0-8]$/.test(code)){goVolare(+code[5]);return;}
  if(code==='Digit0'&&(cam!==3||paused)){
    goVolare(keys.has('ShiftLeft')||keys.has('ShiftRight')?6:5);return;
  }
  if(code==='Digit6'&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))){goVolare(7);return;}
  if(/^Digit[5-9]$/.test(code)){goVolare(+code[5]-5);return;}
  if (paused) {
    if (code === 'ArrowDown' || code === 'KeyS') menuIndex = wrap(menuIndex + 1, choices().length);
    if (code === 'ArrowUp' || code === 'KeyW') menuIndex = wrap(menuIndex - 1, choices().length);
    if (code === 'Enter' || code === 'Space') menuSelect();
    if (menuIndex >= 4 && (code === 'ArrowRight' || code === 'ArrowLeft'))
      menuSelect(code === 'ArrowLeft' ? -1 : 1);
    if (/^Digit[1-3]$/.test(code)) {
      startEvent(Number(code[5]) - 1);
      start();
    }
    if (paused) paintHUD();
    return;
  }
  switch (code) {
    case 'Backquote':
      if(event||trip)say('Noclip requires free drive without a route');
      else toggleFlight(player);
      break;
    case 'Digit1':
    case 'Digit2':
    case 'Digit3':
      startEvent(Number(code[5]) - 1);
      break;
    case 'Backspace':case 'Delete':if(gps)cancelDirections(true);break;
    case 'Digit4':if(!event){jumpStart();say('Selva jump   /   Hold W',2.6);}else say('Press 1 for free drive');break;
    case 'Equal':case 'Minus':if(cam===3)zoomOrbit(code==='Equal'?-1:1);return;
    case 'Digit0':orbitRange=5.3;orbitLens=42;orbitLift=.61;orbit=.77;break;
    case 'KeyE':handling=wrap(handling+1,3);save('handling',handling);say(['Touring   /   assisted','Sport   /   balanced','Drift   /   rear bias'][handling]);break;
    case 'KeyO':cycleWeather();break;
    case 'KeyY':changeDensity();break;
    case 'KeyT':
      restart();
      break;
    case 'KeyK':
      if(keys.has('ShiftLeft')||keys.has('ShiftRight')){
        mechanical=!mechanical;save('mechanical',mechanical);
        say(mechanical?'Vela damage   /   Handling + body':'Vela damage   /   Body only',2.2);
      }else repairInPlace(player);break;
    case 'KeyR':
      resetCar();
      break;
    case 'KeyC':
      if(keys.has('ShiftLeft')||keys.has('ShiftRight'))cam=cam===4?0:4;
      else cam=(cam+1)%5;
      if(cam===4)say('End   Displays      PgUp / PgDn   Seat',2.08);
      break;
    case 'PageUp':case 'PageDown':case 'End':
      if(cam===4)seatControl(code);
      break;
    case 'Comma':setShutter(1);say('Motion blur    /    '+(quality?shutterNames[shutterMode]:'Off · Eco'));break;
    case 'KeyG':
      changeGraphics(quality + 1);
      break;
    case 'KeyV':
      changeCar(1);
      break;
    case 'KeyB':
      changeCar(1, true);
      break;
    case 'KeyH':
      hideHUD = !hideHUD;
      break;
    case 'KeyU':
      glovesOn=!glovesOn;save('gloves',glovesOn);say(glovesOn?'Driver visible':'Driver hidden');break;
    case 'KeyJ':gearboxMode(!manual);break;
    case 'KeyX':case 'KeyZ':{
      if(event?.countdown>0)break;
      let reason=paddle(player,code==='KeyX'?1:-1);
      if(reason)say(reason,1.12);
      else if(!manual)gearboxMode(true);
      break;
    }
    case 'KeyN':
      if(muted)toggleMute();
      stereo=!stereo;save('stereo',stereo);say(stereo?'Stereo mix':'Original mix');
      break;
    case 'BracketLeft': case 'BracketRight':
      changeVolume(code==='BracketLeft'?-1:1);
      break;
    case 'KeyM':
      toggleMute();
      break;
    case 'KeyL':
      lineMode = wrap(lineMode + 1, lineNames.length);
      save('line', lineMode);
      say('Event guide   /   ' + lineNames[lineMode]);
      break;
    case 'KeyP':
      photo();
      break;
    default:
      if (!/^(Key[WASDQ]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(code)) return;
  }
  start();
}
function fitHUD() {
  let factor = min(1.5, devicePixelRatio, 1920 / innerWidth);
  hud.width = round(innerWidth * factor);
  hud.height = round(innerHeight * factor);
}
async function mainGame() {
  await Promise.all([setupRenderer(),unpackVela(velaAsset)]);
  await preparePaint();
  common.carplate = paintPlate('AU 017 RA');
  buildGround();
  buildPavement();
  buildVolare();
  buildScenery();
  streetLights();
  bakeHorizon();
  if (!window.runQA || options.multi !== '0') groupWorld();
  packDistrict();
  stageBuffers();stageTextures();
  initProbe();
  initFilm();
  carMaterials();
  model = garage[0] = makeCar();
  initLooseParts(model);
  initEvents();
  initLocalCars();setupItems();
  initEffects();
  initDebris();
  initWeather();
  await setWeather(clamp(readSave('weather',0)|0,0,climates.length-1));
  selectedCar = clamp(readSave('car', 1) | 0, 0, classes.length - 1);
  colorIndex = clamp(readSave('paint', 6) | 0, 0, paints.length - 1);
  player.spec = selectedCar;
  look=player.h;
  paceIndex = clamp(paceIndex | 0, 0, paceNames.length - 1);
  lineMode = clamp(lineMode | 0, 0, lineNames.length - 1);
  variant(model, selectedCar, colorIndex);
  applyPreset(clamp(readSave('quality', 1) | 0, 0, presets.length - 1));
  fitHUD();
  document.getElementById('splash').style.display = 'none';
  if (window.runQA && !options.interact) {
    await runQA();
    return;
  }
  // The first world draw allocates the depth comparison sampler and
  // reflection probe. Warm damage programs only once both are live.
  printPose(()=>draw(0.1));
  if(!window.runQA||options.prime!=='0')primeEffects();
  // A newly opened app window can send an extra resize after the first
  // frame. Keep the parked preview intact and coalesce resize drags.
  let lastViewport=[innerWidth,innerHeight,devicePixelRatio].join('/'), pendingFit;
  function settleViewport(){
    const key=[innerWidth,innerHeight,devicePixelRatio].join('/');
    if(lastViewport===key)return;
    lastViewport=key;
    resize();fitHUD();
    if(!driving&&!salone&&!replay)printPose(()=>draw(0));
    else draw(0);
  }
  window.addEventListener('resize', () => {
    clearTimeout(pendingFit);
    pendingFit=setTimeout(settleViewport,driving?65:145);
  });
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // Tab opens the map. Shift+Tab reaches the GitHub link while parked.
    if (e.code === 'Tab' && e.shiftKey && repoStar && !repoStar.hidden) {
      e.preventDefault();
      repoStar.focus();
      return;
    }
    if (e.target === repoStar) {
      if (e.code === 'Enter') return;
      repoStar.blur();
      if (e.code === 'Escape') return;
    }
    if (e.code === 'Space' || e.code === 'Backspace' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if(e.repeat&&!(salone&&/^(Key[AD]|Equal|Minus)$/.test(e.code))&&!(replay&&/^(ArrowLeft|ArrowRight|Key[WASD])$/.test(e.code)))return;
    keys.add(e.code);
    command(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    if(salone){salone.fromPause=true;salone.grab=false;}
    else if (driving||replay) pause();
    keys.clear();
  });
  document.addEventListener('visibilitychange', () => {
    if(document.hidden&&salone){salone.fromPause=true;salone.grab=false;}
    else if (document.hidden && (driving||replay)) pause();
  });
  function hovered(e) {
    let x = (e.clientX * W) / innerWidth,
      y = (e.clientY * H) / innerHeight;
    if(showMap)return -1;
    return targets.findIndex(([a, b, w, h]) => x >= a && x <= a + w && y >= b && y <= b + h);
  }
  window.addEventListener('pointermove', (e) => {
    if(salone){standPoint(e);return;}
    if(replay){if(e.buttons===1)scrubReplay(e);return;}
    if (paused) {
      let i = hovered(e);
      if (i >= 0) {
        menuIndex=i;
        paintHUD();
      }
    } else if (cam === 3 && e.buttons === 1) {
      orbit += e.movementX * 0.009;
      orbitLift=clamp(orbitLift+e.movementY*.022,-.48,7.6);
      if (!driving) draw(0);
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (e.composedPath().includes(repoStar)) return;
    if(salone){standPoint(e,true);return;}
    if(!driving&&!paused&&player.q.strip&&e.clientY*H/innerHeight>H-97&&abs(e.clientX*W/innerWidth-W/2+33)<77){enterStand();return;}
    if(replay){scrubReplay(e,true);return;}
    if(showMap){mapClick(e.clientX*W/innerWidth,e.clientY*H/innerHeight);return;}
    if (paused) {
      let i = hovered(e);
      if (i >= 0) {
        menuIndex = i;
        menuSelect((e.clientX * W) / innerWidth < W / 2 - 173 ? -1 : 1);
      }
    } else if (!driving) start();
  });
  window.addEventListener('wheel',e=>{
    if(salone){standZoom(e.deltaY);return;}
    if(replay){scrollReplay(e);return;}
    if(showMap){tripStep(Math.sign(e.deltaY));paintHUD();return;}
    if(!paused&&cam===3)zoomOrbit(Math.sign(e.deltaY),e.shiftKey);
  },{passive:true});
  window.addEventListener('pagehide',covered.flush);
  window.addEventListener('gamepadconnected', () => {
    if (!driving) start();
  });
  setInterval(() => {
    if ((!driving || paused || event?.finish) && !document.hidden) {
      pollPad();
      if (pad && !driving && !paused && input().gas > 0.1) start();
    }
  }, 140);
  if (window.runQA && options.interact) {
    await interactionChecks();
  }
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    pause();
    fail('Graphics context lost. Reload Aurora to continue.');
  });
}
mainGame();
