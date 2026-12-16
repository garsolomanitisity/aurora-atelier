'use strict';
// Nerea GT. An original, rounded long-bonnet touring coupe. Station curves
// and every visible panel are independent of the mid-engine Vela body.
function grandTourer(parent = scene) {
  const car = new T.Group(),
    body = new T.Group(),
    kit = new T.Group(),
    wheels = [];
  parent.add(car);
  car.add(body);
  let paint = new Batch(),
    chrome = new Batch(),
    glass = new Batch(),
    grille = new Batch(),
    lamp = new Batch(),
    tail = new Batch(),
    plate = new Batch();
  let nickel = rgb(0xc5bfb4),
    steel = rgb(0x8c8c87),
    shadow = rgb(0x111014),
    dark = rgb(0x2a2829),
    gold = rgb(0xcf9760),
    black = rgb(0x06060a),
    gun = rgb(0x484a49);
  // Longitudinal sections. Center height, wing crown, width, waistline.
  const profile = [
    [-2.321, 0.521, 0.49, 0.633, 0.431],
    [-2.257, 0.592, 0.602, 0.801, 0.505],
    [-2.141, 0.637, 0.693, 0.897, 0.56],
    [-1.92, 0.664, 0.779, 0.928, 0.594],
    [-1.46, 0.702, 0.844, 0.947, 0.629],
    [-1.15, 0.727, 0.835, 0.933, 0.634],
    [-0.707, 0.776, 0.785, 0.906, 0.639],
    [-0.451, 0.781, 0.777, 0.901, 0.651],
    [0.17, 0.793, 0.785, 0.898, 0.669],
    [0.58, 0.802, 0.832, 0.92, 0.71],
    [0.91, 0.814, 0.893, 0.946, 0.726],
    [1.322, 0.822, 0.936, 0.965, 0.741],
    [1.697, 0.811, 0.921, 0.947, 0.72],
    [2.018, 0.805, 0.866, 0.893, 0.709],
    [2.179, 0.809, 0.809, 0.799, 0.702],
    [2.207, 0.804, 0.79, 0.699, 0.698],
  ];
  const roof = [
    [-0.738, 0.726, 0.703, 0.665, 0.747],
    [-0.653, 0.749, 0.711, 0.646, 0.821],
    [-0.31, 0.757, 0.712, 0.606, 1.057],
    [-0.042, 0.769, 0.728, 0.57, 1.231],
    [0.172, 0.775, 0.733, 0.557, 1.292],
    [0.538, 0.781, 0.739, 0.563, 1.304],
    [0.838, 0.794, 0.739, 0.559, 1.253],
    [1.17, 0.799, 0.726, 0.55, 1.106],
    [1.532, 0.802, 0.699, 0.519, 0.936],
    [1.868, 0.786, 0.68, 0.495, 0.805],
    [1.924, 0.768, 0.654, 0.49, 0.764],
  ];
  function lower(z, side) {
    let [, h, y, w, waist] = section(z, profile),
      base = wheelArc(z);
    let apex = max(y, base + 0.087),
      hip = max(base + 0.033, waist);
    let scoop = exp(-((z + 1.26) ** 2) * 1.74),
      f = 0.039 * scoop;
    return [
      [0, h + f],
      [w * 0.22, h + f * 0.84],
      [w * 0.313, h + 0.028 * scoop],
      [w * 0.39, h - 0.007],
      [w * 0.59, h - 0.013],
      [w * 0.717, h - 0.019],
      [w * 0.782, mix(h, apex, 0.62)],
      [w * 0.867, apex],
      [w * 0.93, apex - 0.017],
      [w * 0.968, apex - 0.049],
      [w * 0.99, mix(apex - 0.05, hip, 0.6)],
      [w, hip],
      [w * 0.994, mix(hip, base, 0.097)],
      [w * 0.982, mix(hip, base, 0.63)],
      [w * 0.931, base + 0.023],
      [w * 0.922, base],
      [w * 0.755, base - 0.01],
    ].map(([x, Y]) => V(side * x, Y, z));
  }
  function upper(z, side) {
    let [, y, w, r, h] = section(z, roof),
      lift = h - y,
      dx = w - r;
    let row = [];
    for (let i = 0; i <= 6; i++) row.push([(r * i) / 6, h - 0.019 * (i / 6) ** 2]);
    row.push(
      [r + dx * 0.15, h - 0.036],
      [r + dx * 0.27, h - 0.063],
      [r + dx * 0.44, h - lift * 0.36],
      [r + dx * 0.87, y + lift * 0.13],
      [w, y + 0.026],
      [w, y]
    );
    return row.map(([x, Y]) => V(side * x, Y, z));
  }
  function ribbon(batch, A, B, side, tint = white) {
    let j = batch.p.length / 3;
    for (let p of [...A, ...B]) batch.vert(p, tint, p.x, p.y);
    for (let i = 0; i < A.length - 1; i++) {
      let a = j + i,
        b = a + A.length;
      if (side > 0) batch.join(a, b, b + 1, a + 1);
      else batch.join(a + 1, b + 1, b, a);
    }
  }
  // A strip shares normals across every station, including the two halves
  // at the centerline and the corners of the fender arches.
  function smoothPanel(b, material) {
    if (!b.p.length) return;
    let shared = new Map(),
      remap = [],
      out = new Batch();
    for (let k = 0; k < b.p.length; k += 3) {
      let pt = b.p.slice(k, k + 3),
        key = pt.join('/');
      if (!shared.has(key)) {
        shared.set(key, shared.size);
        out.vert(V(...pt), white, pt[0], pt[1]);
      }
      remap.push(shared.get(key));
    }
    out.i = b.i.map((i) => remap[i]);
    out.mesh(material, body);
  }
  let stages = [...profile.map((a) => a[0])];
  for (let i = 1; i < 88; i++) stages.push(mix(-2.321, 2.207, i / 88));
  for (let z of [-1.398, 1.395]) {
    for (let i = 0; i <= 30; i++) stages.push(z + 0.38599 * cos((i * PI) / 30));
    stages.push(z - 0.3861, z + 0.3861);
  }
  stages.sort((a, b) => a - b);
  const roofZ = [-0.738, -0.652, -0.513, -0.025, 0.012, 0.683, 0.732, 1.329, 1.826, 1.924];
  for (let j = 1; j < 50; j++) roofZ.push(mix(-0.738, 1.924, j / 50));
  roofZ.sort((a, b) => a - b);
  for (let side of [-1, 1]) {
    for (let i = 1; i < stages.length; i++) {
      let z = stages[i],
        w = stages[i - 1],
        mid = (z + w) / 2;
      let a = lower(w, side),
        b = lower(z, side);
      ribbon(paint, a.slice(0, 16), b.slice(0, 16), side);
      ribbon(chrome, a.slice(15), b.slice(15), side, shadow);
      if (wheelArc(mid) > 0.21) chrome.beam(a[15], b[15], 0.009, steel, 5);
      if (mid > -2.15 && mid < 2.14) chrome.beam(a[11], b[11], 0.0065, steel, 4);
      if (mid > -0.717 && mid < 0.968) chrome.beam(a[14], b[14], 0.018, nickel, 5);
      if (mid > -2.03 && mid < -0.683) chrome.beam(a[5], b[5], 0.0035, dark, 4);
    }
    for (let k = 1; k < roofZ.length; k++) {
      let z = roofZ[k],
        Z = roofZ[k - 1],
        p = (z + Z) * 0.5,
        a = upper(Z, side),
        b = upper(z, side);
      let panels = (A, B, target) => ribbon(target, a.slice(A, B + 1), b.slice(A, B + 1), side);
      let screen = (p > -0.652 && p < -0.025) || (p > 0.732 && p < 1.826);
      panels(0, 6, screen ? glass : paint);
      panels(6, 8, paint);
      let pane = p > -0.513 && p < 1.329;
      panels(8, 11, pane ? glass : paint);
      panels(11, 12, paint);
      if (screen) chrome.beam(a[6], b[6], 0.012, nickel, 5);
      if (pane) for (let idx of [8, 11]) chrome.beam(a[idx], b[idx], 0.012, nickel, 5);
    }
    for (let z of [-0.513, 0.684, 1.329]) {
      let a = upper(z, side);
      for (let i = 8; i < 11; i++) chrome.beam(a[i], a[i + 1], 0.016, nickel, 6);
    }
    for (let z of [-0.652, -0.025, 0.732, 1.826]) {
      let a = upper(z, side);
      for (let i = 0; i < 6; i++) chrome.beam(a[i], a[i + 1], 0.011, nickel, 5);
    }
    for (let z of [-0.627, 0.691]) {
      let a = lower(z, side);
      for (let i = 5; i < 14; i++) chrome.beam(a[i], a[i + 1], 0.0045, dark, 4);
    }
    chrome.box(origin, 0.045, 0.032, 0.171, nickel, side * 0.92, 0.727, 0.539);
    // Fender vents, lower sills, and stalk mirrors.
    for (let k = 0; k < 4; k++) {
      let z = -0.886 + k * 0.059;
      chrome.beam(V(side * 0.913, 0.534, z), V(side * 0.913, 0.653, z + 0.035), 0.015, shadow, 6);
      chrome.beam(
        V(side * 0.917, 0.534, z + 0.017),
        V(side * 0.917, 0.654, z + 0.052),
        0.007,
        nickel,
        5
      );
    }
    chrome.beam(V(side * 0.817, 0.746, -0.36), V(side * 1.001, 0.878, -0.446), 0.021, nickel, 7);
    for (let j = 0; j < 16; j++) {
      const m = (i, r, d) =>
        V(side * (1.007 + r * cos((i * tau) / 16)), 0.879 + r * 0.81 * sin((i * tau) / 16), -0.456 + d);
      chrome.face(
        m(j, 0.091, 0.024),
        m(j + 1, 0.091, 0.024),
        m(j + 1, 0.065, -0.072),
        m(j, 0.065, -0.072),
        steel
      );
      chrome.face(
        m(j, 0.065, -0.072),
        m(j + 1, 0.065, -0.072),
        m(0, 0, -0.097),
        m(0, 0, -0.097),
        nickel
      );
      chrome.face(
        m(j, 0.091, 0.024),
        m(j + 1, 0.091, 0.024),
        m(j + 1, 0.082, 0.028),
        m(j, 0.082, 0.028),
        nickel
      );
      chrome.face(m(j, 0.082, 0.028), m(j + 1, 0.082, 0.028), m(0, 0, 0.027), m(0, 0, 0.027), gun);
    }
  }
  smoothPanel(paint, 'paint');
  smoothPanel(glass, 'glass');
  paint = new Batch();
  // Quarter-rolled tail panel and chrome bumpers. Positive Z faces rear.
  const rear = (u, y, d) => V(0.894 * u, y - 0.021 * u * u, 2.223 - 0.038 * u * u - 0.17 * u ** 8 + d);
  const front = (u, y, d) =>
    V(-0.917 * u, y + 0.037 * u * u, -2.351 + 0.076 * u * u + 0.231 * u ** 10 - d);
  function band(fn, b, c, lo, hi, l = 0, h = 0, start = -1, end = 1, n = 34) {
    for (let k = 0; k < n; k++) {
      let a = mix(start, end, k / n),
        d = mix(start, end, (k + 1) / n);
      b.face(fn(a, lo, l), fn(d, lo, l), fn(d, hi, h), fn(a, hi, h), c);
    }
  }
  function lens(dir, x, y, z, rx, ry, mat, tint, r = 0.012, end = 0.026, inner = 0, n = 28) {
    function p(i, a, b) {
      return V(x + dir * rx * a * cos((tau * i) / n), y + ry * a * sin((tau * i) / n), z + dir * b);
    }
    for (let i = 0; i < n; i++) {
      mat.face(p(i, 1, r), p(i + 1, 1, r), p(i + 1, inner, end), p(i, inner, end), tint);
    }
  }
  band(rear, paint, [0.54, 0.54, 0.54], 0.154, 0.316, -0.146, 0.017);
  band(rear, paint, white, 0.315, 0.449, 0.017, 0);
  band(rear, chrome, shadow, 0.431, 0.75, 0.014, 0.014);
  band(rear, chrome, nickel, 0.429, 0.446, 0.019, 0.024);
  band(rear, chrome, steel, 0.739, 0.755, 0.024, 0.024);
  band(rear, paint, white, 0.752, 0.816, 0.017, 0.017);
  band(rear, paint, white, 0.816, 0.791, 0.017, -0.24);
  band(rear, chrome, nickel, 0.36, 0.398, 0.044, 0.071);
  band(rear, chrome, shadow, 0.398, 0.431, 0.071, 0.071);
  band(rear, chrome, nickel, 0.431, 0.456, 0.071, 0.014);
  band(front, paint, [0.64, 0.64, 0.64], 0.146, 0.296, -0.09, 0.018);
  band(front, paint, white, 0.294, 0.53, 0.018, 0.008);
  band(front, paint, white, 0.53, 0.619, 0.008, -0.24);
  band(front, chrome, nickel, 0.297, 0.319, 0.039, 0.068);
  band(front, chrome, shadow, 0.319, 0.352, 0.068, 0.061);
  band(front, chrome, steel, 0.352, 0.374, 0.061, 0.023);
  band(front, grille, white, 0.373, 0.545, 0.041, 0.023, -0.571, 0.571, 10);
  band(front, grille, [0.87, 0.87, 0.87], 0.183, 0.271, -0.018, 0.038, -0.46, 0.46, 9);
  for (let h of [0.377, 0.424, 0.471, 0.518, 0.544])
    band(front, chrome, h > 0.54 ? nickel : steel, h, h + 0.008, 0.052, 0.05, -0.555, 0.555, 24);
  lens(-1, 0, 0.459, -2.401, 0.069, 0.069, chrome, nickel);
  lens(-1, 0, 0.459, -2.427, 0.056, 0.056, chrome, shadow, 0.001, 0.01);
  lens(-1, 0, 0.459, -2.438, 0.022, 0.022, chrome, gold, 0, 0.004);
  for (let side of [-1, 1]) {
    band(rear, paint, white, 0.425, 0.76, 0.027, 0.028, 0.926 * side, side, 6);
    for (let j = 0; j < 2; j++) {
      let x = side * (0.455 + j * 0.221),
        y = 0.593,
        z = 2.237 - 0.036 * j;
      lens(1, x, y, z, 0.113, 0.113, chrome, steel, -0.048, 0.014, 0.938);
      lens(1, x, y, z, 0.106, 0.106, chrome, black, 0.016, 0.02, 0.86);
      lens(
        1,
        x,
        y,
        z,
        0.093,
        0.093,
        tail,
        j ? [1.17, 0.076, 0.008] : [1.02, 0.034, 0.009],
        0.02,
        0.042,
        0.711
      );
      lens(1, x, y, z, 0.067, 0.067, chrome, rgb(0x71190e), 0.042, 0.043);
      lens(1, x, y, z, 0.041, 0.041, tail, j ? [1.25, 0.29, 0.03] : [0.94, 0.067, 0.017], 0.044, 0.048);
    }
    let X = 0.582 * side;
    lens(1, X, 0.265, 2.223, 0.081, 0.066, chrome, steel, -0.19, 0.05, 0.98);
    lens(1, X, 0.265, 2.223, 0.081, 0.066, chrome, nickel, 0.05, 0.056, 0.872);
    lens(1, X, 0.265, 2.223, 0.072, 0.058, chrome, black, 0.056, 0.042);
    band(rear, chrome, shadow, 0.29, 0.485, 0.083, 0.08, side * 0.378, side * 0.43, 5);
    X = side * 0.67;
    let Y = 0.511,
      Z = -2.304;
    lens(-1, X, Y, Z, 0.163, 0.158, paint, white, -0.176, 0.029, 0.969);
    lens(-1, X, Y, Z, 0.159, 0.154, chrome, nickel, 0.031, 0.059, 0.866);
    lens(-1, X, Y, Z, 0.139, 0.134, chrome, shadow, 0.06, 0.06, 0.903);
    lens(-1, X, Y, Z, 0.127, 0.123, lamp, [0.84, 0.793, 0.641], 0.063, 0.096);
    lens(-1, X, Y, Z, 0.106, 0.1, lamp, [1.46, 1.33, 0.95], 0.084, 0.109);
    for (let i = -3; i <= 3; i++) {
      let d = i * 0.031,
        b = sqrt(0.123 ** 2 - d * d);
      // Ribs trace the convex glass without projecting beyond the lens.
      const groove = (f) => V(X + d, Y + b * f, Z - (0.066 + 0.04 * (1 - hypot(d, b * f) / 0.124)));
      for (let k = 0; k < 8; k++)
        chrome.beam(groove(k * 0.23 - 0.92), groove((k + 1) * 0.23 - 0.92), 0.00165, nickel, 4);
    }
    lens(-1, X, 0.261, Z, 0.091, 0.041, chrome, nickel, 0.01, 0.046, 0.892);
    lens(-1, X, 0.261, Z, 0.083, 0.037, lamp, [1.28, 0.479, 0.042], 0.048, 0.052);
    band(front, chrome, shadow, 0.266, 0.416, 0.079, 0.077, side * 0.424, side * 0.464, 5);
    // Centre the chevron in the black reveal between the script and plate.
    chrome.beam(V(0, 0.681, 2.248), V(side * 0.05, 0.717, 2.248), 0.007, nickel, 8);
  }
  chrome.box(origin, 1.55, 0.126, 4.22, black, 0, 0.213, 0);
  chrome.box(origin, 0.576, 0.156, 0.063, gun, 0, 0.59, 2.244);
  plate.face(
    V(-0.268, 0.529, 2.278),
    V(0.268, 0.529, 2.278),
    V(0.268, 0.65, 2.278),
    V(-0.268, 0.65, 2.278)
  );
  for (let [part, material] of [
    [paint, 'paint'],
    [chrome, 'trim'],
    [grille, 'vent'],
    [lamp, 'lit'],
    [tail, 'tail'],
    [plate, 'plate'],
  ])
    part.mesh(material, body);
  return assembleCar(car, body, wheels, kit, true);
}
