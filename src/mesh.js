'use strict';
const white = [1, 1, 1],
  rgb = (s, k = 1) => [
    (((s >> 16) & 255) * k) / 255,
    (((s >> 8) & 255) * k) / 255,
    ((s & 255) * k) / 255,
  ],
  gain = (color, k) => color.map((x) => x * k),
  pos = (p) => V(p.x, p.y, p.z),
  offset = (p, x, y = 0, z = 0) =>
    V(p.x + cos(p.h) * x - sin(p.h) * z, p.y + y, p.z + sin(p.h) * x + cos(p.h) * z);
class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.u = [];
    this.i = [];
  }
  vert(a, c = white, u = 0, v = 0, n = null) {
    this.p.push(a.x, a.y, a.z);
    this.c.push(...c);
    this.u.push(u, v);
    if (n) this.n.push(n.x, n.y, n.z);
  }
  join(a, b, c, d) {
    this.i.push(a, b, d, b, c, d);
  }
  face(a, b, c, d, tint = white, U = 1, H = 1, u = 0, v = 0, flip = false) {
    let j = this.p.length / 3;
    this.vert(a, tint, u, v);
    this.vert(b, tint, u + U, v);
    this.vert(c, tint, u + U, v + H);
    this.vert(d, tint, u, v + H);
    if (flip) this.join(j + 3, j + 2, j + 1, j);
    else this.join(j, j + 1, j + 2, j + 3);
  }
  box(p, w, h, l, color = white, tx = 0, ty = 0, tz = 0, top = color) {
    let x = w / 2,
      z = l / 2,
      y = h / 2;
    const v = (i, j, k) => offset(p, tx + x * i, ty + y * j, tz + z * k);
    let a = v(-1, -1, 1),
      b = v(1, -1, 1),
      c = v(1, -1, -1),
      d = v(-1, -1, -1),
      e = v(-1, 1, 1),
      f = v(1, 1, 1),
      g = v(1, 1, -1),
      i = v(-1, 1, -1);
    this.face(a, b, f, e, color);
    this.face(b, c, g, f, color);
    this.face(c, d, i, g, color);
    this.face(d, a, e, i, color);
    this.face(e, f, g, i, top);
    this.face(b, a, d, c, color);
  }
  beam(a, b, r, col, sides = 6, r2 = r) {
    let f = b.clone().sub(a).normalize(),
      x = f
        .clone()
        .cross(abs(f.y) > 0.98 ? V(0, 0, 1) : V(0, 1, 0))
        .normalize(),
      y = f.clone().cross(x);
    let j = this.p.length / 3;
    for (let i = 0; i <= sides; i++) {
      let h = (tau * i) / sides,
        n = x.clone().multiplyScalar(cos(h)).addScaledVector(y, sin(h));
      this.vert(a.clone().addScaledVector(n, r), col, i / sides, 0);
      this.vert(b.clone().addScaledVector(n, r2), col, i / sides, 1);
      if (i > 0) this.join(j, j + 2, j + 3, j + 1), (j += 2);
    }
  }
  geo() {
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('tint', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    if (this.n.length === this.p.length)
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat, parent = scene, kind = null, cast = false) {
    if (!this.p.length) return;
    let mesh = new T.Mesh(this.geo(), typeof mat === 'string' ? mats[mat] : mat);
    parent.add(mesh);
    if (kind) {
      let s = mesh.geometry.boundingSphere;
      chunks.push({ mesh, x: s.center.x, z: s.center.z, r: s.radius, kind });
    }
    if (cast) {
      mesh.layers.enable(1);
      mesh.userData.base = mesh.material;
      mesh.userData.cutout = mat === 'trees';
      casters.push(mesh);
    }
    return mesh;
  }
}
let groundLOD = [],
  lodOn = true;
