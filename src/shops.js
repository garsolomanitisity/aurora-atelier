'use strict';
// Painted street façades. Eight different bays share one 1536 × 768 texture.
// The canvas is built from vector shapes so there are no additional downloads.
const shopNames = ['GELATERIA', 'BAR LIDO', 'FORNO', 'BOTTEGA', 'VINI', 'LIMONI'];
function shopAtlas() {
  const side = 384,
    sheet = document.createElement('canvas');
  sheet.width = 4 * side;
  sheet.height = 2 * side;
  const c = sheet.getContext('2d'),
    dice = randomSource(8715);
  const fill = (style, x, y, w, h) => {
    c.fillStyle = style;
    c.fillRect(x, y, w, h);
  };
  const gradient = (top, bottom, y, Y) => {
    let f = c.createLinearGradient(0, y, 0, Y);
    f.addColorStop(0, top);
    f.addColorStop(1, bottom);
    return f;
  };
  const stroke = (style, x, y, w, h, s = 2) => {
    c.strokeStyle = style;
    c.lineWidth = s;
    c.strokeRect(x, y, w, h);
  };
  const dot = (style, x, y, r) => {
    c.fillStyle = style;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  };
  const frames = [
    '#356355',
    '#8f3829',
    '#604035',
    '#305368',
    '#552d2d',
    '#42502f',
    '#42514c',
    '#633e2a',
  ];
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate((i % 4) * side, floor(i / 4) * side);
    c.beginPath();
    c.rect(0, 0, side, side);
    c.clip();
    fill('#eedab8', 0, 0, side, side);
    for (let y = -3; y < 384; y += 47) {
      fill('rgba(110,73,47,.31)', 0, y, 384, 2);
      fill('#ffebc4', 0, y + 2, 384, 2);
      fill('#c8b699', y % 2 ? 44 : 314, y, 2, 47);
    }
    const color = frames[i];
    let edge = i < 6 ? 16 : 87;
    let width = side - 2 * edge;
    fill('#6b5149', edge - 7, 17, width + 14, 371);
    fill('#f9eacc', edge - 7, 20, width + 14, 357);
    fill('#281e20', edge, 25, width, 360);
    fill(color, edge + 5, 30, width - 10, 342);
    if (i < 6) {
      fill(gradient('#423527', '#151d24', 109, 341), edge + 17, 106, width - 34, 240);
      // Shelves with a warm counter, shaded pendant lights and glass reflections.
      for (let light of [89, 193, 299]) {
        fill('#221e1c', light - 1, 104, 3, 36);
        let glow = c.createRadialGradient(light, 148, 2, light, 148, 79);
        glow.addColorStop(0, '#ffd586e6');
        glow.addColorStop(0.31, '#ed92376d');
        glow.addColorStop(1, '#ef933500');
        fill(glow, light - 77, 75, 154, 152);
        dot('#ffe4a1', light, 144, 8);
        fill('#4e3024', light - 20, 135, 40, 8);
        fill('#ffd769', light - 20, 143, 40, 2);
      }
      for (let y of [214, 251, 286]) {
        for (let x = 36; x < 347; x += 14) {
          if (x > 135 && x < 233) continue;
          const glass = ['#544127', '#8a522c', '#29372c', '#a07d38', '#595032'][floor(5 * dice())];
          if (i === 2 || i === 5) {
            dot(i === 2 ? '#bd8148' : '#e5b22d', x, y - 8, 5 + 3 * dice());
            dot(i === 2 ? '#dba765' : '#ffe592', x - 2, y - 11, 2);
          } else {
            let h = 9 + 10 * dice();
            fill(glass, x, y - h, 10, h);
            fill(glass, x + 3, y - h - 6, 4, 7);
            fill('#daca91', x + 1, y - h * 0.7, 8, h * 0.43);
          }
        }
        fill('#a17a48', 34, y, 316, 4);
        fill('#261d1c', 34, y + 4, 316, 6);
      }
      fill(gradient('#6080928a', '#263e4980', 103, 288), 35, 106, 314, 199);
      c.save();
      c.globalAlpha = 0.085;
      c.transform(1, 0, -0.55, 1, 74, 0);
      for (let x = 80; x < 318; x += 131) {
        fill('#b0dfeb', x, 112, 50, 191);
        fill('#d6f2fc', x + 54, 112, 6, 191);
      }
      c.restore();
      fill('#151715', 31, 103, 322, 14);
      fill('#504036', 31, 107, 322, 4);
      for (let x of [30, 130, 245, 344]) {
        fill('#1c2220', x - 4, 101, 16, 242);
        fill(color, x, 102, 10, 243);
        fill('#ccad79', x, 109, 2, 232);
      }
      for (let x of [38, 254]) {
        fill(color, x, 272, 90, 72);
        stroke('#141918', x + 3, 275, 83, 54, 4);
        stroke('#b69669', x + 7, 279, 75, 45, 1.5);
      }
      fill('#eec575', 223, 225, 6, 36);
      fill('#3e3327', 32, 79, 320, 24);
      fill('#f5d49a', 25, 28, 333, 4);
      stroke('#f2cc82', 32, 35, 320, 45, 2);
      c.fillStyle = '#fff0bd';
      c.textAlign = 'center';
      c.font = 'bold 29px Georgia';
      c.letterSpacing = '5px';
      c.fillText(shopNames[i], 194, 68, 289);
      c.letterSpacing = '0px';
    } else {
      fill('#181f20', edge + 11, 41, width - 22, 75);
      for (let k = 0; k < 8; k++) {
        fill('#706a59', edge + 20 + 23 * k, 43, 3, 72);
      }
      for (let x of [edge + 9, edge + 106]) {
        for (let y of [128, 227]) {
          stroke('#30261e', x, y, 84, 89, 5);
          stroke('#ac8759', x + 4, y + 4, 76, 81);
          stroke('#352c25', x + 13, y + 14, 57, 61, 3);
        }
      }
      for (let x of [177, 206]) {
        dot('#2e251d', x, 211, 7);
        dot('#e9b962', x, 209, 5);
      }
      fill('#354445', 321, 122, 51, 42);
      stroke('#d6be97', 324, 125, 45, 36);
      dot('#ffe09a', 346, 143, 7);
      for (let a = 0; a < 8; a++) {
        dot('#ffe5a8', 346 + 12 * cos((a * PI) / 4), 143 + 12 * sin((a * PI) / 4), 1.5);
      }
      fill('#635244', 45, 192, 18, 39);
      for (let y = 199; y <= 225; y += 7) fill('#c5ab7e', 47, y, 12, 4);
    }
    fill(gradient('#36251596', '#110e0b00', 0, 97), 0, 0, 384, 97);
    fill('#494237', 0, 338, 384, 46);
    fill('#c7b598', 0, 339, 384, 8);
    for (let k = 0; k < 7100; k++)
      fill('rgba(52,39,27,' + dice() * 0.09 + ')', dice() * 384, dice() * 384, 2, dice() * 5);
    c.restore();
  }
  const atlas = stageTex(new T.CanvasTexture(sheet));
  atlas.anisotropy = 4;
  mats.shops = shader(
    `
    vec3 a=texture2D(board,UV).rgb;
    float sunlit=shadow(P);
    vec3 diffuse=lighting(a,n,sunlit);
    float amberGlow=max(uClimate.z,.32*step(.78,uClimate.y));
    col=haze(diffuse*mix(.75,1.,visibilityAt(P))+.11*max(vec3(0.),a-vec3(.42))+amberGlow*a*vec3(.88,.593,.321),D,dist);
  `,
    {},
    vertex,
    { board: U(atlas) }
  );
}
function streetLevel(batch, v, width, depth, cols, y, kind) {
  for (let i = 0; i < cols; i++) {
    let left = -width + i * 3.24,
      right = left + 3.24;
    let type = i === floor(cols / 2) && kind < 6 ? kind : ((kind + i) % 2) + 6;
    batch.shops.face(
      v(left, y, depth),
      v(right, y, depth),
      v(right, y + 3.21, depth),
      v(left, y + 3.21, depth),
      white,
      0.248,
      0.496,
      (type % 4) * 0.25 + 0.001,
      0.502 - floor(type / 4) * 0.5
    );
    if (type === 0 || type === 1 || type === 4) {
      // A pair of café tables with folding chairs. Feet follow the sloped pavement.
      for (let dir of [-1, 1]) {
        let x = left + 1.62 + dir * 1.54,
          z = depth + 1.19;
        let base = v(x, 0, z),
          path = nearest(base.x, base.z);
        if (path.d < 7.43 || path.d > 9.1) continue;
        let y = path.y + 0.151 - base.y,
          steel = rgb(0x272c2a),
          wood = rgb(type === 1 ? 0xac5933 : 0x875b3a);
        let b = batch.detail,
          spot = v(x, y, z);
        spot.h = path.h;
        b.beam(v(x, y, z), v(x, y + 0.73, z), 0.04, steel, 6);
        b.beam(v(x, y + 0.701, z), v(x, y + 0.755, z), 0.305, rgb(0xd7bc94), 12);
        b.beam(v(x, y + 0.753, z), v(x, y + 0.878, z), 0.04, wood, 7, 0.067);
        b.beam(v(x, y + 0.83, z), v(x, y + 0.98, z), 0.095, rgb(0x697635), 6, 0.059);
        for (let a of [-1, 1]) {
          let back = a * 0.737;
          b.box(spot, 0.39, 0.049, 0.357, wood, 0, 0.425, a * 0.58);
          b.box(spot, 0.38, 0.152, 0.048, wood, 0, 0.775, back);
          for (let dx of [-0.16, 0.16]) {
            b.box(spot, 0.023, 0.91, 0.035, steel, dx, 0.38, back);
            b.box(spot, 0.023, 0.5, 0.035, steel, dx, 0.18, a * 0.419);
          }
        }
        solid(spot.x, spot.z, 0.55);
        occlude(spot.x, spot.z, 1.48, 0.57);
      }
    }
  }
}
