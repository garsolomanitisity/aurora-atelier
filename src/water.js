'use strict';
// The distant headlands and boats are the useful targets for water reflections.
// Use an oblique near plane at the ocean surface to clip submerged triangles.
// The previous matrix stays paired with its texture between camera updates.
const seaView = new T.PerspectiveCamera(71, 2, 0.8, 5250);
const previousSea = { p: V(1e6), forward: V(), time: -10 };
let waterRT,
  waterOn = null;
function reflectCoast(c) {
  common.seaStrength.value = 0;
  if (!(waterOn ?? quality >= 2) || common.uTunnel.value > 0.61 || camera.position.y < 1.5) return;
  const view = camera.getWorldDirection(V());
  let p = camera.position;
  // Avoid all reflection draws when the camera faces inland, or from the
  // valleys where the water is hidden by the near mountain ridge.
  if ((p.x < -115 && view.x < 0.79) || p.x < -284 || view.x < -0.73) return;
  let width = quality < 2 ? 448 : quality === 2 ? 608 : 800;
  if (!waterRT) {
    waterRT = new T.WebGLRenderTarget(width, width / 2, { depthBuffer: true });
    common.seaImage.value = waterRT.texture;
    seaView.layers.set(3);
  }
  let rec = previousSea;
  common.seaStrength.value = 0.55;
  if (
    waterRT.width === width &&
    rec.p.distanceToSquared(p) < 36 &&
    rec.forward.dot(view) > 0.993 &&
    simTime - rec.time < 0.24 &&
    simTime >= rec.time
  )
    return;
  rec.p.copy(p);
  rec.forward.copy(view);
  rec.time = simTime;
  if (waterRT.width !== width) waterRT.setSize(width, width / 2);
  const eye = seaView;
  eye.position.copy(p);
  eye.position.y *= -1;
  eye.aspect = max(1.17, camera.aspect * 1.05);
  eye.fov = camera.fov + 11;
  eye.lookAt(eye.position.clone().add(V(view.x, -view.y, view.z)));
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  let clip = new T.Vector4(0, 1, 0, -0.01).applyMatrix4(eye.matrixWorld.clone().transpose());
  let q = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(
    eye.projectionMatrixInverse
  );
  let factor = clip.dot(q);
  if (factor < 0.0001) {
    rec.time = -1;
    common.seaStrength.value = 0;
    return;
  }
  clip.multiplyScalar(2 / factor);
  let m = eye.projectionMatrix.elements;
  m[2] = clip.x;
  m[6] = clip.y;
  m[10] = clip.z + 1;
  m[14] = clip.w;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  common.seaMatrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  renderer.setRenderTarget(waterRT);
  renderer.setClearColor(0, 0);
  renderer.render(scene, eye);
  renderer.setClearColor(0xc8c2c0, 1);
  renderer.setRenderTarget(null);
}
