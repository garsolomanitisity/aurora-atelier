'use strict';
// World-space static meshes have identity transforms. Multi-draw can share
// the submission without forcing distant tiles to use a near tile's LOD.
// The normal individual-mesh path is kept for browsers without the extension.
let clustered = false;
function groupWorld() {
  if (!gl.getExtension('WEBGL_multi_draw')) return;
  const terrain = new Map(groundLOD.map((t) => [t.mesh, t]));
  const records = new Map(chunks.map((b) => [b.mesh, b]));
  const packs = new Map();
  let replace = new Set();
  for (let mesh of scene.children) {
    if (
      !mesh.isMesh ||
      mesh.geometry.isInstancedBufferGeometry ||
      mesh.layers.isEnabled(3) ||
      mesh.rotation.x !== 0 ||
      (!records.has(mesh) && mesh.material !== mats.land)
    )
      continue;
    let m = mesh.material,
      cast = mesh.layers.isEnabled(1);
    let key = m.id * 2 + (cast ? 1 : 0),
      tile = terrain.get(mesh);
    let list = packs.get(key);
    if (!list) packs.set(key, (list = []));
    let elements = [mesh.geometry];
    if (tile) elements.push(tile.far,tile.mid);
    let nv = 0,
      ni = 0;
    for (let g of elements) {
      nv += g.attributes.position.count;
      ni += g.index.count;
    }
    let pack = list[list.length - 1];
    if (!pack || nv + pack.nv > 64600) {
      pack = { m, cast, order: mesh.renderOrder, entries: [], nv: 0, ni: 0, count: 0 };
      list.push(pack);
    }
    pack.entries.push({ mesh, elements, record: records.get(mesh), tile });
    pack.nv += nv;
    pack.ni += ni;
    pack.count += elements.length;
  }
  for (let list of packs.values()) {
    for (let group of list) {
      let batch = new T.BatchedMesh(group.count, group.nv, group.ni, group.m);
      batch.frustumCulled = false;
      batch.sortObjects = false;
      batch.renderOrder = group.order;
      batch.matrixAutoUpdate = false;
      batch.matrixWorldAutoUpdate = false;
      scene.add(batch);
      if (group.cast) {
        batch.layers.enable(1);
        batch.userData.base = group.m;
        casters.push(batch);
      }
      for (let { mesh, elements, record, tile } of group.entries) {
        let id = batch.addGeometry(elements[0]);
        if (record) {
          record.batch = batch;
          record.handle = id;
          record.mesh = null;
        }
        if (tile) {
          tile.batch = batch;
          tile.near = id;
          tile.far = batch.addGeometry(elements[1]);
          tile.mid=batch.addGeometry(elements[2]);
          batch.setVisibleAt(tile.mid,false);
          tile.mesh = null;
          batch.setVisibleAt(tile.far, false);
        }
        replace.add(mesh);
        scene.remove(mesh);
      }
      if(group.m===mats.land&&packingMode()>0)foldTerrain(batch,group.entries);
    }
  }
  casters = casters.filter((o) => !replace.has(o));
  clustered = true;
}
