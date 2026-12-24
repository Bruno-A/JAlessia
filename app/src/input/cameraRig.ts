import * as THREE from "three";

/**
 * Camera orthographique isometrique avec rotation par paliers de 90 deg et zoom.
 * Suit une cible au sol avec lissage.
 */

export interface CameraRig {
  camera: THREE.OrthographicCamera;
  setViewport(width: number, height: number): void;
  follow(x: number, y: number, z: number, immediate?: boolean): void;
  rotate(dir: 1 | -1): void;
  zoomBy(factor: number): void;
  setZoom(factor: number): void;
  setAutoRotate(enabled: boolean): void;
  setAzimuth(angle: number): void;
  update(dt: number): void;
  azimuth(): number;
  /** Direction au sol « haut de l'ecran » (pour les commandes clavier). */
  groundForward(): { x: number; z: number };
  groundRight(): { x: number; z: number };
}

const ELEVATION = Math.atan(1 / Math.SQRT2);
const DISTANCE = 46;

export function createCameraRig(initialTarget = new THREE.Vector3(0, 0.8, 2)): CameraRig {
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);
  let width = 1280;
  let height = 720;
  let aspect = width / height;
  let zoomFactor = 1;
  let autoRotate = false;
  let angleCurrent = Math.PI / 4;
  let angleTarget = Math.PI / 4;
  const target = initialTarget.clone();
  const desired = initialTarget.clone();
  let yOffset = 0.9;

  const updateFrustum = () => {
    const base = aspect < 0.85 ? 23 : aspect < 1.25 ? 19 : 16;
    const viewHeight = base * zoomFactor;
    const halfHeight = viewHeight / 2;
    const halfWidth = halfHeight * aspect;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  };

  const placeCamera = () => {
    const ce = Math.cos(ELEVATION);
    const dir = new THREE.Vector3(Math.cos(angleCurrent) * ce, Math.sin(ELEVATION), Math.sin(angleCurrent) * ce);
    camera.position.copy(target).addScaledVector(dir, DISTANCE);
    camera.lookAt(target);
  };

  updateFrustum();
  placeCamera();

  return {
    camera,
    setViewport(w: number, h: number) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      aspect = width / height;
      updateFrustum();
    },
    follow(x: number, y: number, z: number, immediate = false) {
      desired.set(
        Math.max(-24, Math.min(24, x)),
        0,
        Math.max(-35.5, Math.min(16, z)),
      );
      yOffset = y + 0.85;
      if (immediate) {
        target.set(desired.x, yOffset, desired.z);
      }
    },
    rotate(dir: 1 | -1) {
      angleTarget += (dir * Math.PI) / 2;
    },
    zoomBy(factor: number) {
      zoomFactor = Math.max(0.62, Math.min(1.55, zoomFactor * factor));
      updateFrustum();
    },
    setZoom(factor: number) {
      zoomFactor = Math.max(0.62, Math.min(1.55, factor));
      updateFrustum();
    },
    setAutoRotate(enabled: boolean) {
      autoRotate = enabled;
    },
    setAzimuth(angle: number) {
      angleCurrent = angle;
      angleTarget = angle;
      placeCamera();
    },
    update(dt: number) {
      if (autoRotate) angleTarget += dt * 0.35;
      const k = 1 - Math.exp(-dt * 7);
      angleCurrent += (angleTarget - angleCurrent) * (1 - Math.exp(-dt * 9));
      target.x += (desired.x - target.x) * k;
      target.z += (desired.z - target.z) * k;
      target.y += (yOffset - target.y) * k;
      placeCamera();
    },
    azimuth() {
      return angleCurrent;
    },
    groundForward() {
      return { x: -Math.cos(angleCurrent), z: -Math.sin(angleCurrent) };
    },
    groundRight() {
      return { x: Math.sin(angleCurrent), z: -Math.cos(angleCurrent) };
    },
  };
}
