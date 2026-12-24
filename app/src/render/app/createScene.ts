import * as THREE from "three";

export interface SceneRig {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
}

export function createScene(): SceneRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#dfe7ee");

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a9aa8, 1.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.set(6, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera as THREE.OrthographicCamera;
  cam.left = -8;
  cam.right = 8;
  cam.top = 8;
  cam.bottom = -8;
  cam.near = 0.5;
  cam.far = 40;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  return { scene, sun };
}
