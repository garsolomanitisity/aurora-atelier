'use strict';
// The sun direction has a horizontal ratio of 4 to -7. A one-way sweep
// from north to south can propagate the highest blocker to every 2 m cell.
// The horizon is stored as a height, so roads on bridges, rooftops, cars
// and leaves at the same XZ location can receive different illumination.
let lowHorizon,dayHorizon;
function bakeHorizon(){
  sun.copy(lightHigh);dayHorizon=traceHorizon();
  sun.copy(lightLow);lowHorizon=traceHorizon();common.uHills.value=lowHorizon;
  crowns.length=0;
}
function traceHorizon() {
  let w = 512,
    h = 1024,
    field = new Float32Array(w * h).fill(-128);
  let prop = new Float32Array(w * h).fill(-128);
  for (let [id, tile] of groundSamples) {
    let x0 = floor((id + 525) / 2048),
      z0 = id - x0 * 2048;
    let x = 48 * x0 + 416,
      z = 48 * z0 + 512;
    if (x >= w || z >= h || x < -47 || z < -47) continue;
    let a = tile.heights,
      k = 2 / tile.k,
      b = tile.m + 1;
    for (let j = max(0, -z); j < min(48, h - z); j++) {
      let v = j * k,
        vi = floor(v);
      v -= vi;
      let row = (z + j) * w + x;
      for (let i = max(0, -x); i < min(48, w - x); i++) {
        let u = i * k,
          ix = floor(u),
          at = ix + vi * b;
        u -= ix;
        field[row + i] = mix(mix(a[at], a[at + 1], u), mix(a[at + b], a[at + b + 1], u), v);
      }
    }
  }
  function block(x, z, r, top) {
    let a = (x + 832) * 0.5,
      b = (z + 1024) * 0.5,
      R = r * 0.5;
    for (let j = max(0, Math.ceil(b - R)); j <= min(h - 1, floor(b + R)); j++)
      for (let i = max(0, Math.ceil(a - R)); i <= min(w - 1, floor(a + R)); i++) {
        let d = (j - b) ** 2 + (i - a) ** 2;
        if (d > R * R) continue;
        let ix = j * w + i;
        prop[ix] = max(prop[ix], top - (d * 1.6) / (R * R));
      }
  }
  for (let lot of lots) block(lot.x, lot.z, lot.r * 0.85, lot.top);
  for (let tree of crowns) block(tree.x, tree.z, tree.r, tree.height);

  let stride = (-2 * sun.y) / sun.z;
  let baked = new Uint8Array(w * h * 2);
  for (let z = 0; z < h; z++) {
    let offset = round((z * 4) / 7) - round(((z - 1) * 4) / 7);
    for (let x = 0; x < w; x++) {
      let a = z * w + x,
        b = a - w + offset;
      if (z > 0 && x < w - offset) {
        field[a] = max(field[a], field[b] - stride);
        prop[a] = max(prop[a], prop[b] - stride);
      }
      // One metre per unit. Bilinear filtering gives a soft transition.
      baked[2 * a] = clamp(round(field[a] + 24), 0, 255);
      baked[2 * a + 1] = clamp(round(prop[a] + 24), 0, 255);
    }
  }
  let t = new T.DataTexture(baked, w, h, T.RGFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const crowns = [];
