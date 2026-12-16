'use strict';
// The ghost reuses the car meshes. One pose per 0.1 s is enough for a
// non-contact reference. No physics or reflection pass is needed for it.
const echoModels = [];
let bestEcho;
const traceStep = 12,
  poseSize = 9,
  maxFrames = 6000;
function recordPose(e, c) {
  if (e.trace === null) return;
  if (e.trace.length >= poseSize * maxFrames) {
    e.trace = null;
    return;
  }
  e.trace.push(
    round(c.x * 100),
    round(c.z * 100),
    round(c.y * 100),
    round(c.h * 1000),
    round(c.pitch * 1000),
    round(c.roll * 1000),
    round(c.bank * 1000),
    round(c.steer * 100),
    round(c.spin * 10)
  );
}
function loadEcho(e) {
  let data = readSave('echo', null);
  if (
    !data ||
    data.best !== e.best ||
    ![0, 1, 2].includes(data.spec) ||
    !Array.isArray(data.path) ||
    data.path.length % poseSize ||
    data.path.length < poseSize * 2 ||
    data.path.length > poseSize * maxFrames ||
    !data.path.every(Number.isFinite)
  )
    return;
  e.echo = data.path;
  let classic = Number(data.spec === 2);
  if (!echoModels[classic]) {
    if (!garage[classic]) {
      garage[classic] = grandTourer();
      garage[classic].car.visible = false;
    }
    let initial = garage[classic],
      parts = new Map();
    let tint = new T.ShaderMaterial({
      vertexShader: `
      varying vec3 N, ray;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        ray=pos.xyz-cameraPosition;
        N=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
      fragmentShader: `
      varying vec3 N,ray;
      void main(){
        vec3 norm=normalize(N);
        float rim=pow(1.-min(1.,abs(dot(normalize(ray),norm))),2.7);
        float dotMask=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.);
        if (dotMask<.5 && rim<.55)discard;
        vec3 cyan=vec3(.035,.25,.29)+vec3(.3,.7,.61)*(.24*norm.y+.32+rim);
        gl_FragColor=vec4(cyan,1.);
      }`,
      side: T.DoubleSide,
    });
    function duplicate(object) {
      let copy = object.clone(false);
      if (copy.isMesh) copy.material = tint;
      parts.set(object, copy);
      for (let child of object.children) copy.add(duplicate(child));
      return copy;
    }
    const car = duplicate(initial.car);
    car.visible = false;
    scene.add(car);
    echoModels[classic] = {
      car,
      classic:!!classic,
      wing: parts.get(initial.wing),
      body: parts.get(initial.body),
      kit: parts.get(initial.kit),
      brakeLamp: U(0),
      wheels: initial.wheels.map((w) => ({
        hub: parts.get(w.hub),
        wheel: parts.get(w.wheel),
        front: w.front,
      })),
    };
  }
  bestEcho = echoModels[classic];
  if (bestEcho.kit) bestEcho.kit.visible = data.spec === 1;
  e.echoCar = vehicle(e.start, 1.78);
}
function placeEcho(e) {
  let u = e.time * (120 / traceStep),
    a = floor(u) * poseSize,
    b = a + poseSize;
  let samples = e.echo,
    c = e.echoCar;
  let usable = b < samples.length;
  if (!usable) {
    bestEcho.car.visible = false;
    e.echoCar = null;
    return;
  }
  let t = u % 1;
  // A recovery is a discontinuity. Never interpolate a car across the map.
  if (abs(samples[a] - samples[b]) > 760 || abs(samples[a + 1] - samples[b + 1]) > 760) t = 0;
  let v = (j, k = 100) => mix(samples[a + j], samples[b + j], t) / k;
  c.x = v(0);
  c.z = v(1);
  c.y = v(2);
  c.h = samples[a + 3] * 0.001 + angle((samples[b + 3] - samples[a + 3]) * 0.001) * t;
  c.pitch = v(4, 1000);
  c.roll = v(5, 1000);
  c.bank = v(6, 1000);
  c.steer = v(7);
  c.spin = v(8, 10);
  let d = hypot(c.x - player.x, c.z - player.z);
  bestEcho.car.visible = d > 5.8 && d < 116 && !e.finish;
  if (bestEcho.car.visible) updateCar(bestEcho, c);
}
// Curvature sampled on the actual centerline. Walk backwards through the
// corners with v0² = v1² + 2as to find an approachable braking envelope.
const paceNames = ['Club', 'Sport', 'Expert'],
  paceCaps = [24, 28.5, 32.6],
  lineNames = ['Off', 'Braking', 'Full'];
let paceIndex = readSave('pace', 1),
  lineMode = readSave('line', 1),
  lineMesh,
  guide,
  guidePos,
  guideColors;
function prepareLine() {
  let count = main.n,
    ds = main.step;
  guide = main.pts.slice(0, count).map((p, i) => {
    let k = angle(main.pts[wrap(i + 3, count)].h - main.pts[wrap(i - 3, count)].h) / (6 * ds);
    let safe2 = min(54 ** 2, 9 / (abs(k) + 0.00012));
    let lane = clamp(k * 74, -1.5, 1.5) + 0.58;
    let points = [];
    for (let s of [-1, 1]) {
      for (let [x, z] of [
        [0, 0.76],
        [0.505, -0.36],
        [0.493, -0.86],
        [0, 0.26],
      ]) {
        let q = main.point(p.s + z, lane + x * s, 0.042);
        points.push(q.x, q.y, q.z);
      }
    }
    return { safe2, points };
  });
  for (let i = 2 * count - 1; i >= 0; i--) {
    let p = guide[i % count];
    p.safe2 = min(p.safe2, guide[(i + 1) % count].safe2 + 2 * 8.1 * ds);
  }
  let geom = new T.BufferGeometry(),
    indices = [];
  guidePos = new T.BufferAttribute(new Float32Array(24 * 24), 3).setUsage(T.DynamicDrawUsage);
  guideColors = new T.BufferAttribute(new Float32Array(24 * 24), 3).setUsage(T.DynamicDrawUsage);
  geom.setAttribute('position', guidePos);
  geom.setAttribute('color', guideColors);
  for (let i = 0; i < 24 * 8; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  geom.setIndex(indices);
  let mat = new T.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
     varying vec4 marker;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       marker=vec4(color,.68*(1.-smoothstep(59.,113.,length(p.xyz))));
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader: 'varying vec4 marker; void main(){gl_FragColor=marker;}',
  });
  lineMesh = new T.Mesh(geom, mat);
  lineMesh.frustumCulled = false;
  lineMesh.visible = false;
  lineMesh.renderOrder = 11;
  scene.add(lineMesh);
}
function guideLine(c) {
  if (!lineMesh) return;
  lineMesh.visible = false;
  if (!event || !lineMode || event.finish || hideHUD || c.q.id !== 0 || c.q.d > 12 || event.behind)
    return;
  let i0 = 2 * Math.ceil(((c.q.s + 6) / main.step) * 0.5),
    j = 0;
  for (let i = 0; i < 20; i++) {
    let idx = (i0 + 2 * i) % guide.length,
      mark = guide[idx];
    let dist = (i0 + 2 * i) * main.step - c.q.s;
    if (mode === 1 && c.q.s + dist > nodeS[17]) break;
    let margin = sqrt(mark.safe2) * (c.spec === 2 ? 0.95 : 1) - c.speed;
    if (lineMode === 1 && (margin > 2.75 || dist > clamp(c.speed * 1.85, 32, 78))) continue;
    let color =
      margin < -0.45 ? [1, 0.155, 0.06] : margin < 2.75 ? [1, 0.69, 0.07] : [0.167, 0.951, 0.84];
    guidePos.array.set(mark.points, j * 24);
    for (let k = 0; k < 8; k++) guideColors.array.set(color, j * 24 + k * 3);
    j++;
  }
  if (j) {
    lineMesh.visible = true;
    lineMesh.geometry.setDrawRange(0, j * 12);
    guidePos.needsUpdate = true;
    guideColors.needsUpdate = true;
  }
}
