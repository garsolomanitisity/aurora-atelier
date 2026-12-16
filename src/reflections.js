'use strict';
// Rolling four-face reflection probe. The two polar caps use the sky and ground
// analytically, so the repeating cost is at most one low-res perspective per update.
const probeMat = U(null),
  probeWeight = U(0),
  probeCamera = new T.PerspectiveCamera(90, 1, 0.35, 86);
const faces = [4, 0, 5, 1],
  axes = [V(1), V(-1), V(0, 1), V(0, -1), V(0, 0, 1), V(0, 0, -1)];
let nextFace = 0, probePartial=false,
  probe,
  probePos = V(1e6),
  probeOn = true;
function sizeProbe(q) {
  const size=q===3?256:q===2?192:128;
  if(probe?.width===size)return;
  if(probe)probe.dispose();
  probe = new T.WebGLCubeRenderTarget(size, { generateMipmaps: false, minFilter: T.LinearFilter });
  probeMat.value = probe.texture;
  probeWeight.value=0;
  probePos.x=1e6;nextFace=0;
}
function initProbe() {
  sizeProbe(quality);
  probeCamera.up.set(0, -1, 0);
  common.uProbe = probeMat;
  common.uProbeWeight = probeWeight;
  // The probe only sees static scenery.
  scene.traverse((obj) => {
    if (obj.isMesh) obj.layers.enable(2);
  });
  probeCamera.layers.set(2);
}
function updateProbe(c) {
  if (!quality || !probeOn) {
    probeWeight.value = 0;
    return;
  }
  let distance = probePos.distanceToSquared(c),
    jump = distance > 22 ** 2;
  if (!jump && !(wantsPrint&&(probePartial||distance>.003)) && distance < (quality === 1 ? 1.6 : 0.57) ** 2) return;
  probePos.copy(c);
  probeCamera.position.set(c.x, c.y + 1.31, c.z);
  let saved = scene.background;
  scene.background = new T.Color(0xb8c6d6);
  probePartial=!jump&&!wantsPrint;
  for (let i = 0; i < (probePartial ? 1 : 4); i++) {
    let face = faces[nextFace++ % 4];
    probeCamera.lookAt(probeCamera.position.clone().add(axes[face]));
    renderer.setRenderTarget(probe, face);
    renderer.render(scene, probeCamera);
  }
  renderer.setRenderTarget(null);
  scene.background = saved;
  probeWeight.value = 1;
}
