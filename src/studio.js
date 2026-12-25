import * as T from 'three';

// A neutral studio HDR panorama with rectangular softboxes. Retain linear
// intensities above 1 so metal edges reflect the key light at grazing angles.
function studio() {
  const w = 256,
    h = 128,
    d = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let a = (i / w - 0.5) * 2 * Math.PI,
        e = (j / h - 0.5) * Math.PI;
      let x = Math.cos(a) * Math.cos(e),
        y = Math.sin(e);
      let soft = (u, v, p, q) => Math.exp(-Math.pow((a - u) / p, 8) - Math.pow((e - v) / q, 8));
      let energy =
        0.08 +
        0.11 * (y + 1) +
        0.16 * Math.max(0, x) +
        0.5 * Math.max(0, y) +
        4.9 * soft(2.38, 0.65, 0.61, 0.37) +
        2.9 * soft(-0.45, 0.46, 0.27, 0.62) +
        2.7 * soft(0.47, 0.38, 0.12, 0.66) +
        2.6 * soft(1.86, -0.22, 0.27, 0.48) +
        1.6 * soft(-1.7, -0.14, 0.41, 0.25) +
        1.6 * soft(1.25, 1.14, 1.9, 0.16);
      d.set([energy * 0.96, energy, energy * 1.02, 1], (j * w + i) * 4);
    }
  let env = new T.DataTexture(d, w, h, T.RGBAFormat, T.FloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;

  return env;
}

export function lightStudio(scene, renderer) {
  scene.environment = studio();
  scene.environmentIntensity = 0.74;
  scene.background.setHex(0xf2f4f5);
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(new T.HemisphereLight(0xf8fbff, 0xc9d2de, 0.58));
  const key = new T.DirectionalLight(0xfff8f1, 2.38);
  key.position.set(-5, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.00022;
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 3;
  key.shadow.intensity = 0.68;
  const rim = new T.DirectionalLight(0xe1ecff, 1.14);
  rim.position.set(4, 3, -5);
  scene.add(key, rim);
  // A diffuse footprint under the base avoids sharp projected silhouettes
  // of the upper boards on the grid. Remove it in isolated component views.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  for (const [blur, alpha] of [
    [18, 0.23],
    [8, 0.18],
  ]) {
    ctx.filter = 'blur(' + blur + 'px)';
    ctx.fillStyle = 'rgba(20,31,46,' + alpha + ')';
    ctx.fillRect(55, 57, 146, 142);
  }
  const footprint = new T.CanvasTexture(canvas);
  footprint.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(
    new T.PlaneGeometry(5.95, 4.5),
    new T.MeshBasicMaterial({ map: footprint, transparent: true, depthWrite: false, toneMapped: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.66;
  scene.add(floor);
  let lastView;
  function update(vehicle, moved, isolated, housing) {
    floor.visible = !isolated;
    floor.position.x = vehicle ? 0 : housing.position.x;
    floor.position.z = vehicle ? 0 : housing.position.z;
    floor.scale.set(vehicle ? 2.35 : 1, vehicle ? 1.25 : 1, 1);
    if (lastView !== vehicle) {
      const r = vehicle ? 8 : 4.4;
      Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.3, far: 21 });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.normalBias = vehicle ? 0.016 : 0.006;
      lastView = vehicle;
      moved = true;
    }
    if (moved) renderer.shadowMap.needsUpdate = true;
  }
  return {
    floor,
    update,
    dispose() {
      footprint.dispose();
      scene.environment.dispose();
      key.shadow.dispose();
    },
  };
}
