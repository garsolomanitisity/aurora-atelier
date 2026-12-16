'use strict';
function civilWorks() {
  let rock = new Batch(),
    details = new Batch(),
    wall = new Batch(),
    lamp = new Batch();
  let dark = rgb(0x3e3d3d),
    pale = rgb(0xd4cab8);
  let first = ceilNode(tunnel[0]),
    last = ceilNode(tunnel[1]);
  function ceilNode(s) {
    return round(s / main.step);
  }
  let previous;
  for (let i = first; i <= last; i++) {
    let p = main.pts[i],
      f = smooth(min(i - first, last - i) / 6);
    let section = [],
      pts = [
        [-34, -25],
        [-28, 8],
        [-20, 21],
        [-13, 27],
        [-3, 30],
        [7, 24],
        [10, 14],
        [14, 8],
        [16, -4],
        [24, -58],
      ];
    for (let j = 0; j < pts.length; j++) {
      let [w, h] = pts[j],
        k = noise(i * 0.144, j * 0.48);
      let x = w * (0.88 + 0.35 * k),
        height = mix(h * 0.29, h, f) * (0.6 + k * 0.9);
      if (j === 0 || j === 9) height = -65;
      if (j >= 3 && j <= 5) height = max(7.74, height);
      if ((i === first || i === last) && j > 0 && j < 9) height = min(height, 8.23);
      if (j === 6) x = max(x, 8.36);
      if (j === 3) x = -11.5;
      if (j === 5) x = 10.5;
      section.push(offset(p, x, height));
    }
    if (previous)
      for (let k = 1; k < section.length; k++)
        rock.face(
          previous[k - 1],
          previous[k],
          section[k],
          section[k - 1],
          [1.21, 1.25, 1.26],
          section[k].distanceTo(section[k - 1]) / 8,
          0.49
        );
    previous = section;
    if (i === first || i === last) {
      let dir = i === first ? 1 : -1;
      for (let j = 1; j < section.length; j++) {
        let a = section[j - 1],
          b = section[j];
        let down = (v) => {
          let t = v.clone(),
            u = (v.x - p.x) * cos(p.h) + (v.z - p.z) * sin(p.h);
          t.y = p.y + (abs(u) < 12 ? 6.8 : -38);
          return t;
        };
        rock.face(a, b, down(b), down(a), [1.16, 1.08, 1.06], 1, 4);
      }
      for (let j = 0; j < 14; j++) {
        let point = (a, r, z) =>
          offset(p, r * cos((a * PI) / 14), 1.15 + 0.73 * r * sin((a * PI) / 14), dir * z);
        let a = point(j, 6.44, 0.68),
          b = point(j + 1, 6.44, 0.68),
          c = point(j + 1, 7.17, 0.68),
          d = point(j, 7.17, 0.68);
        details.face(a, b, c, d, gain(pale, j % 2 ? 0.81 : 0.93));
        details.face(a, b, point(j + 1, 6.44, -0.11), point(j, 6.44, -0.11), dark);
        let u = point(j, 6.75, 0.31),
          v = point(j + 1, 6.75, 0.31),
          U = u.clone(),
          B = v.clone();
        B.y = U.y = p.y + 8.49;
        wall.face(u, v, B, U, [1.9, 1.86, 1.83], 0.35, 0.84);
      }
      for (let side of [-1, 1]) {
        wall.box(p, 3.6, 10.2, 0.72, [2.05, 1.99, 1.94], side * 8.34, 3.18, dir * 0.08);
        wall.box(p, 3.57, 10.4, 0.73, [1.67, 1.63, 1.59], side * 11.82, 3.2, dir * 0.08);

        details.box(p, 0.65, 6.65, 1.2, pale, side * 6.83, 2.64, dir * 0.13);
        for (let j = 0; j < 11; j++) {
          let a = offset(p, side * (6.54 + j * 1.33), 7.8 - j * 0.86),
            b = offset(p, side * (7.87 + j * 1.33), 6.94 - j * 0.86);
          rock.face(
            a,
            b,
            b.clone().add(V(0, -12)),
            a.clone().add(V(0, -12)),
            [1.41, 1.38, 1.43],
            0.31,
            1.3
          );
        }
        for (let j = 0; j < 6; j++)
          details.box(
            p,
            0.66,
            0.245,
            1.21,
            j % 2 ? dark : rgb(0xffbd42),
            side * 6.83,
            0.174 + j * 0.244,
            dir * 0.14
          );
      }

      details.box(p, 26.41, 0.36, 1.46, pale, 0, 8.43, dir * 0.12);
      details.box(p, 12.85, 0.25, 1.27, dark, 0, 7.42, dir * 0.25);
      for (let x of [-2.9, 2.9]) lamp.box(p, 0.57, 0.18, 0.29, [0.13, 1.38, 0.55], x, 6.67, 0.64 * dir);
    }
    if (i < last && i % 4 === 1) {
      for (let j = 0; j < 14; j++) {
        const v = (a, r) => offset(p, r * cos((a * PI) / 14), 1.154 + 0.73 * r * sin((a * PI) / 14));
        let a = v(j, 6.32),
          b = v(j + 1, 6.32);
        details.beam(a, b, 0.079, dark, 5);
      }
    }
  }
  rock.mesh('stone', scene, 'range', true);
  details.mesh('flat', scene, 'range', true);
  wall.mesh('wall', scene, 'range', true);
  lamp.mesh('lit', scene, 'range');
}
function boats() {
  let white = rgb(0xfff5df),
    black = rgb(0x182734),
    hull = new Batch(),
    light = new Batch();
  let r = randomSource(912);
  for (let [x, z, k] of [
    [208, 548, 1.5],
    [216, 488, 1.14],
    [218, 318, 1.35],
    [247, 253, 1.1],
    [166, 40, 0.87],
    [238, 11, 1.15],
    [313, 35, 1.29],
    [278, -157, 1.6],
    [289, -206, 1.05],
    [354, -183, 0.9],
    [496, -326, 0.93],
    [134, -578, 1.57],
    [12, -704, 1.03],
    [119, 935, 1.42],
    [88, 1037, 1.27],
  ]) {
    let p = { x, z, y: 0.12, h: r() * PI };
    let v = (x, y, z) => offset(p, x * k, y * k, z * k);
    for (let sign of [-1, 1]) {
      hull.face(
        v(0, 1.65, -6),
        v(sign * 1.7, 1.26, 1),
        v(sign * 1.22, -0.25, 2),
        v(0, -0.12, -4),
        white
      );
      hull.face(
        v(sign * 1.7, 1.26, 1),
        v(sign * 1.38, 1.17, 4.6),
        v(sign, 0, 4.3),
        v(sign * 1.22, -0.25, 2),
        black
      );
      hull.face(v(0, 1.4, 5), v(sign * 1.5, 1.17, 4.6), v(sign * 1.7, 1.26, 1), v(0, 1.65, -6), white);
      let y = 2.3 + r() * 1.1;
      let a = v(0.13, y, 0.17 * sign),
        b = v(0.64, y + 0.035, sign * 4.87),
        c = v(0.17, 12.96 - sign * 1.39, 0.1 * sign),
        d = v(1.04, 6.53, 2.05 * sign);
      let tint = sign === -1 ? white : r() > 0.69 ? rgb(0xf89749) : rgb(0xeae3cb);
      light.face(a, b, d, c, tint);
      light.face(c, d, b, b, tint);
    }
    hull.beam(v(0, 0, 0), v(0, 14.7, 0), 0.087, white, 5);
    hull.box(p, 1.75 * k, 0.75 * k, 2.61 * k, white, 0, 1.56 * k, k);
  }
  // Faro di Levante, on the nearest offshore stack.
  let x = 319,
    z = -406;
  let y = (1 + noise(0, 0) * 0.38 + noise(0, 0) * 0.13 - 0.27) * 39;
  for (let i = 0; i < 6; i++) {
    let a = V(x, y - 5 + i * 5, z),
      b = V(x, y + i * 5, z);
    hull.beam(a, b, 4.6 - i * 0.37, i % 2 ? rgb(0xd95333) : white, 18, 4.23 - i * 0.37);
  }
  hull.beam(V(x, y + 25, z), V(x, y + 26, z), 3.56, black, 18);
  light.beam(V(x, y + 26, z), V(x, y + 29, z), 1.98, [1.6, 1.42, 0.77], 12);
  hull.beam(V(x, y + 29, z), V(x, y + 32, z), 3, black, 16, 0.08);
  hull.mesh('flat').layers.enable(3);
  light.mesh('sail').layers.enable(3);
}
function roadside() {
  let fittings = new Map();
  function cell(p) {
    let k = key(p.x, p.z, 156);
    if (!fittings.has(k)) fittings.set(k, { metal: new Batch(), glow: new Batch(), sign: new Batch() });
    return fittings.get(k);
  }
  const iron = rgb(0x253032),
    zinc = rgb(0x828986),
    stucco = rgb(0xcbb99e);
  let canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  let g = canvas.getContext('2d'),
    names = [
      'PORTO ROSA',
      'VIA AZZURRA',
      '←   PASSO LUCE',
      'CAPO VENTO',
      'MONTE STELLA',
      'PASSO LUCE   →',
      'SAN PIETRO',
      'COSTA DI SOLE',
    ];
  g.textAlign = 'center';
  names.forEach((name, i) => {
    let x = (i % 2) * 512,
      y = floor(i / 2) * 256;
    g.fillStyle = '#71716b';
    g.fillRect(x, y, 512, 256);
    g.fillStyle = '#f6f3e5';
    g.fillRect(x + 3, y + 3, 506, 250);
    g.fillStyle = '#114e82';
    g.fillRect(x + 10, y + 10, 492, 236);
    g.fillStyle = '#faf6eb';
    g.font = 'bold 52px Arial';
    g.fillText(name, x + 256, y + 143, 454);
    g.font = 'bold 26px Arial';
    g.fillStyle = '#91cde5';
    g.fillText('S P    0 7', x + 256, y + 69);
    g.fillStyle = '#ffe799';
    g.fillRect(x + 142, y + 190, 230, 5);
  });
  let board = new T.CanvasTexture(canvas);
  board.anisotropy = 4;
  mats.sign = shader('col=haze(texture2D(board,UV).rgb*mix(.74,1.,shadow(P)),D,dist);', {}, vertex, {
    board: U(board),
  });
  [184, 519, crossA - 43, 1198, 1648, crossB - 51, 3941, 4322].forEach((s, i) => {
    if(junction(0,s,13))return;
    let p = main.point(s, 6.98),
      v = (x, y, z) => offset(p, x, y, z),
      b = cell(p);
    b.metal.box(p, 3.04, 1.52, 0.116, zinc, 0, 2.872, 0);
    for (let side of [-1, 1]) b.metal.box(p, 0.09, 5.05, 0.093, zinc, side * 0.81, 1.06, 0);
    b.sign.face(
      v(-1.5, 2.12, 0.072),
      v(1.5, 2.12, 0.072),
      v(1.5, 3.62, 0.072),
      v(-1.5, 3.62, 0.072),
      [1, 1, 1],
      0.499,
      0.249,
      0.5 * (i % 2),
      0.75 - 0.25 * floor(i / 2)
    );
    solid(p.x, p.z, 0.31);
  });
  for (let road of roads)
    for (let s = 14; s < road.length; s += 9) {
      if (dirtRoad(road.id)||(!road.id&&inSpan(s,tunnel,30)))continue;
      if(road.id===field.id&&s>45&&s<road.length-42)continue;
      let turn = angle(road.point(s + 14).h - road.point(s - 8).h);
      if (inTown(road.id, s) || junction(road.id, s, 15)) continue;
      let side = turn < 0 ? 1 : -1,
        p = road.point(s, side * 6.46),
        b = cell(p),
        v = (x, y, z) => offset(p, x, y, z);
      if (abs(turn) > 0.334) {
        b.metal.box(p, 0.09, 2.6, 0.09, zinc, 0, 0.64, 0);
        b.metal.box(p, 0.96, 1.05, 0.09, iron, 0, 1.54, 0);
        for (let k of [-1, 1]) {
          let d = side;
          b.glow.face(
            v(-0.32 * d, 1.54, 0.051 * k),
            v(0.045 * d, 1.54, 0.051 * k),
            v(0.39 * d, 1.97, 0.051 * k),
            v(0.038 * d, 1.97, 0.051 * k),
            [1, 0.975, 0.89]
          );
          b.glow.face(
            v(-0.32 * d, 1.54, 0.051 * k),
            v(0.045 * d, 1.54, 0.051 * k),
            v(0.39 * d, 1.11, 0.051 * k),
            v(0.038 * d, 1.11, 0.051 * k),
            [1, 0.975, 0.89]
          );
        }
      } else if (!wallAt(road.id, s, side) && s % 3 === 2) {
        b.metal.box(p, 0.15, 1.48, 0.114, stucco, 0, 0.23, 0);
        b.metal.box(p, 0.153, 0.25, 0.118, iron, 0, 0.78, 0);
        b.glow.box(p, 0.072, 0.16, 0.126, side > 0 ? [1, 0.24, 0.08] : [1, 1, 0.97], 0, 0.78, 0);
      }
    }
  for (let [a, end, r] of [
    [213, 467, main],
    [3984, 4192, main],
    [268, 359, spur],
  ]) {
    for (let s = a; s < end; s += 13) {
      if(junction(r.id,s,16))continue;
      let side = ((s - a) / 13) % 2 ? 1 : -1,
        p = r.point(s, side * 6.41),
        b = cell(p);
      let v = (x, y, z) => offset(p, x, y, z);
      b.metal.beam(v(0, 0.16, 0), v(0, 4.63, 0), 0.083, iron, 7, 0.05);
      b.metal.beam(v(0, 0.16, 0), v(0, 0.82, 0), 0.19, iron, 8, 0.12);
      b.metal.beam(v(0, 4.35, 0), v(0, 4.55, 0), 0.26, iron, 7, 0.14);
      b.glow.beam(v(0, 4.55, 0), v(0, 5.03, 0), 0.16, [1.7, 1.19, 0.61], 6, 0.23);
      b.metal.beam(v(0, 5.03, 0), v(0, 5.37, 0), 0.35, iron, 6, 0.04);
      b.metal.box(p, 0.74, 0.63, 1.5, rgb(0xac633d), -0.61 * side, 0.42, -1.6);
      b.metal.box(p, 0.83, 0.116, 1.56, rgb(0xd88658), -0.61 * side, 0.737, -1.6);
      solid(p.x,p.z,.14,'steel',p.y-.17,p.y+5.32);
      let planter=v(-.61*side,0,-1.6);
      occlude(p.x,p.z,1.79,.68);occlude(planter.x,planter.z,1.72,.79);
      segmentObstacle(v(-.61*side,.4,-2.06),v(-.61*side,.4,-1.14),.39,'stone',p.y,p.y+.79);
      for (let i = 0; i < 3; i++) {
        let u = v(-0.62 * side, 0.76, -1.6 + (i - 1) * 0.44);
        bedPlants.push(u);
        occlude(u.x, u.z, 1.25, 0.28);
        if (i === 1) solid(u.x, u.z, 0.51);
      }
    }
  }
  for (let b of fittings.values()) {
    b.metal.mesh('flat', scene, 'foliage', true);
    b.glow.mesh('lit', scene, 'foliage');
    b.sign.mesh('sign', scene, 'foliage');
  }
}
const bedPlants = [];
