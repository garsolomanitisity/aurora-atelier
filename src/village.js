'use strict';
// Paint one repeating stucco bay with deep shutters and a wrought-iron grille.
function buildFacade() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  let g = cv.getContext('2d'),
    r = randomSource(928);
  let fill = (c, x, y, w, h) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      g.save();
      g.translate(512 * i, 512 * j);
      fill('#fff8e9', 0, 0, 512, 512);
      for (let k = 0; k < 9500; k++)
        fill('rgba(75,53,35,' + r() * 0.067 + ')', r() * 512, r() * 512, r() * 6, 1 + r() * 7);
      for (let k = 0; k < 80; k++)
        fill('rgba(58,31,20,' + r() * 0.035 + ')', r() * 512, 0, r() * 34, r() * 270);
      let grad = g.createLinearGradient(0, 0, 0, 89);
      grad.addColorStop(0, '#4b35255a');
      grad.addColorStop(1, '#9c704000');
      fill(grad, 0, 0, 512, 89);
      fill('#58422f55', 119, 70, 228, 363);
      fill('#b5a791', 142, 52, 226, 358);
      fill('#f9f2dc', 147, 60, 219, 349);
      fill('#302c2b', 160, 70, 192, 330);
      let glass = g.createLinearGradient(0, 73, 0, 390);
      glass.addColorStop(0, '#14202c');
      glass.addColorStop(0.48, j ? '#595845' : '#667074');
      glass.addColorStop(0.51, '#342d29');
      glass.addColorStop(1, '#121718');
      fill(glass, 174, 91, 165, 291);
      for (let x of [174, 252, 331]) fill('#d0c6b4', x, 88, 8, 296);
      for (let y of [90, 182, 281, 379]) fill('#a79b8a', 171, y, 169, 6);
      for (let x of i ? [62, 356] : [161, 257]) {
        fill('#45322455', x - 11, 91, 100, 332);
        fill(j ? '#244038' : '#343e40', x, 72, 94, 322);
        fill('#131f23', x + 7, 82, 80, 296);
        for (let y = 85; y < 375; y += 10) {
          fill(j ? '#3f6255' : '#4f575c', x + 8, y, 78, 8);
          fill('#829587', x + 8, y, 77, 2);
        }
        for (let y of [97, 334]) fill('#172520', x + 3, y, 22, 7);
      }
      fill('#51402955', 113, 412, 267, 29);
      fill('#928071', 119, 407, 266, 17);
      fill('#fff5df', 122, 399, 265, 12);
      if (i) {
        for (let x = 125; x <= 390; x += 16) fill('#23282b', x, 307, 4, 98);
        for (let y of [305, 321, 390]) fill('#262425', 121, y, 275, 5);
      }
      g.restore();
    }
  let t = stageTex(new T.CanvasTexture(cv));
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 2;
  common.facade = U(t);
  mats.facade.uniforms.facade = common.facade;
}
const blocks = new Map(),
  lots = [];
