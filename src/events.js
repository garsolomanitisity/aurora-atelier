'use strict';
const modes = ['Free drive', 'Riviera sprint', 'Summit time trial'],
  paints = [
    ['Rosso', 0.82, 0.055, 0.025],
    ['Blu', 0.032, 0.285, 0.64],
    ['Perla', 0.93, 0.903, 0.835],
    ['Sole', 1, 0.54, 0.022],
    ['Laguna', 0.025, 0.46, 0.38],
    ['Grafite', 0.129, 0.151, 0.17],
    ['Vesuvio', .77, .178, .048],
    ['Viola', .288, .104, .504],
    ['Zaffiro', .018, .102, .267],
    ['Verdoro', .293, .49, .117],
  ];
const bodyCoats=paints.map(a=>(Math.round(255*a[1])<<16)|(Math.round(255*a[2])<<8)|Math.round(255*a[3]));
const classes = ['Vela S', 'Vela R', 'Nerea GT'];
let mode = 0,
  event = null,
  rival,
  rivalModel,
  gate,
  selectedCar = 0,
  colorIndex = 0,
  toast = '',
  toastTime = 0;
function say(s, sec = 2.4) {
  toast = s;
  toastTime = sec;
}
function readSave(k, def) {
  try {
    let a = localStorage.getItem('aurora5.' + k);
    return a === null ? def : JSON.parse(a);
  } catch {
    return def;
  }
}
function save(k, v) {
  try {
    localStorage.setItem('aurora5.' + k, JSON.stringify(v));
  } catch {}
}
function stamp(time) {
  if (!Number.isFinite(time) || time < 0) return '—';
  let ticks = round(time * 100);
  return floor(ticks / 6000) + ':' + ((ticks % 6000) / 100).toFixed(2).padStart(5, '0');
}
function variant(m, carId, color) {
  if (m === model && m.classic !== (carId === 2)) {
    m.car.visible = false;
    let family = Number(carId === 2);
    if (!garage[family]) garage[family] = grandTourer();
    model = m = garage[family];
    m.car.visible = !driverView;
  }
  m.kit.visible = carId === 1;
  m.raceTrim.value=m===model?styleWeight(factoryStyles[carId]):+(carId===1);
  m.finish.value.fromArray(paints[color], 1);
}
function initEvents() {
  prepareLine();
  rivalModel = makeCar();
  rivalModel.privateer.value=0;
  rivalModel.car.visible = false;
  variant(rivalModel, 1, 1);
  let b = new Batch(),
    l = new Batch(),
    pole = rgb(0x20252a),
    gold = [1.55, 0.65, 0.12];
  for (let side of [-1, 1]) {
    b.box(origin, 0.19, 4.68, 0.2, pole, side * 5.39, 2.21, 0);
    l.box(origin, 0.08, 4.59, 0.08, gold, side * 5.25, 2.22, 0.096);
    for (let i = 0; i < 4; i++) {
      let j = i * 0.82 + 0.74,
        x = side * 5.24;
      l.beam(V(x, j, 0.16), V(x - 0.45 * side, j + 0.27, 0.16), 0.071, gold, 4);
      l.beam(V(x - 0.45 * side, j + 0.27, 0.16), V(x, j + 0.54, 0.16), 0.071, gold, 4);
    }
  }
  gate = new T.Group();
  scene.add(gate);
  l.mesh('lit', gate);
  b.mesh('flat', gate);
  gate.visible = false;
}
function nextGate() {
  let m = event.targets[event.index];
  if (m === undefined) {
    gate.visible = false;
    return;
  }
  let p = main.point(m);
  event.gate = p;
  event.previousFront = (player.x - p.x) * sin(p.h) - (player.z - p.z) * cos(p.h);
  gate.position.copy(pos(p));
  gate.rotation.y = -p.h;
  gate.visible = true;
}
function startEvent(id) {
  clearHistory();nearestMotor=null;
  if(!id&&event)clearDriveway(player);
  if(id)cancelDirections();
  if (bestEcho) bestEcho.car.visible = false;
  lineMesh.visible = false;
  mode = id;
  rivalModel.car.visible = false;
  gate.visible = false;
  toastTime = 0;
  event = null;
  if (!id) {
    say('Free drive');
    return;
  }
  let start = id === 1 ? 15 : nodeS[18],
    total = id === 1 ? nodeS[17] - start : L,
    targets = [];
  let n = id === 1 ? 12 : 32;
  for (let i = 1; i <= n; i++) targets.push(start + (i / n) * total);
  event = {
    start,
    total,
    targets,
    index: 0,
    time: 0,
    countdown: 3.2,
    behind: false,
    rivalS: 0,
    finish: 0,
    best: readSave('best' + id, null),
    previous: readSave('splits' + id, null),
    splits: [],
    pace: paceIndex,
    trace: [],
    ticks: 0,
    splitTimer: 0,
  };
  Object.assign(player, vehicle(start, 1.78));
  player.spec = selectedCar;
  look = player.h;
  if (id === 2) {
    recordPose(event, player);
    loadEcho(event);
  }
  if (id === 1) {
    rival = vehicle(start, -1.87);
    rival.spec = 1;
    rival.swatch=bodyCoats[colorIndex===1?3:1];
    rivalModel.car.visible = true;
    variant(rivalModel, 1, colorIndex === 1 ? 3 : 1);
  }
  nextGate();
  clearSkids();
  shadowAt.x = 1e6;
}
function restart() {
  if (mode) startEvent(mode);
  else {
    cancelDirections();
    Object.assign(player, vehicle(15));
    player.spec = selectedCar;
    look = player.h;
    clearHistory();clearDriveway(player);
    clearSkids();
    say('Costa di Sole');
  }
}
function stepEvent(dt, controls) {
  if (event && event.countdown > 0) {
    event.countdown -= dt;
    return;
  }
  if (event?.finish) return;
  let nearby=!event&&density>0;
  if(nearby)driveTraffic(dt,player);
  stepCar(player, dt, controls,nearby?contactTraffic:null,event?0:surfaceWater);
  if(player.wreck)return; // Keep the wreck moving, suspend scoring and gates.
  if (!event){if(trip)advanceTrip(player,simTime+dt);return;}
  let e = event;
  e.time += dt;
  e.splitTimer = max(0, e.splitTimer - dt);
  if (mode === 2 && ++e.ticks % traceStep === 0) recordPose(e, player);
  if (mode === 1) {
    sprintStep(e,rival,player,dt);
  }
  let p = e.gate,
    x = player.x - p.x,
    z = player.z - p.z,
    front = x * sin(p.h) - z * cos(p.h),
    lat = x * cos(p.h) + z * sin(p.h);
  let previous = e.previousFront;
  e.previousFront = front;
  if (previous < 0 && front >= 0 && front < 1.6 && abs(lat) < 5.95 && abs(player.y - p.y) < 2.4) {
    e.splits.push(e.time);
    let prior = e.previous?.[e.index];
    e.split = Number.isFinite(prior) ? e.time - prior : null;
    e.splitTimer = 2.1;
    e.index++;
    e.behind = false;
    if (e.index === e.targets.length) {
      e.finish = e.time;
      e.newBest = !e.best || e.finish < e.best;
      if (e.newBest) {
        save('best' + mode, e.finish);
        save('splits' + mode, e.splits);
        if (mode === 2 && e.trace) save('echo', { best: e.finish, spec: selectedCar, path: e.trace });
      }
      e.won = !e.rivalTime || e.rivalTime > e.finish;
      gate.visible = false;
      return;
    }
    nextGate();
    e.flash = 0.32;
  } else if (front > 1.6 && front < 25 && abs(lat) < 28) e.behind = true;
  if (front < -1 && abs(lat) < 24) e.behind = false;
  if (e.flash) e.flash = max(0, e.flash - dt);
}
function resetCar() {
  if(player.wreck && (event||trip)){restart();return;}
  if(!event&&!trip&&player.q.strip&&player.launchId>=0){goVolare(player.launchId);return;}
  if (event) {
    let e = event,
      last = e.index ? e.targets[e.index - 1] : e.start;
    Object.assign(player, vehicle(last, 1.8));
    player.spec = selectedCar;
    e.behind = false;
    nextGate();
  } else {
    if(trip?.started!=null){trip.penalty+=5;say('Recovery   /   +5 s');}
    recover(player);clearDriveway(player);
  }
  clearHistory();
  look = player.h;
  shadowAt.x = 1e6;
  clearSkids();
}
function updateRace() {
  guideLine(player);
  if (mode === 2 && event.echoCar) placeEcho(event);
  if (mode === 1) updateCar(rivalModel, rival);
}
