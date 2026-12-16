'use strict';
// A metre is one world unit. Heading zero points north (-Z), positive turns east.
const T = THREE,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { sin, cos, abs, min, max, floor, round, atan2, hypot, sqrt, PI, exp, pow } = Math;
const tau = PI * 2,
  clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (x, y, t) => x + (y - x) * t,
  smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  wrap = (x, n) => x - n * floor(x / n),
  angle = (x) => wrap(x + PI, tau) - PI,
  damp = (x, y, s, dt) => mix(x, y, 1 - exp(-s * dt));
function randomSource(s) {
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const rng = randomSource(7893),
  rand = (a, b) => mix(a, b, rng()),
  pick = (a) => a[floor(rng() * a.length)];
const cells = new Map(),
  key = (x, z, s = 32) => floor(x / s) * 2048 + floor(z / s);
function addTo(map, k, data) {
  let a = map.get(k);
  if (!a) map.set(k, (a = []));
  a.push(data);
}
function indexItem(map, o, x, z, r, s = 32) {
  for (let i = floor((x - r) / s); i <= floor((x + r) / s); i++)
    for (let j = floor((z - r) / s); j <= floor((z + r) / s); j++) addTo(map, i * 2048 + j, o);
}
function makeRoad(nodes, loop, id) {
  const curve = new T.CatmullRomCurve3(
    nodes.map(([x, z, y]) => V(x, y, z)),
    loop,
    'centripetal'
  );
  curve.arcLengthDivisions = nodes.length * 60;
  let length = curve.getLength(),
    n = Math.ceil(length / 3),
    step = length / n,
    pts = [];
  for (let i = 0; i <= n; i++) {
    let p = curve.getPointAt(i / n),
      v = curve.getTangentAt(i / n),
      h = atan2(v.x, -v.z);
    pts.push({ x: p.x, y: p.y, z: p.z, h, s: i * step, id, grade: v.y });
    if (i) {
      let a = pts[i - 1],
        dx = p.x - a.x,
        dz = p.z - a.z;
      Object.assign(a, { dx, dz, dy: p.y - a.y, inv: 1 / (dx * dx + dz * dz), step });
      indexItem(cells, a, a.x, a.z, 26);
    }
  }
  if (loop) pts[n].h = pts[0].h;
  function point(s, t = 0, up = 0) {
    s = loop ? wrap(s, length) : clamp(s, 0, length);
    let i = min(n - 1, floor(s / step)),
      a = pts[i],
      b = pts[i + 1],
      k = s / step - i,
      h = a.h + angle(b.h - a.h) * k;
    return {
      x: mix(a.x, b.x, k) + cos(h) * t,
      z: mix(a.z, b.z, k) + sin(h) * t,
      y: mix(a.y, b.y, k) + up,
      h,
      s,
      id,
      grade: mix(a.grade, b.grade, k),
    };
  }
  return { n, length, pts, step, point, loop, id };
}
const nodes = [
  [0, 780, 42],
  [10, 704, 39],
  [-26, 620, 30],
  [-18, 550, 25],
  [42, 462, 23],
  [49, 401, 26],
  [2, 307, 38],
  [6, 252, 41],
  [72, 127, 42],
  [86, 52, 43],
  [57, -48, 48],
  [32, -124, 51],
  [40, -181, 53],
  [101, -280, 47],
  [95, -376, 42],
  [47, -442, 38],
  [-54, -487, 37],
  [-117, -561, 47],
  [-97, -651, 60],
  [-143, -741, 78],
  [-230, -778, 88],
  [-325, -745, 102],
  [-375, -664, 119],
  [-368, -585, 127],
  [-306, -509, 130],
  [-298, -449, 130],
  [-367, -390, 137],
  [-469, -382, 146],
  [-528, -322, 158],
  [-531, -243, 165],
  [-483, -165, 164],
  [-494, -83, 156],
  [-573, 22, 142],
  [-567, 100, 133],
  [-505, 150, 127],
  [-404, 151, 124],
  [-352, 217, 121],
  [-379, 296, 118],
  [-463, 357, 110],
  [-489, 417, 101],
  [-449, 486, 92],
  [-354, 516, 84],
  [-271, 502, 78],
  [-234, 552, 74],
  [-292, 648, 70],
  [-281, 720, 63],
  [-199, 793, 59],
  [-135, 875, 53],
  [-52, 891, 50],
  [-6, 843, 45],
];
const main = makeRoad(nodes, true, 0),
  L = main.length;
function nearest(x, z, id = -1) {
  let a,
    dist2 = Infinity,
    k = 0;
  let list = cells.get(key(x, z));
  if (list)
    for (let p of list) {
      if (id >= 0 && p.id !== id) continue;
      let dx = x - p.x,
        dz = z - p.z,
        u = clamp((dx * p.dx + dz * p.dz) * p.inv);
      dx -= p.dx * u;
      dz -= p.dz * u;
      let d = dx * dx + dz * dz;
      if (d < dist2) {
        dist2 = d;
        a = p;
        k = u;
      }
    }
  let strip=inField(x,z);
  if (!a) return { d: Infinity, id: -1, s: -1, t: Infinity, y: 0,strip };
  let h = atan2(a.dx, -a.dz),
    s = a.s + k * a.step,
    d = sqrt(dist2);
  return {
    x: a.x + a.dx * k,
    z: a.z + a.dz * k,
    y: a.y + a.dy * k,
    t: (x - a.x) * cos(h) + (z - a.z) * sin(h),
    h,
    s,
    d,
    id: a.id,strip,
  };
}
const nodeS = nodes.map(([x, z]) => nearest(x, z).s),
  crossA = nodeS[11],
  crossB = nodeS[31];
const spur = makeRoad(
  [
    nodes[11],
    [-40, -111, 53],
    [-95, -72, 63],
    [-137, 17, 79],
    [-217, 52, 94],
    [-276, 23, 106],
    [-328, -65, 119],
    [-394, -98, 134],
    nodes[31],
  ],
  false,
  1
);
const roads = [main, spur],
  bridge = [nodeS[7] + 16, nodeS[8] - 8],
  tunnel = [nodeS[14] + 26, nodeS[16] - 12];
const turns=[],networkLength=layRoads(roads,turns);
function inSpan(s, span, b = 0) {
  return s >= span[0] - b && s <= span[1] + b;
}
function junction(id,s,b=14){
  if(id<0)return false;
  let r=roads[id];
  for(let pos of r.junctions)if(abs(pos-s)<b||r.loop&&abs(pos-s)>r.length-b)return true;
  return false;
}
function inTown(id, s) {
  if(id===2)return s>174 && s<343;
  if(id>1||id<0)return false;
  return id === 1 ? s > 257 && s < 364 : (s > 211 && s < 470) || (s > 3981 && s < 4193);
}
function wallAt(id, s, sign) {
  if(id<0 || inTown(id,s)||dirtRoad(id))return 0;
  if(id>1){
    if(junction(id,s,18))return 0;
    if(id===2)return sign===1&&(s<139||s>358)?1:0;
    if(id===6) return (sign===-1 && s>150&&s<393)||(sign===1 && s>784&&s<913)||s>1226&&s<1271?1:0;
    return 0;
  }
  if (junction(id, s, 17)) return 0;
  if (!id && (inSpan(s, bridge, 6) || inSpan(s, tunnel, 3))) return 1;
  if (!id && s < nodeS[17] && sign === 1) return s < 275 || s > 455 ? 1 : 0;
  if (!id && sign === -1 && (s < 215 || s > nodeS[45])) return 2;
  return sin(s * 0.023 + sign * 1.5) + sin(s * 0.052) > 0.55 ? 1 : 0;
}
function area(q) {
  if(q.strip)return 'Volare  /  Jump Park';
  if (q.id === -1) return 'Terre Alte';
  if(q.id>0)return roads[q.id].name;
  let s = q.s;
  return s < 230
    ? 'Costa di Sole'
    : s < 485
      ? 'Porto Rosa'
      : s < crossA
        ? 'Viadotto Azzurro'
        : s < nodeS[18]
          ? 'Capo del Vento'
          : s < nodeS[27]
            ? 'Monte Stella'
            : s < nodeS[36]
              ? 'Bosco Alto'
              : s < nodeS[43]
                ? 'Valle Verde'
                : s < nodeS[47]
                  ? 'San Pietro'
                  : 'Costa di Sole';
}
const noiseTable = Float32Array.from({ length: 65536 }, randomSource(137));
function noise(x, z) {
  let i = floor(x),
    j = floor(z),
    u = smooth(x - i),
    v = smooth(z - j);
  let a = i & 255,
    b = (i + 1) & 255,
    c = (j & 255) << 8,
    d = ((j + 1) & 255) << 8;
  return mix(
    mix(noiseTable[a + c], noiseTable[b + c], u),
    mix(noiseTable[a + d], noiseTable[b + d], u),
    v
  );
}
function coast(z) {
  let i = 0;
  while (i < 17 && z < nodes[i + 1][1]) i++;
  let a = nodes[i],
    b = nodes[i + 1];
  return spit(z,
    mix(a[0], b[0], clamp((z - a[1]) / (b[1] - a[1]))) +
    24 -
    max(0, z - 840) * 0.85 -
    max(0, -z - 560) * 0.34
  );
}
// Coarse distance-weighted height constraints keep the high country continuous
// across road cuts, including the space between adjacent switchbacks.
const slopeField = (()=>{
  const n=182, rows=313, N=n*rows;
  let weights=new Float32Array(N),levels=new Float32Array(N);
  for(let r of roads)for(let i=0;i<r.n;i+=4){
    let p=r.pts[i],x=p.x*.125+144,z=p.z*.125+156;
    for(let j=max(0,floor(z)-24);j<min(rows,z+25);j++)
      for(let k=max(0,floor(x)-24);k<min(n,x+25);k++){
        let d=(k-x)**2+(j-z)**2;
        if(d>=576)continue;
        let w=(1-d/576)**3/(1+d*.093)**1.62;
        let ix=k+j*n;
        levels[ix]+=p.y*w;weights[ix]+=w;
      }
  }
  function sample(i,h,x,z){
    let w=weights[i];if(!w)return h;
    let y=levels[i]/w;
    return mix(h,y,smooth(min(1,w*3.8)));
  }
  return (x,z,h)=>{
    x=x*.125+144;z=z*.125+156;
    let i=floor(x)+floor(z)*n;
    if(x<0||z<0||x>=n-1||z>=rows-1)return h;
    let u=x-floor(x),v=z-floor(z);
    return mix(mix(sample(i,h),sample(i+1,h),u),mix(sample(i+n,h),sample(i+n+1,h),u),v);
  };
})();
function earth(x,z,q=nearest(x,z)){
  let inland=coast(z)-x;
  let rock=noise(x*.017,z*.017),crag=noise(x*.052,z*.052);
  let rough=smooth((-x-374)/279)+.57*smooth((-z-421)/284);
  let peak=max(0,-x-626)*.23+max(0,-z-847)*.18;
  let sub=noise(x*.0067,z*.0057);
  let raw= 18+.209*inland+51*(sub-.37)+peak;
  let rolling=(noise(x*.009,z*.011)-.41)*13+(rock-.53)*6.5+(crag-.52)*1.71;
  let rugged=(abs(noise(x*.008,z*.007)-.5)*48+(rock-.44)*10+(crag-.56)*4);
  let base=slopeField(x,z,raw)+rolling+rough*rugged;
  // Leave broad open shoulders where a car can turn around. The last
  // ridge gives the outer perimeter a distinct, readable silhouette.
  let rim=max(0,-x-872,abs(z)-968);
  base+=rim*(.51+sub*.87)+min(rim*.5,1)*(rock*32+crag*19);
  let marina=smooth((z-252)/102)*smooth((639-z)/52)*smooth((x-72)/60);
  let shore=1.29*inland+.9+5*(rock-.5)+2*(crag-.54);
  let sand=.222*inland+.14+1.18*(rock-.5)+.36*(crag-.54);
  shore=mix(shore,sand,marina);
  base=mix(base,min(base,shore),smooth((38-inland)/39));
  if (z < 265 && z > 95 && x > -35)
    base -= 85 * smooth((265 - z) / 38) * smooth((z - 95) / 50) * smooth((x + 35) / 50);
  if(x>0&&z>625&&z<1052){
    let edge=fieldEdge(x,z);
    // The apron reaches beneath each approach. Slope into the sea using
    // the same control points that are sampled by the terrain triangles.
    if(edge<=3)return field.y-.17;
    if(edge<38)base=mix(field.y-.17,base,smooth((edge-3)/35));
  }
  if(q.d<26){
    let d=q.d,town=inTown(q.id,q.s);
    let grade=atGrade(q,x,z)-.156-max(0,d-5.1)*.029;
    if(junction(q.id,q.s,28))grade-=.164*(1-smooth((d-5)/3.55));
    if(q.id===0&&inSpan(q.s,bridge))
      grade-=80*smooth((q.s-bridge[0])/14)*smooth((bridge[1]-q.s)/14);
    let clear=town?12.6:dirtRoad(q.id)?6.18:7.55;
    let k=smooth((d-clear)/(26-clear));
    // A narrow apron connects the visual top of each shoulder to the grid.
    return mix(grade,base,k);
  }
  return base;
}
const groundSamples = new Map();
function groundY(x, z, q = nearest(x, z)) {
  let a = floor(x / 96),
    b = floor(z / 96),
    tile = groundSamples.get(a * 2048 + b);
  if (!tile) return earth(x, z, q??nearest(x,z));
  let { heights, k, m } = tile,
    u = (x - a * 96) / k,
    v = (z - b * 96) / k;
  let i = floor(u) + floor(v) * (m + 1);
  u -= floor(u);
  v -= floor(v);
  if (u + v <= 1) return (1 - u - v) * heights[i] + u * heights[i + 1] + v * heights[i + m + 1];
  return (u + v - 1) * heights[i + m + 2] + (1 - v) * heights[i + 1] + (1 - u) * heights[i + m + 1];
}
function surface(x,z,q=nearest(x,z)){
  if(inField(x,z))return deckHeight(x,z);
  let w=pavementWidth(q.id);
  if(q.d<min(w,5.38))return atGrade(q,x,z);
  if(q.d<11.9&&inTown(q.id,q.s)&&!junction(q.id,q.s,12))return q.y+.15;
  return q.d<w?atGrade(q,x,z):groundY(x,z,q);
}
const obstacles = new Map();
function solid(x,z,r,kind='stone',bottom=-128,top=4096){
  indexItem(obstacles,{x,z,r,kind,bottom,top},x,z,r+2.72);
}