function district(p) {
  let k = key(p.x, p.z, 106);
  if (!blocks.has(k))
    blocks.set(k, {
      facade: new Batch(),
      shops: new Batch(),
      tile: new Batch(),
      flat: new Batch(),
      detail: new Batch(),
      wall: new Batch(),
      lit: new Batch(),
    });
  return blocks.get(k);
}
function house(p, cols, floors, depth, tower = false, street = false) {
  let b = district(p),
    width = cols * 3.24,
    h = 3.21 * floors,
    l = depth / 2,
    w = width / 2,
    co = rgb(
      pick([0xe3bb89, 0xe98d64, 0xebaa77, 0xf9c773, 0xf7deac, 0xffd6a6, 0xd78761, 0xf5e6d2, 0xf8e3c1])
    );
  let cornice = rgb(0xf1dab4),
    iron = rgb(0x37332e),
    roof = rgb(pick([0xe37743, 0xc76036, 0xf5925b, 0xe4754c]), 2.02);
  let v = (x, y, z) => offset(p, x, y, z);
  let base = -0.39;
  let shop = floor(abs(p.x * 1.39 + p.z * 2.633)) % 9;
  let door = street && cols % 2 === 0 ? 1.62 : 0;
  lots.push({ x: p.x, z: p.z, r: max(w, l) + 1, top: p.y + h + 0.9 });
  for (let sign of [-1, 1]) {
    let a = sign * w,
      c = sign * l;
    for (let j = 0; j < floors; j++) {
      let y = j * 3.21 + base,
        Y = y + 3.21;
      if (street && j === 0 && sign === 1) streetLevel(b, v, w, l, cols, y, shop);
      else
        b.facade.face(
          v(-a, y, c),
          v(a, y, c),
          v(a, Y, c),
          v(-a, Y, c),
          co,
          cols * 0.5,
          0.5,
          0,
          (j % 2) * 0.5
        );
      b.facade.face(
        v(a, y, c),
        v(a, y, -c),
        v(a, Y, -c),
        v(a, Y, c),
        gain(co, 0.93),
        round(depth / 3) * 0.5,
        0.5,
        0,
        (j % 2) * 0.5
      );
    }
    b.wall.face(
      v(-a, -19, c),
      v(a, -19, c),
      v(a, base, c),
      v(-a, base, c),
      [1.6, 1.52, 1.38],
      w * 0.43,
      4
    );
    b.wall.face(
      v(a, -19, c),
      v(a, -19, -c),
      v(a, base, -c),
      v(a, base, c),
      [1.6, 1.52, 1.38],
      l * 0.43,
      4
    );
    segmentObstacle(v(-a,0,c),v(a,0,c),.06,'stone',p.y-19,p.y+h);
    segmentObstacle(v(a,0,c),v(a,0,-c),.06,'stone',p.y-19,p.y+h);
    for (let k = 0; k <= cols; k++) {
      let u = v(mix(-a, a, k / cols), 0, c);

      occlude(u.x, u.z, 4.2, 0.49);
    }
    for (let k = 0; k <= 4; k++) {
      let u = v(a, 0, mix(-c, c, k / 4));

      occlude(u.x, u.z, 3.7, 0.35);
    }
  }
  let Y = h + base;
  b.flat.box(p, width + 0.4, 0.29, depth + 0.4, cornice, 0, Y, 0);
  b.flat.box(p, width + 0.51, 0.17, depth + 0.51, iron, 0, Y + 0.17, 0);
  for (let side of [-1, 1]) {
    let W = w + 0.38,
      Z = l + 0.38,
      y = Y + 0.27,
      t = Y + (tower ? 3.6 : 1.53),
      ridge = tower ? 0 : W * 0.67;
    b.tile.face(
      v(-W * side, y, Z * side),
      v(W * side, y, Z * side),
      v(ridge * side, t, 0),
      v(-ridge * side, t, 0),
      roof,
      W * 0.45,
      Z * 0.25
    );
    b.tile.face(
      v(W * side, y, Z * side),
      v(W * side, y, -Z * side),
      v(ridge * side, t, 0),
      v(ridge * side, t, 0),
      roof,
      Z * 0.5,
      0.65
    );
  }
  if (tower) {
    b.flat.box(p, 0.1, 2.2, 0.1, iron, 0, Y + 4.2, 0);
    b.flat.box(p, 1.05, 0.12, 0.12, iron, 0, Y + 4.7, 0);
    for (let k = 0; k < 3; k++)
      b.flat.box(p, width + 0.38, 0.3, depth + 0.38, cornice, 0, Y - 3.13 * (k + 1), 0);
    return;
  }
  let chimney = rand(-w * 0.76, w * 0.76);
  b.flat.box(p, 0.75, 2.6, 0.74, co, chimney, Y + 0.97, -0.58);
  b.flat.box(p, 1, 0.23, 1, iron, chimney, Y + 2.29, -0.58);
  if (!street) {
    b.detail.box(p, 1.62, 2.91, 0.14, rgb(0x4b3c2d), 0, 1.115, l + 0.068);
    b.detail.box(p, 1.84, 0.19, 0.32, cornice, 0, 2.62, l + 0.13);
  } else {
    b.detail.box(p, width + 0.12, 0.106, depth + 0.26, cornice, 0, 2.836, 0);
    for (let x = -w + 0.07; x < w + 0.2; x += 3.24)
      b.detail.box(p, 0.14, 3, 0.14, gain(cornice, 0.86), x, -0.04 + 1.42, l + 0.044);
  }
  if (floors > 1 && rng() < 0.72) {
    let x = rand(-0.4, 0.4) * w;
    if (street) {
      for (let side of [-1, 1]) {
        b.detail.box(p, 1.27, 0.25, 0.34, rgb(0x95402d), x + side * 1.22, 4.036, l + 1.086);
        for (let j = -1; j <= 1; j++) bedPlants.push(v(x + side * 1.22 + j * 0.393, 4.09, l + 1.126));
      }
    }
    b.detail.box(p, 4, 0.24, 1.26, cornice, x, 3.11, l + 0.46);
    for (let i = 0; i < 14; i++)
      b.detail.box(p, 0.041, 1, 0.041, iron, x - 1.9 + i * 0.291, 3.69, l + 1.04);
    b.detail.box(p, 4, 0.055, 0.055, iron, x, 4.18, l + 1.04);
    for (let i of [-1, 1]) b.detail.box(p, 0.042, 0.055, 1.05, iron, x + i * 1.94, 4.18, l + 0.53);
  }
  let canvas = rng() < 0.48,
    awning = canvas
      ? rgb(pick([0xba4935, 0x367168, 0xedb64b]))
      : rgb([0x225a49, 0x92291b, 0xea9341, 0x345d75][shop % 4]);
  if (street ? shop < 6 : canvas) {
    for (let k = -7; k < 7; k++) {
      let a = door + k * 0.311;
      b.detail.face(
        v(a, 2.72, l + 1.45),
        v(a + 0.312, 2.72, l + 1.45),
        v(a + 0.312, 3.123, l),
        v(a, 3.123, l),
        k % 2 ? cornice : awning
      );
      b.detail.box(p, 0.311, 0.21, 0.04, k % 2 ? cornice : awning, a + 0.155, 2.625, l + 1.45);
    }
  }
}
function villages() {
  buildFacade();
  shopAtlas();
  for (let [start, end, sign, road] of [
    [216, 466, -1, main],
    [283, 417, 1, main],
    [3990, 4180, -1, main],
    [4030, 4150, 1, main],
    [273, 347, 1, spur],
    [190,327,-1,roads[2]],
  ]) {
    for (let s = start; s < end; ) {
      let cols = pick([2, 3, 3, 4]),
        dep = rand(6.8, 9.8),
        p = road.point(s, sign * (8.87 + dep * 0.5));
      let q = nearest(p.x, p.z);
      if (q.d < 10 || junction(road.id,s,21)) {
        s += 10;
        continue;
      }
      p.h += (sign * PI) / 2;
      house(p, cols, pick([2, 2, 3, 3, 4]), dep, false, true);
      s += cols * 3.24 + rand(2.1, 5.7);
    }
  }
  for (let [s, t] of [
    [277, -26],
    [4140, -31],
    [155, -80],
    [350, -64],
  ]) {
    let p = main.point(s, t);
    if(nearest(p.x,p.z).d<13)continue;
    p.y = max(earth(p.x, p.z) - 1, p.y);
    house(p, 2, 7, 6.48, true);
  }
  for (let [s, t, n] of [
    [91, -46, 60],
    [300, -44, 65],
    [4140, -36, 55],
    [860, -63, 31],
    [1830, -56, 28],
    [2580, 50, 30],
  ]) {
    for (let i = 0; i < n; i++) {
      let p = main.point(s + rand(-103, 103), t + Math.sign(t) * rand(0, 100)),
        q = nearest(p.x, p.z);
      if (q.d < 23 || lots.some((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 16 ** 2)) continue;
      p.y = earth(p.x, p.z) - 1.2;
      if (p.y < 3) continue;
      p.h += rand(-0.44, 0.44);
      house(p, pick([2, 3, 4]), pick([2, 3, 3, 4]), rand(6, 11));
    }
  }
  for (let b of blocks.values())
    for (let [m, g] of Object.entries(b)) {
      let isDetail = m === 'detail';
      g.mesh(isDetail ? 'flat' : m, scene, isDetail ? 'detail' : 'range', m !== 'lit');
    }
}
function buildScenery() {
  villages();
  civilWorks();
  boats();
  roadside();
  harbor();
  plantCoast();
}
