'use strict';
// One instanced vertical quad per plant, grouped in cells so entire groves can be culled.
function gridHeight(x, z) {
  // Interpolate on the exact terrain triangle underneath a prop.
  let k = 3,
    a = floor(x / k) * k,
    b = floor(z / k) * k,
    u = (x - a) / k,
    v = (z - b) / k;
  if (u + v <= 1) return (1 - u - v) * earth(a, b) + u * earth(a + k, b) + v * earth(a, b + k);
  return (u + v - 1) * earth(a + k, b + k) + (1 - v) * earth(a + k, b) + (1 - u) * earth(a, b + k);
}
function plantCoast() {
  let atlas = [
    [1, 3, 532, 509],
    [694, 1, 841, 509],
    [994, 1, 1535, 509],
    [1, 513, 512, 1023],
    [515, 524, 1013, 1017],
    [1018, 515, 1535, 1023],
    [3,3,511,509],[615,3,925,510],[1006,5,1534,505],
    [3,518,500,1023],[503,549,1013,968],[1015,516,1534,1023],
  ];
  const vs = `
 uniform vec3 uSun;
 uniform vec4 uCar;
 uniform float uTime;
 attribute vec4 root;
 attribute vec4 rect;
 attribute vec4 leaf;
 varying vec3 P,N,C;
 varying vec2 UV;
 varying vec3 crown;
 void main(){
  vec3 toEye=normalize(vec3(cameraPosition.x-root.x,0.,cameraPosition.z-root.z));
  #ifdef SHADOW_CARD
  toEye=normalize(vec3(uSun.x,0.,uSun.z));
  #endif
  vec3 right=vec3(toEye.z,0.,-toEye.x);
  crown=vec3(position.x*2.*sign(leaf.w),position.y,dot(right,uSun));
  P=root.xyz+right*position.x*leaf.w+vec3(0.,root.w*position.y,0.);
  #ifndef SHADOW_CARD
  vec2 toCar=uCar.xy-root.xz;
  float closeToEye=length(root.xz-cameraPosition.xz);
  if(closeToEye<min(root.w*.19,1.8)&&dot(toCar,toCar)>2.2)P.y-=root.w*1.3;
  #endif
  float breeze=sin(dot(root.xz,vec2(.187,.063))+uTime*1.12)+.4*sin(root.z*.264+uTime*2.22);
  P.xz+=vec2(.009,-.0032)*min(root.w,6.)*breeze*position.y*position.y;
  C=leaf.rgb*(.67+.36*position.y);// For receiving light, bring the far side of the billboard into
  // the sun-facing plane. Otherwise the card shadows half of itself.
  vec2 behind=uSun.xz*min(0.,dot(P.xz-root.xz,uSun.xz)/dot(uSun.xz,uSun.xz));
  N=P-vec3(behind.x,0.,behind.y);
  UV=mix(rect.xy,rect.zw,uv);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`;
  const leafMat = shader(
    `
 vec4 a=UV.x>1.5?texture2D(garden,UV-vec2(2.,0.)):texture2D(trees,UV);if(a.a<.30)discard;
 float lit=shadow(N+uSun*.73);
 // Rounded canopy light on each card, with a little transmission on
 // the thinner tips and cool shadow beneath the crown.
 float profile=crown.x*crown.z+1.18*(crown.y-.53);
 float flank=smoothstep(-.52,.8,profile);
 float day=directLight();
 col=a.rgb*C*mix(vec3(.56,.682,.828),vec3(1.19,1.04,.91),lit);
 col*=1.+day*(.45*(flank-.54)*lit-.21*(1.-smoothstep(.04,.49,crown.y)));
 float back=pow(sat(dot(D,uSun)),5.)*lit;
 col+=vec3(.33,.16,.065)*back*(.1+1.-a.a)*directLight();
 if(uClimate.z>.01||uClimate.y>.13){
   col*=mix(vec3(1.),vec3(.52,.597,.656),uClimate.y);
   col*=mix(vec3(1.),vec3(.17,.245,.314),uClimate.z);
   col+=a.rgb*vec3(.76,.459,.213)*lampField(P);
   col+=a.rgb*vec3(.74,.69,.617)*beamAt(P);
 }
 col=haze(col,D,dist);`,
    { side: T.DoubleSide },
    vs
  );
  leafMat.fragmentShader='varying vec3 crown;\n'+leafMat.fragmentShader;
  const cut = shader(
    'float a=UV.x>1.5?texture2D(garden,UV-vec2(2.,0.)).a:texture2D(trees,UV).a;if(a<.36)discard;col=vec3(1.);',
    { side: T.DoubleSide, defines: { SHADOW_CARD: 1 } },
    vs
  );
  let groups = new Map(),
    rocks = new Map();
  function plant(p, type, h, w, shade = 1, range = 'foliage') {
    if (p.y < 0.5||inField(p.x,p.z,3.5)) return;
    let k = key(p.x, p.z, 90) * 4 + (range === 'detail' ? 1 : range === 'range' ? 2 : 0);
    if (!groups.has(k)) groups.set(k, { roots: [], rects: [], leaves: [], range, box: new T.Box3() });
    let b = groups.get(k);
    let [x, y, X, Y] = atlas[type];
    let depth=type>=6?min(.44,.055*h):min(1.2,(type===5?.213:.118)*h);
    b.roots.push(p.x,p.y-depth,p.z,h);
    if(type>=6){x+=3072;X+=3072;}
    b.rects.push(x / 1536, 1 - Y / 1024, X / 1536, 1 - y / 1024);
    let c = shade * rand(0.84, 1.09) * (type === 5 ? 0.78 : 1);
    b.leaves.push(
      c * rand(0.87, 1.06),
      c * rand(0.93, 1.12),
      c * rand(0.91, 1.17),
      w * (rng() > 0.5 ? 1 : -1)
    );
    b.box.expandByPoint(V(p.x - w * 0.5, p.y - 1, p.z - w * 0.5));
    b.box.expandByPoint(V(p.x + w * 0.5, p.y + h, p.z + w * 0.5));
    if ((type<4&&h>3.5)||(type>=6&&type<=9)) {
      if (h > 5.4) crowns.push({ x: p.x, z: p.z, r: w * 0.34, height: p.y + h * 0.775 });
      solid(p.x,p.z,type===7||type===1?.235:type===8?.435:.336,'wood',p.y-1.9,p.y+h*.85);
      occlude(p.x, p.z, max(2.2, w * 0.53), 0.24);
      occlude(p.x, p.z, 1.73, 0.39);
    } else if (h > 0.54) occlude(p.x, p.z, w * 0.77 + 0.38, 0.29);
  }
  function shrub(x, z, type, h, range = 'foliage', light = 1) {
    let q = nearest(x, z),
      y = groundY(x, z, q);
    if(cultivated(q)&&h>1.42)return;
    if (q.id === 0 && inSpan(q.s, tunnel, 16) && q.d < 25) return;
    if(q.id===2&&q.t>0&&q.d<24&&q.s>131&&q.s<414)return;
    if(q.d<19&&junction(q.id,q.s,18)&&h>1.45)return;
    if (
      q.d < 6.67 ||
      (q.d < 12 && inTown(q.id, q.s)) ||
      y < 1 ||
      (q.id === 0 && (inSpan(q.s, bridge, 8) || inSpan(q.s, tunnel, 5)) && q.d < 9)
    )
      return;
    if (
      type < 4 &&
      h > 4 &&
      abs(earth(x - 1, z) - earth(x + 1, z)) + abs(earth(x, z - 1) - earth(x, z + 1)) > 4.4
    )
      return;
    let w = h * rand(0.85, 1.19) * [1.157, 0.26, 1.05, 1.12, 1.34, 1.78][type];
    if (q.d < 9 && q.id === 0 && q.t < 0 && wallAt(0, q.s, -1) === 2 && h < 3) {
      let push = max(0, 6.69 + w * 0.5 - q.d);
      x -= cos(q.h) * push;
      z -= sin(q.h) * push;
      y = groundY(x, z);
    }
    plant({ x, y, z }, type, h, w, light, range);
  }
  function rock(x, y, z, w, h) {
    if(inField(x,z,w*2+3))return;
    let k = key(x, z, 125);
    if (!rocks.has(k)) rocks.set(k, new Batch());
    let b = rocks.get(k);
    let co = gain([1.28, 1.26, 1.19], rand(0.76, 1.19)),
      r = rand(-1, 1);
    // Reuse the placement stream from the earlier seven-spoke rocks.
    // Extra weathering uses a local seed so changing one crag never moves a tree.
    let profile = [];
    for (let i = 0; i < 7; i++)
      profile.push([
        rand(0.8, 1.34),
        rand(0.76, 1.1),
        rand(-0.3, 0.54),
        rand(0.25, 0.68),
        rand(0.6, 1.15),
      ]);
    let local = randomSource((x * 1586357 + z * 323657 + w * 7219) | 0);
    function outcrop(cx, cy, cz, rad, H, count, steps, tint, off) {
      let start = b.p.length / 3,
        roll = local() * 0.42 - 0.2;
      let layer = local() * 1.45 + 0.1;
      const jag = (i) => profile[i % 7];
      for (let j = 0; j < steps; j++) {
        let v = j / (steps - 1);
        for (let i = 0; i < count; i++) {
          let f = (7 * i) / count,
            k = floor(f),
            u = f - k,
            left = jag(k),
            right = jag(k + 1);
          let vAt = (index) => mix(left[index], right[index], u);
          let a = r + off + (tau * i) / count + (local() - 0.5) * 0.12;
          let shelf = noise(cos(a) * 2.5 + cx * 0.29, v * 2.75 + cz * 0.34 + sin(a));
          let dist = v < 0.5 ? mix(vAt(0), vAt(1), v * 2) : mix(vAt(1), vAt(3), pow(2 * v - 1, 1.96));
          let dr = (shelf - 0.5) * 0.35 + (local() - 0.5) * 0.105;
          let R = rad * (dist + dr) * (1 - 0.12 * smooth((v - 0.7) / 0.3));
          let rise =
            v < 0.47
              ? mix(-1.41, vAt(2) * 0.54, v / 0.47)
              : mix(vAt(2) * 0.54, 0.28 + vAt(4) * 0.69, (v - 0.47) / 0.53);
          let y = cy + H * (rise + cos(a + layer) * v * 0.14 + 0.11 * (local() - 0.5));
          let q = V(cx + cos(a) * R + rad * roll * v, y, cz + sin(a) * R * 0.827 - rad * roll * v);
          let ao = mix(0.54, 0.94, smooth((v - 0.24) * 1.84)) + (shelf - 0.5) * 0.26;
          b.vert(q, gain(tint, ao), q.x, q.z);
          if (j > 0) {
            let p = start + j * count + i,
              h = start + j * count + ((i + 1) % count);
            b.join(h - count, p - count, p, h);
          }
        }
      }
      let top = start + (steps - 1) * count,
        center = top + count;
      b.vert(V(cx + rad * roll, cy + 1.075 * H, cz - rad * roll), tint);
      for (let i = 0; i < count; i++) b.i.push(top + ((i + 1) % count), top + i, center);
    }
    outcrop(x, y, z, w, h, w > 4 ? 14 : 10, w > 4 ? 5 : 4, co, 0);
    for (let i = 0; i < (w > 4 ? 3 : 1); i++) {
      let a = local() * tau;
      let X = x + cos(a) * w * 0.84,
        Z = z + sin(a) * w * 0.81;
      let d = w * (0.23 + 0.34 * local()),
        Y = groundY(X, Z);
      if (Y < -3 || abs(Y - y) > h * 1.45 || nearest(X, Z).d < d + 6.84) continue;
      outcrop(X, Y - 0.12 * d, Z, d, 0.55 * h * (0.43 + local()), 7, 3, gain(co, 0.9), a);
      occlude(X, Z, d * 1.83, 0.41);
      if (d > 0.65) solid(X,Z,d*.82,'stone',Y-d,Y+h*.51);
    }
    solid(x,z,w*.87,'stone',y-h*1.5,y+1.04*h);
    occlude(x, z, w * 1.59, 0.51);
  }
  // Long groups of cypress and stone pines framing the sunlit coast.
  for (let [s, t, type, h] of [
    [6, -8, 0, 16],
    [22, -9, 1, 12],
    [28, -9, 1, 10],
    [34, -9, 1, 14],
    [54, -9, 0, 15],
    [61, -12, 2, 9],
    [98, -10, 0, 13],
    [121, -8, 1, 15],
    [129, -8, 1, 12],
    [138, -8, 1, 16],
    [-8, 8.6, 0, 13],
    [69, 8.7, 0, 12],
    [116, 10, 1, 9],
    [141, 9, 0, 14],
  ]) {
    let p = main.point(s, t);
    shrub(p.x, p.z, type, h);
  }
  for (let road of roads) {
    for (let side of [-1, 1])
      for (let s = 0; s < road.length; s += rand(0.72, 1.65)) {
        if (!road.id && (inSpan(s, bridge, 7) || inSpan(s, tunnel, 6))) continue;
        let village = !road.id && ((s > 216 && s < 463) || (s > 3992 && s < 4188));
        let p = road.point(s, side * rand(6.78, 8.21));
        if (village) continue;
        if (rng() < 0.8) shrub(p.x, p.z, 5, rand(0.29, 0.79), 'detail');
        if (noise(s * 0.078, side + 6) > 0.59) {
          let p = road.point(s, side * rand(7.03, 9.2));
          shrub(p.x, p.z, rng() < 0.23 ? 4 : 2, rand(1.15, 2.48), 'detail', 0.88);
        }
      }
    for (let s = 0; s < road.length; s += rand(5, 13)) {
      for (let side of [-1, 1]) {
        if (
          !road.id &&
          (inSpan(s, bridge, 15) ||
            inSpan(s, tunnel, 5) ||
            s < 150 ||
            (s > 210 && s < 461) ||
            (s > 3980 && s < 4182))
        )
          continue;
        let view = !road.id && s < 1570 && side === 1;
        if (view && rng() < 0.85) continue;
        let p = road.point(s, side * rand(8.1, 16));
        if (rng() < 0.39) {
          let width = rand(1.2, 4.2);
          if (!junction(road.id,s,22)&&road.id!==2&&!cultivated(nearest(p.x,p.z))&&nearest(p.x,p.z).d>width+6.4) rock(p.x, earth(p.x, p.z), p.z, width, rand(1, 4.7));
        } else shrub(p.x, p.z, pick([0, 1, 2, 3, 0]), rand(5.5, 15));
      }
    }
  }
  for (let i = 0; i < 16200; i++) {
    let x = rand(-808, 149),
      z = rand(-925, 1008),
      q = nearest(x, z);
    if (q.d < 12 || x > coast(z) - 6 || noise(x * 0.013, z * 0.013) < 0.31) continue;
    if (q.d < 23 && q.id === 0 && q.s < 1410 && q.t > 0) continue;
    if (
      blocks.has(key(x, z, 106)) &&
      lots.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 1) ** 2)
    )
      continue;
    let type = pick([0, 0, 1, 2, 2, 2, 3, 3]);
    shrub(x, z, type, rand(6, 17), i % 3 ? 'foliage' : 'range', x < -196 ? 0.81 : 0.96);
  }
  for (let i = 0; i < 230; i++) {
    let z = rand(-610, 955),
      x = coast(z) + rand(-8, 15),
      w = rand(2.9, 10.7);
    if (!(z>270&&z<646)&&nearest(x, z).d > w + 6.9) rock(x, max(-4, earth(x, z) - 2), z, w, rand(3, 10));
  }
  gardens(plant);
  for (let p of bedPlants) plant(p, 4, 0.66, 0.81, 0.9, 'detail');
  for (let [k, b] of rocks) b.mesh('crag', scene, 'range', true);
  for (let b of groups.values()) {
    let g = new T.InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)
    );
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 2, 3, 0]);
    for (let [name, data] of [
      ['root', b.roots],
      ['rect', b.rects],
      ['leaf', b.leaves],
    ])
      g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 4));
    g.instanceCount = b.roots.length / 4;
    let s = (g.boundingSphere = b.box.getBoundingSphere(new T.Sphere())),
      mesh = new T.Mesh(g, leafMat);
    scene.add(mesh);
    chunks.push({ mesh, x: s.center.x, z: s.center.z, r: s.radius, kind: b.range });
    mesh.layers.enable(1);
    mesh.userData.base = leafMat;
    mesh.userData.shadow = cut;
    casters.push(mesh);
  }
}
