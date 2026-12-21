'use strict';
let hideHUD = false,
  showFps = readSave('fps', true),
  dynamic = readSave('dynamic', true);
let menuIndex = 0,
  targets = [],
  uiScale = 1,
  W = 1280,
  H = 720;
const amber = '#ffb751',
  cream = '#fffaf0',
  aqua = '#72f7d3',
  inkBlue = '#111b25',
  ui = document.getElementById('hud').getContext('2d');
function rect(x, y, w, h, color) {
  ui.fillStyle = color;
  ui.fillRect(x, y, w, h);
}
function label(
  text,
  x,
  y,
  size = 14,
  color = cream,
  weight = 600,
  align = 'left',
  italic = false,
  spacing = 0
) {
  ui.fillStyle = color;
  ui.textAlign = align;
  ui.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px "Segoe UI",Arial,sans-serif';
  ui.letterSpacing = spacing + 'px';
  ui.fillText(String(text), x, y);
  ui.letterSpacing = '0px';
}
function disk(x, y, r, fill, stroke = '', line = 1) {
  ui.beginPath();
  ui.arc(x, y, r, 0, tau);
  if (fill) {
    ui.fillStyle = fill;
    ui.fill();
  }
  if (stroke) {
    ui.strokeStyle = stroke;
    ui.lineWidth = line;
    ui.stroke();
  }
}
function poly(points, fill, border = null, w = 1) {
  ui.beginPath();
  ui.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ui.lineTo(...points[i]);
  ui.closePath();
  ui.fillStyle = fill;
  ui.fill();
  if (border) {
    ui.lineWidth = w;
    ui.strokeStyle = border;
    ui.stroke();
  }
}
function feather(x, y, r) {
  let g = ui.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#06101ace');
  g.addColorStop(0.54, '#07121e69');
  g.addColorStop(1, '#07111b00');
  rect(x - r, y - r, r * 2, r * 2, g);
}
function logo(x, y) {
  for (let i = 0; i < 3; i++) {
    let a = x + i * 9;
    poly(
      [
        [a, y],
        [a + 10, y - 19],
        [a + 17, y - 19],
        [a + 7, y],
      ],
      ['#e75c36', '#ff9849', '#ffd17f'][i]
    );
  }
  label('AURORA', x + 44, y, 24, cream, 900, 'left', true, 3.2);
}
function keyCap(x, y, str, w = 28) {
  rect(x, y - 18, w, 24, '#f9f7ec');
  label(str, x + w / 2, y, 13, inkBlue, 800, 'center');
}
// Cache local route geometry, then cull short sections against the
// rotating circular viewport. The world map is 12 km long. The dial
// shows at most 183 m from the car, including the forward offset.
let compass=null;
function buildCompass(){
  const sea=new Path2D(),strokes=[];
  sea.moveTo(1000,-1260);
  for(let z=-1250;z<=1250;z+=8)sea.lineTo(coast(z),z);
  sea.lineTo(1000,1260);
  for(let r of roads){
    const points=[];
    for(let i=0;i<=r.n;i+=2)points.push(r.pts[i]);
    if(r.loop)points.push(points[0]);
    for(let i=0;i<points.length-1;i+=32){
      let path=new Path2D(),l=1e6,b=1e6,u=-l,v=-b;
      for(let j=i;j<points.length&&j<=i+32;j++){
        let {x,z}=points[j];
        if(j===i)path.moveTo(x,z);else path.lineTo(x,z);
        l=min(l,x);u=max(u,x);b=min(b,z);v=max(v,z);
      }
      strokes.push({path,l:l-190,u:u+190,b:b-190,v:v+190,active:false});
    }
  }
  return {sea,strokes};
}
function mapPaths(c){
  if(!compass)compass=buildCompass();
  ui.fillStyle='#2f93a895';ui.fill(compass.sea);
  ui.lineJoin=ui.lineCap='round';
  ui.strokeStyle='#192d36';ui.lineWidth=10;
  for(let s of compass.strokes){
    s.active=c.x>=s.l&&c.x<=s.u&&c.z>=s.b&&c.z<=s.v;
    if(s.active)ui.stroke(s.path);
  }
  ui.strokeStyle='#fff9df';ui.lineWidth=5.9;
  for(let s of compass.strokes)if(s.active)ui.stroke(s.path);
  if(inField(c.x,c.z,193))fieldMap();
}
function minimap(c) {
  let x = 117,
    y = H - 117;
  ui.save();
  ui.translate(x, y);
  disk(0, 0, 85, '#0a212fc9', '#ffffffa6', 1.4);
  ui.save();
  ui.clip();
  ui.translate(0, 21);
  ui.rotate(-c.h);
  ui.scale(0.58, 0.58);
  ui.translate(-c.x, -c.z);
  mapPaths(c);
  if(!event)routeStroke(ui,gps,7);
  if (event) {
    let p = event.gate;
    disk(p.x, p.z, 8, amber, '#232021', 3);
    if (mode === 1) disk(rival.x, rival.z, 6, '#4b9cff', '#f3faff', 2.5);
    if (event.echoCar) disk(event.echoCar.x, event.echoCar.z, 6, aqua, inkBlue, 2);
  }
  ui.restore();
  let n = -c.h;
  disk(sin(n) * 84, -cos(n) * 84, 10, '#162532');
  label('N', sin(n) * 84, -cos(n) * 84 + 4, 10, cream, 800, 'center');
  poly(
    [
      [0, 9],
      [9, 31],
      [0, 27],
      [-9, 31],
    ],
    amber,
    '#14202a',
    2.4
  );
  ui.restore();
}
function gauges(c) {
  let x = W - 125,
    y = H - 115;
  feather(x, y, 156);
  ui.save();
  ui.translate(x, y);
  let start = PI * 0.9,
    sweep = PI * 1.22,
    f = clamp(c.rpm / 8000);
  ui.lineCap = 'butt';
  for (let i = 0; i < 48; i++) {
    ui.beginPath();
    ui.strokeStyle = i / 48 < f ? (i >= 41 ? '#ff5834' : amber) : i >= 41 ? '#f44b3c84' : '#ffffff54';
    ui.lineWidth = i % 6 === 0 ? 9 : 5.5;
    ui.arc(0, 0, 90, start + (sweep * i) / 48, start + (sweep * (i + 0.81)) / 48);
    ui.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    let a = start + (sweep * i) / 8;
    label(i, cos(a) * 74, sin(a) * 74 + 3.5, 10, i > 6 ? '#ff8b6c' : cream, 700, 'center');
  }
  label(round(c.speed * 3.6), -2, 12, 60, cream, 800, 'center', true, -3.7);
  let reverse = c.vx * sin(c.h) - c.vz * cos(c.h) < -0.4;
  label('KM/H', -3, 32, 11, cream, 700, 'center', false, 2.5);
  poly(
    [
      [-21, 44],
      [23, 44],
      [18, 72],
      [-26, 72],
    ],
    amber
  );
  label(reverse ? 'R' : c.gear, 0, 66, 22, inkBlue, 800, 'center', true);
  if (manual) label(c.rpm>6990?'SHIFT ↑':'M',39,63,12,c.rpm>6990?'#ff865b':aqua,800);
  if (c.slip > 0.36) label('SLIDE', -48, 62, 10, amber, 800, 'right', false, 1.2);
  ui.restore();
}
function raceInfo(c) {
  let e = event;
  let x = W * 0.5;
  if (e.countdown > 0 || e.time < 0.63) {
    let text = e.countdown > 0 ? min(3, Math.ceil(e.countdown)) : 'GO';
    feather(x, H * 0.32, 155);
    label(text, x, H * 0.32 + 23, 94, amber, 900, 'center', true);
  }
  if (e.splitTimer > 0) {
    let delta =
      e.split === null
        ? 'GATE   ' + e.index + '   /   ' + stamp(e.splits.at(-1))
        : (e.split > 0 ? '+' : '−') + Math.abs(e.split).toFixed(2) + ' s    /    BEST';
    let tint = e.split === null || e.split <= 0 ? aqua : amber;
    rect(W - 213, 76, 180, 31, '#0d1925dd');
    label(delta, W - 123, 97, 14, tint, 700, 'center');
  }
  if (e.flash > 0) rect(x - 140, 87, (280 * e.flash) / 0.32, 2, aqua);
  rect(x - 140, 22, 280, 61, '#0d1925dc');
  rect(x - 140, 22, 3, 61, amber);
  label('GATE', x - 119, 41, 10, amber, 700, 'left', false, 1.6);
  label(e.index + 1 + ' / ' + e.targets.length, x - 119, 69, 21, cream, 800, 'left', true);
  label('TIME', x + 120, 41, 10, amber, 700, 'right', false, 1.6);
  label(stamp(e.time), x + 120, 69, 25, cream, 700, 'right', true);
  let p = e.gate,
    dist = hypot(c.x - p.x, c.z - p.z),
    theta = angle(atan2(p.x - c.x, c.z - p.z) - c.h);
  if (e.behind) {
    rect(x - 139, 102, 278, 36, '#35191bf1');
    label('MISSED GATE    /    R  RECOVER', x, 126, 14, '#ffba72', 800, 'center', false, 0.65);
  }
  if (dist > 20) {
    let X = x + clamp(theta * 172, -300, 300),
      Y = H * 0.236;
    ui.save();
    ui.translate(X, Y);
    ui.rotate(theta);
    poly(
      [
        [0, -13],
        [10, 8],
        [0, 4],
        [-10, 8],
      ],
      amber,
      '#342519',
      1.7
    );
    ui.restore();
    rect(X - 36, Y + 15, 72, 23, '#0d1925dc');
    label(e.behind ? 'MISSED' : round(dist) + ' m', X, Y + 31, 12, cream, 800, 'center');
  }
  if (mode === 1) {
    let ahead = c.q.id === 0 && c.q.s < nodeS[17] + 32 && c.q.s > rival.q.s && !e.rivalTime;
    label(paceNames[e.pace].toUpperCase() + '   /   PACE', 35, 124, 11, amber, 700, 'left', false, 1.1);
    label(
      ahead ? '1 / 2    LEADING' : '2 / 2    CHASING',
      35,
      102,
      14,
      ahead ? aqua : cream,
      800,
      'left',
      true,
      1
    );
  } else if (e.best) label('BEST   ' + stamp(e.best), 35, 102, 14, aqua, 700);
}
function results() {
  let e = event,
    x = W / 2,
    y = H / 2;
  rect(0, 0, W, H, '#06101e9a');
  rect(x - 238, y - 152, 476, 304, '#101d27ee');
  rect(x - 238, y - 152, 476, 4, amber);
  label((mode?modes[mode]:'FREE DRIVE   /   '+['TOUR','SPORT','DRIFT'][handling]).toUpperCase(), x, y - 108, 13, amber, 800, 'center', false, 3);
  label(
    mode === 1
      ? e.won
        ? 'First place'
        : 'Second place'
      : e.newBest
        ? 'Personal best'
        : 'Lap complete',
    x,
    y - 51,
    40,
    cream,
    800,
    'center',
    true
  );
  label(stamp(e.finish), x, y + 9, 45, cream, 700, 'center');
  label(
    e.newBest ? 'NEW BEST TIME' : 'BEST    ' + stamp(e.best),
    x,
    y + 43,
    13,
    aqua,
    700,
    'center',
    false,
    2
  );
  label(
    'ENTER    RETRY        /        1    FREE DRIVE',
    x,
    y + 109,
    13,
    cream,
    700,
    'center',
    false,
    1
  );
}
function choices() {
  return [
    ['Resume', 'ESC'],
    ['Free drive', '1'],
    ['Riviera sprint', '2'],
    ['Summit time trial', '3'],
    ['Car', classes[selectedCar]],
    ['Paint', paints[colorIndex][0]],
    ['Camera', ['Chase', 'Wide', 'Bonnet', 'Orbit', 'Driver'][cam]],
    ['Graphics', presets[quality].name],
    ['Adaptive resolution', dynamic ? 'On' : 'Off'],
    ['FPS counter', showFps ? 'On' : 'Off'],
    ['Sound', mixNames[muted?0:stereo?2:1]],
    ['Rival pace', paceNames[paceIndex]],
    ['Event guide', lineNames[lineMode]],
    ['Coast map', 'TAB'],
    ['Game volume', volume*10+'%'],
    ['Transmission', manual?'Sequential':'Automatic'],
    ['Free drive traffic',densityNames[density]],
    ['Weather',climates[weatherPending].name],
    ['Motion blur',quality?shutterNames[shutterMode]:'Off · Eco'],
    ['Garage & stunts',event?'FREE DRIVE':'HOME'],
  ];
}
function menu() {
  let center = W / 2,
    top = H / 2 - 301;
  rect(0, 0, W, H, '#07121d9f');
  rect(center - 491, top, 982, 602, '#0c1925ef');
  rect(center - 491, top + 1, 5, 600, amber);
  logo(center - 446, top + 57);
  label('COSTA DI SOLE   /   ITALIA', center + 444, top + 51, 13, amber, 700, 'right', false, 2.6);
  let list = choices();
  targets = [];
  for (let i = 0; i < list.length; i++) {
    let x = center - 450,
      y = top + 68 + 26 * i,
      sel = menuIndex === i;
    rect(x, y, 415, 25, sel ? amber : '#ffffff08');
    targets.push([x, y, 415, 26]);
    label(list[i][0], x + 15, y + 20, 16, sel ? inkBlue : cream, sel ? 800 : 600);
    label(
      (i > 3 && i !== 13 && i !== 19 ? '‹   ' : '') + list[i][1] + (i > 3 && i !== 13 && i !== 19 ? '   ›' : ''),
      x + 396,
      y + 20,
      14,
      sel ? inkBlue : amber,
      700,
      'right'
    );
  }
  let x = center + 18;
  label('DRIVER GUIDE', x, top + 113, 14, amber, 800, 'left', false, 2.1);
  let instructions = [
    ['Throttle  /  Brake & reverse', 'W S  /  ↑ ↓'],
    ['Steer', 'A D  /  ← →'],
    ['Handbrake   /   Handling', 'SPACE   /   E'],
    ['Camera  /  Look back', 'C  /  hold Q'],
    ['Recover  /  Repair  /  Restart', 'R  /  K  /  T'],
    ['Graphics  /  Fullscreen', 'G  /  F'],
    ['Hide HUD  /  Save photo', 'H  /  P'],
    ['Mute  /  Pause', 'M  /  ESC'],
    ['Forest  /  Ramps  /  Drift  /  Crates', '4   /   5 – 7   /   8   /   9'],
    ['Transmission  /  Shift down & up', 'J  /  Z  X'],
    ['Instant replay  /  Traffic  /  Gloves', 'I  /  Y  /  U'],
  ];
  instructions.forEach(([txt, val], i) => {
    label(txt, x, top + 143 + i * 23, 15, '#d5e0e7', 500);
    label(val, center + 441, top + 143 + i * 23, 14, cream, 700, 'right');
  });
  rect(x, top + 395, 420, 1, '#ffffff39');
  let notes = [
    ['Volare    /    Jump park', '0   Flyover     Shift + 0   Domino     Enter   Highlight'],
    [roads.length+' roads   /   '+(networkLength/1000).toFixed(2)+' km', 'Shift + 6   Barrel roll     Shift + 9   Prova     T   Coast'],
    ['1.53 km   /   12 gates', 'Race wheel to wheel to the cape.'],
    ['4.52 km   /   32 gates', 'Complete a lap to race a ghost of your best run.'],
    [
      'Vela S   /   Vela R   /   Nerea GT',
      event
        ? 'Return to free drive to change cars.'
        : 'The R has extra grip. The classic GT slides more easily.',
    ],
    ['Body finish', 'Change the colour of the clear-coated bodywork.'],
    ['Five views', 'Orbit · Drag to rotate, scroll to zoom. Shift adjusts lens.'],
    ['Internal resolution', 'Eco targets 30 FPS. Coast, Vista and Photo target 60.'],
    ['Automatic scaling', 'Reduces resolution if the frame rate drops.'],
    ['Performance display', 'Show the live frame rate and active graphics preset.'],
    ['Engine and surroundings', 'N switches Stereo and Original while driving. M mutes.'],
    ['Sprint pace', 'Club, Sport or Expert. Applies at the next race start.'],
    ['L    /    Event guide', 'Amber suggests lifting. Red suggests braking.'],
    [
      'Travel across the coast',
      event
        ? 'Return to free drive to use fast travel.'
        : 'Tab · GPS      4 · Forest jump      E · Handling',
    ],
    ['Listening level', 'Use [ and ] while driving. This controls game sound only.'],
    ['Use the paddles', 'Z down, X up. Hold Space + W at rest to rev. J returns to auto.'],
    ['Y    /    Passing traffic', 'Local drivers use the coast, the marina and the Cima pass.'],
    ['O    /    Weather', 'Select sunlight, rain or a moonlit drive. Lights are automatic.'],
    ['Shutter    /    Comma', 'Natural for the road. Cinema for wider streaks. Off keeps edges sharp.'],
    ['Officina    /    Garage',event?'The garage is available in free drive.':'Home   Garage     Shift + 9   Offset impact test'],
  ][menuIndex];
  label(notes[0], x, top + 443, 21, cream, 700, 'left', true);
  label(notes[1], x, top + 476, 14, '#c2d1dc', 500);
  if (menuIndex === 2 || menuIndex === 3) {
    let best = readSave('best' + (menuIndex - 1), null);
    label('Best    ' + (best ? stamp(best) : '—'), x, top + 506, 14, aqua);
  }
  label(
    '↑ ↓   SELECT       ← →   CHANGE       ENTER   APPLY',
    x,
    top + 548,
    12,
    amber,
    700,
    'left',
    false,
    0.7
  );
}
const repoStar = document.querySelector('.repo-star');
let wreckBanner;
function paintHUD() {
  const wreckVisible=player.wreck && !salone && !replay && !paused && !showMap;
  if(wreckVisible){
    if(!wreckBanner){
      wreckBanner=document.createElement('div');
      wreckBanner.style.cssText='position:fixed;z-index:100;top:15%;left:50%;transform:translateX(-50%);background:#150e0eef;border-left:5px solid #ff472b;color:white;padding:14px 24px;font:700 clamp(13px,2vw,24px) system-ui;letter-spacing:.08em;text-align:center;pointer-events:none;white-space:pre-line';
      document.body.appendChild(wreckBanner);
    }
    const label=(player.wreck===2?'FATAL IMPACT':'ENGINE DESTROYED')+'  /  '+Math.round(player.wreckForce*3.6)+' km/h equivalent\nR  ·  '+(event||trip?'Restart run':'Recover');
    if(wreckBanner.textContent!==label)wreckBanner.textContent=label;
  }
  if(wreckBanner)wreckBanner.hidden=!wreckVisible;
  const showStar = !salone && !replay && !showMap && (paused || event?.finish || (!driving && !hideHUD));
  if (repoStar && repoStar.hidden !== !showStar) repoStar.hidden = !showStar;
  const cursor=replay?.hidden?'none':paused||event?.finish||!driving?'':'none';
  if(document.documentElement.style.cursor!==cursor)document.documentElement.style.cursor=cursor;
  let c = player;
  uiScale = min(hud.width / 1280, hud.height / 720);
  W = hud.width / uiScale;
  H = hud.height / uiScale;
  ui.setTransform(uiScale, 0, 0, uiScale, 0, 0);
  ui.clearRect(0, 0, W, H);
  if(salone){standUI();return;}
  if(replay){drawReplayUI();return;}
  if (event?.finish) {
    results();
    return;
  }
  if (paused) {
    if (showMap) mapMenu();
    else menu();
    return;
  }
  if (hideHUD) return;
  let g = ui.createLinearGradient(0, 0, 0, 140);
  g.addColorStop(0, '#0a1423ac');
  g.addColorStop(1, '#08152300');
  rect(0, 0, W, 140, g);
  logo(34, 48);
  rect(36, 62, 20, 2, amber);
  label(area(c.q).toUpperCase(), 65, 68, 12, cream, 700, 'left', false, 2.2);
  label((mode?modes[mode]:'FREE DRIVE   /   '+['TOUR','SPORT','DRIFT'][handling]).toUpperCase(), W - 33, 42, 13, cream, 800, 'right', true, 2);
  if (showFps)
    label(
      (fps ? fps + ' FPS   /   ' : driving ? '' : 'READY   /   ') + presets[quality].name.toUpperCase(),
      W - 33,
      64,
      11,
      aqua,
      700,
      'right',
      false,
      1.1
    );
  if(!driverView||camera.aspect<1.55) minimap(c);
  if (!driverView) gauges(c);
  parkInfo(c);
  if (event) raceInfo(c);
  else {nextInstruction();tripPanel(c);}
  if(c.roof)label("ROOF DOWN    /    R   RECOVER",W/2,H-111,16,amber,800,"center");
  if (!driving) {
    if(c.q.strip&&flights.some(j=>abs(crossRun(c.x,c.z)-j.u)<j.width&&cos(c.h-field.h)*j.sign>.75&&(j.v-alongRun(c.x,c.z))*j.sign>25)){
      let x=W/2-304,y=H-60;
      rect(x,y-28,608,56,'#0c1925ee');rect(x,y-28,5,56,amber);
      keyCap(x+18,y+8,'W',32);
      label('HOLD TO JUMP',x+62,y+6,14,cream,900,'left',true,1.14);
      keyCap(x+202,y+8,'HOME',57);label('GARAGE',x+269,y+6,12,cream,800,'left',false,1);
      keyCap(x+356,y+8,'6');label('BIG AIR',x+394,y+6,12,amber,850,'left',false,1);
      keyCap(x+486,y+8,'T');label('COAST',x+526,y+6,12,cream,800,'left',false,1);
      return;
    }
    let x = W / 2 - 160,
      y = H - 53;
    rect(x, y - 26, 320, 48, '#0d1b28d9');
    keyCap(x + 16, y + 3, 'W');
    label('DRIVE', x + 54, y + 3, 13, cream, 700, 'left', false, 1.6);
    keyCap(x + 135, y + 3, 'ESC', 42);
    label('EVENTS & SETUP', x + 187, y + 3, 12, cream, 700, 'left', false, 0.8);
  } else if (toastTime > 0) {
    rect(W / 2 - 163, H - 75, 326, 36, '#0d1b28de');
    label(toast, W / 2, H - 51, 15, cream, 700, 'center');
  }
}
