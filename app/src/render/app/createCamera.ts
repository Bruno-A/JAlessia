import * as THREE from "three";

/**
 * Camera orthographique isometrique : position cible + (d, d, d) * distance,
 * soit azimut 45 deg et elevation 35,264 deg (isometrie vraie).
 */
export interface IsoCameraController {
  camera: THREE.OrthographicCamera;
  fit(width: number, height: number): void;
}

export const ISO_DIRECTION = new THREE.Vector3(1, 1, 1).normalize();

export function createIsometricCamera(
  target: THREE.Vector3,
  viewHeight: number,
  distance = 24,
): IsoCameraController {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.copy(target).addScaledVector(ISO_DIRECTION, distance);
  camera.lookAt(target);

  const fit = (width: number, height: number) => {
    const aspect = Math.max(width / Math.max(height, 1), 0.01);
    let halfHeight = viewHeight / 2;
    let halfWidth = halfHeight * aspect;
    if (halfWidth < halfHeight) {
      // Vue portrait : on elargit le frustum pour garder la grille entiere.
      halfWidth = halfHeight;
      halfHeight = halfWidth / aspect;
    }
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  };

  return { camera, fit };
}