function groundTile(b, m, step, x, z) {
  let heights = new Float32Array((m + 1) ** 2);
  for (let i = 0; i < heights.length; i++) heights[i] = b.p[3 * i + 1];
  groundSamples.set(key(x, z, 96), { heights, k: step, m });
  // Encode both parent height differences in the terrain's otherwise
  // unused UVs. Each projection follows exactly the parent's diagonal.
  function heightAt(i,j,k){
    let a=min(m-k,i-i%k),d=min(m-k,j-j%k);
    let p=a+d*(m+1),q=p+(m+1)*k;
    let u=(i-a)/k,v=(j-d)/k;
    return u+v<=1?heights[p]*(1-u-v)+heights[p+k]*u+heights[q]*v:
      heights[q+k]*(u+v-1)+heights[p+k]*(1-v)+heights[q]*(1-u);
  }
  if(step===3)for(let j=0;j<=m;j++)for(let i=0;i<=m;i++){
    let k=i+j*(m+1),y6=heightAt(i,j,2);
    b.u[k*2]=y6-heights[k];
    b.u[k*2+1]=heightAt(i,j,4)-y6;
  }
  // Only the distant outside seam can border a permanently coarse tile.
  // Interior edges meet after the full detail vertices morph onto a parent.
  const edge=step>3||x<= -960||x>=96||abs(z+48)>958;
  let extra = (batch, M) => {
    if(!edge)return;
    let at = (k) => V(...batch.p.slice(3 * k, 3 * k + 3));
    for (let k = 0; k < M; k++)
      for (let [a, d] of [
        [k, 1],
        [M * (M + 1) + k, 1],
        [k * (M + 1), M + 1],
        [k * (M + 1) + M, M + 1],
      ]) {
        let A = at(a),
          B = at(a + d);
        let start=batch.u.length;
        batch.face(A, B, B.clone().add(V(0, -28)), A.clone().add(V(0, -28)), [0.66, 0.68, 0.7]);
        for(let side of [a,a+d,a+d,a]){
          batch.u[start++]=batch.u[side*2];
          batch.u[start++]=batch.u[side*2+1];
        }
      }
  };
  function reduced(skip){
    let c = new Batch(), M=m/skip;
    for (let j = 0; j <= M; j++)
      for (let i = 0; i <= M; i++) {
        let a = (j * skip * (m + 1) + i * skip) * 3;
        c.vert(V(...b.p.slice(a, a + 3)), b.c.slice(a, a + 3),0,b.u[2*(a/3)+1]);
        if (i && j) {
          let k = j * (M + 1) + i;
          c.join(k - M - 2, k - 1, k, k - M - 1);
        }
      }
    extra(c, M);
    return c.geo();
  }
  let coarse=step===3?reduced(4):null;
  let middle=step===3?reduced(2):null;
  extra(b, m);
  let mesh = b.mesh('land');
  mesh.renderOrder = 2;
  if (coarse){
    let t={x:x+48,z:z+48,near:mesh.geometry,mid:middle,far:coarse,mesh};
    groundLOD.push(t);
    horizonCull.register(t,b,m,step,x,z);
  }
}
function smoothTerrainEdges(){
  // Duplicate edge vertices meet across tiles. Give both copies the same
  // surface gradient and sample the same fine normals at coarser levels.
  for(let t of groundLOD){
    let a=t.near.attributes.normal,h=t.near.attributes.position;
    for(let j=0;j<=32;j++)for(let i=0;i<=32;i++){
      let index=j*33+i;
      if(i===0||j===0||i===32||j===32){
        let x=h.getX(index),z=h.getZ(index);
        let nx=groundY(x-3,z,null)-groundY(x+3,z,null);
        let nz=groundY(x,z-3,null)-groundY(x,z+3,null);
        let k=1/sqrt(nx*nx+nz*nz+36);
        a.setXYZ(index,nx*k,6*k,nz*k);
      }
      if(!(i%2||j%2))t.mid.attributes.normal.copyAt(j/2*17+i/2,a,index);
      if(!(i%4||j%4))t.far.attributes.normal.copyAt(j/4*9+i/4,a,index);
    }
  }
}
function buildGround() {
  let width = 96;
  for (let x = -1152; x < 288; x += width)
    for (let z = -1248; z < 1248; z += width) {
      let near = x>=-960 && x<192 && z>=-1056 && z<1056;
      for (let i = x; i <= x + width; i += 32)
        for (let j = z; j <= z + width; j += 32) if (cells.has(key(i, j))) near = true;
      let step = near ? 3 : 12,
        m = width / step,
        b = new Batch(),
        high = -100;
      for (let j = 0; j <= m; j++)
        for (let i = 0; i <= m; i++) {
          let X = x + i * step,
            Z = z + j * step,
            q = nearest(X, Z),
            y = earth(X, Z, q) - max(0, abs(Z) - 1135) * 4 - max(0, -X - 1035) * 6;
          high = max(high, y);
          let shade = 0.77 + 0.29 * noise(X * 0.031, Z * 0.031);
          b.vert(V(X, y, Z), [shade, shade, shade]);
          if (i && j) {
            let k = j * (m + 1) + i;
            b.join(k - m - 2, k - 1, k, k - m - 1);
          }
        }
      if (high < -0.4) continue;
      groundTile(b, m, step, x, z);
    }
  smoothTerrainEdges();horizonCull.seal();
  // Separate jagged headlands provide parallax across the bay.
  for (let [x, z, w, l, H] of [
    [370, -1580, 680, 380, 268],
    [1230, -1990, 480, 680, 450],
    [2020, -480, 650, 470, 289],
    [630, 1650, 770, 300, 245],
    [-520, 1810, 1200, 650, 480],
    [-900, -1850, 1680, 650, 590],
    [319, -406, 49, 105, 39],
    [432, -560, 57, 88, 58],
  ]) {
    let b = new Batch(),
      m = 48;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        let u = (i / m) * 2 - 1,
          v = (j / m) * 2 - 1,
          X = x + u * w,
          Z = z + v * l;
        let y =
          (1 -
            hypot(u, v) +
            noise(u * 5, v * 4) * 0.38 +
            noise(u * 14, v * 15) * 0.13 -
            0.27 -
            0.36 * smooth((max(abs(u), abs(v)) - 0.74) / 0.26)) *
          H;
        b.vert(V(X, y, Z), [0.51, 0.61, 0.68]);
        if (i && j) {
          let k = j * (m + 1) + i;
          b.join(k - m - 2, k - 1, k, k - m - 1);
        }
      }
    // Keep all shore-intersecting faces, skip submerged interiors.
    let clipped=[];
    for(let i=0;i<b.i.length;i+=3){
      const a=b.i[i],c=b.i[i+1],d=b.i[i+2];
      if(max(b.p[3*a+1],b.p[3*c+1],b.p[3*d+1])>=-.75)clipped.push(a,c,d);
    }
    b.i=clipped;
    let island = b.mesh('land');
    island.renderOrder = 2;
    island.layers.enable(3);
  }
}
function buildPavement() {
  for (let road of roads) {
    for (let k = 0; k < road.n; k += 40) {
      let asphalt = new Batch(),
        metal = new Batch(),
        brick = new Batch(),
        glow = new Batch(),
        lining = new Batch();
      for (let i = k; i < min(k + 40, road.n); i++) {
        let p = road.pts[i],
          q = road.pts[i + 1],
          s = p.s,
          id = p.id,
          mid = s + road.step * 0.5;
        if(id===field.id&&inField(p.x,p.z,-5)&&inField(q.x,q.z,-5))continue;
        let isBridge = !id && inSpan(mid, bridge, 3),
          inTube = !id && inSpan(mid, tunnel);
        let w=pavementWidth(id),loose=dirtRoad(id),
          tone = inTube ? 0.13 : 1;
        let at = asphalt.p.length / 3;
        const strips=id&&min(s,road.length-s)<58?4:1;
        for (let [pt, v] of [
          [p, s],
          [q, s + road.step],
        ]) {
          for(let j=0;j<=strips;j++){
            let x=mix(-w,w,j/strips);
            let markings=junction(id,v,10)||loose?0:1;
            let top=roadVertex(pt,x);
            if(id===field.id){top.y-=.031*(1-smooth(fieldEdge(top.x,top.z)/5));markings*=smooth(fieldEdge(top.x,top.z)/8);}
            asphalt.vert(top,[markings,tone,loose?0:1],x,v);
          }
        }
        for(let j=0;j<strips;j++){
          let a=at+j;
          asphalt.join(a,a+1,a+strips+2,a+strips+1);
        }
        for (let side of [-1, 1]) {
          const edge = (x, y, X, Y, c, b = metal, u = 1, v = 1) => {
            let a = offset(p, side * x, y),
              d = offset(q, side * x, y),
              e = offset(q, side * X, Y),
              f = offset(p, side * X, Y);
            b.face(a, d, e, f, c, u, v, 0, 0, side === 1);
          };
          if (inTown(id,mid)&&!junction(id,mid,12)) {
            edge(5.38, -0.18, 5.38, 0.157, [1.69, 1.65, 1.54], brick, 1, 0.17);
            edge(5.38, 0.157, 5.69, 0.157, rgb(0xdbcdb9));
            edge(5.69, 0.151, 12, 0.151, [1.93, 1.95, 1.96], brick, 1.1, 2.37);
            edge(12, 0.15, 12, -3, [1.35, 1.31, 1.21], brick, 1, 1.16);
          } else if (!junction(id,mid,11)&&!(id===field.id&&inField(p.x,p.z,4))) {
            if(id&&min(s,road.length-s)<60){
              let a=roadVertex(p,side*w),d=roadVertex(q,side*w);
              let ae=offset(p,side*(w+.42)),de=offset(q,side*(w+.42));
              ae.y=min(a.y-.07,groundY(ae.x,ae.z)-.05);de.y=min(d.y-.07,groundY(de.x,de.z)-.05);
              brick.face(a,d,de,ae,[1.27,1.16,1.05],1,.19,0,0,side===1);
            }
            else if(loose){
              let a=roadVertex(p,side*w),d=roadVertex(q,side*w);
              let ae=offset(p,side*(w+.73)),de=offset(q,side*(w+.73));
              ae.y=min(a.y-.24,groundY(ae.x,ae.z)-.055);de.y=min(d.y-.24,groundY(de.x,de.z)-.055);
              brick.face(a,d,de,ae,[1.19,1.07,.88],1.2,.25,0,0,side===1);
              if(id===9||id===10){
                let u=round(s/road.step)-round(crests[id===9?0:1].at/road.step);
                if(abs(u)<=6&&u%2===0){
                  let post=roadVertex(p,side*(w+.34));post.h=p.h;
                  metal.box(post,.12,1.42,.11,rgb(0x242932),0,.41);
                  glow.box(post,.13,.31,.122,rgb(0xff7824),0,.94);
                  glow.box(post,.13,.102,.122,rgb(0xffefcb),0,.64);
                }
              }
            }
            else edge(5.72, .005,6.45,-.28,[1.42,1.35,1.22],brick,.96,.24);
          }
          let rail = wallAt(id, mid, side);
          if (rail === 1 && !inTube) {
            const dark=rgb(0x555451);
            metal.box(p, 0.105, 1.08, 0.135, dark, side * 6, 0.31, 0);
            // Reserve one otherwise unused teal swatch for zinc. Reuse
            // the packed green and blue channels as joint and rib coordinates.
            // No extra material, attributes, draw calls or triangles.
            const zinc=(x,y,X,Y,v,V)=>{
              const start=metal.c.length;
              edge(x,y,X,Y,[1/255,1,1]);
              for(let j=0;j<4;j++){
                metal.c[start+3*j+1]=j===1||j===2?1:.4;
                metal.c[start+3*j+2]=.4+.6*(j<2?v:V);
              }
            };
            zinc(5.91,.42,5.84,.51,0,.22);
            zinc(5.84,.51,5.91,.6,.22,.44);
            zinc(5.91,.6,5.84,.7,.44,.66);
            zinc(5.84,.7,5.91,.785,.66,.88);
            zinc(5.91,.785,6.05,.785,.88,1);
            if (i % 4 === 0)
              glow.box(
                p,
                0.115,
                0.074,
                0.082,
                side === 1 ? [1, 0.27, 0.075] : [1, 0.975, 0.81],
                side * 5.935,
                0.83,
                0.02
              );
          }
          if (rail === 2) {
            edge(6.13, -1.1, 6.13, 1.27, [1.55, 1.52, 1.43], brick, 0.59, 0.43);
            edge(6.13, 1.27, 6.62, 1.27, rgb(0xd2bfa1));
            edge(6.62, 1.27, 6.62, -0.55, rgb(0x877661));
          }
          if (isBridge) {
            edge(6.3, 0, 6.3, -1.5, rgb(0xa38e71));
            edge(5.5, -0.02, 6.3, -0.02, rgb(0xb4aa98));
            if (i % 7 === 0) {
                metal.box(p,1.8,60,3.6,rgb(0xb6a58d),side*4.67,-31,0);
                let post=offset(p,side*4.67);
                solid(post.x,post.z,1.15,'stone',-60,p.y-1.37);
              }
          }
        }
        if (inTube) {
          let ring = (a, j, r) =>
            offset(a, cos((j * PI) / 14) * r, 1.15 + sin((j * PI) / 14) * r * 0.73);
          for (let j = -2; j < 16; j++) {
            let u = ring(p, j, 6.44),
              v = ring(q, j, 6.44),
              w = ring(q, j + 1, 6.44),
              t = ring(p, j + 1, 6.44);
            lining.face(
              u,
              v,
              w,
              t,
              j < 1 || j >= 13 ? [1.48, 1.32, 1.09] : [0.72, 0.67, 0.58],
              0.9,
              0.38
            );
            brick.face(
              ring(p, j, 7.4),
              ring(p, j + 1, 7.4),
              ring(q, j + 1, 7.4),
              ring(q, j, 7.4),
              [1.4, 1.3, 1.25]
            );
            if (!inSpan(mid - road.step, tunnel))
              brick.face(u, t, ring(p, j + 1, 7.4), ring(p, j, 7.4), [1.68, 1.6, 1.55]);
            if (!inSpan(mid + road.step, tunnel))
              brick.face(v, w, ring(q, j + 1, 7.4), ring(q, j, 7.4), [1.68, 1.6, 1.55]);
          }
          for (let sign of [-1, 1]) {
            metal.face(
              offset(p, sign * 5.77, -0.05),
              offset(q, sign * 5.77, -0.05),
              offset(q, sign * 5.77, 0.36),
              offset(p, sign * 5.77, 0.36),
              rgb(0xcbbea5)
            );
            if (i % 3 === 0) glow.box(p, 0.2, 0.12, 1.84, [1.6, 1.03, 0.59], sign * 4, 4.66, 0);
            glow.face(
              offset(p, sign * 6.32, 1.4),
              offset(q, sign * 6.32, 1.4),
              offset(q, sign * 6.32, 1.49),
              offset(p, sign * 6.32, 1.49),
              [1.1, 0.61, 0.17]
            );
          }
        }
      }
      asphalt.mesh('asphalt', scene, 'range');
      metal.mesh('flat', scene, 'range', true);
      glow.mesh('lit', scene, 'range');
      brick.mesh('wall', scene, 'range', true);
      lining.mesh('wall', scene, 'range');
    }
  }
}
