import * as THREE from "three";
import { CAMERA_BOUNDS } from "../simulation/worldData";

/**
 * Camera orthographique isometrique avec rotation par paliers de 90 deg et zoom.
 * Suit une cible au sol avec lissage, et accepte un decalage temporaire (pan) :
 * le fond se deplace pendant le geste, le personnage ne bouge pas dans le monde ;
 * au relachement, la vue revient sur le personnage.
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
  zoom(): number;
  /** Direction au sol « haut de l'ecran » (pour les commandes clavier). */
  groundForward(): { x: number; z: number };
  groundRight(): { x: number; z: number };
  /** Decale la vue de (dx, dy) pixels ecran par rapport au personnage (glisser le fond). */
  panByPixels(dx: number, dy: number): void;
  /** Relache le fond : la camera revient doucement sur le personnage. */
  releasePan(): void;
  /** Decalage courant de la vue par rapport au personnage, en unites monde. */
  panX(): number;
  panZ(): number;
  /** Limites du decalage du fond dans les axes ecran courants (unites monde). */
  panLimit(): { up: number; right: number };
  /** Composantes du decalage courant dans les axes ecran (unites monde). */
  panAxes(): { up: number; right: number };
  panning(): boolean;
  /** Cible courante et cible visee de la camera (unites monde). */
  targetX(): number;
  targetZ(): number;
  desiredX(): number;
  desiredZ(): number;
}

const ELEVATION = Math.atan(1 / Math.SQRT2);
const SIN_ELEVATION = Math.sin(ELEVATION);
const DISTANCE = 46;
/**
 * Part du demi-cadre conservee au personnage : pendant le glisse, la vue peut
 * s'ecarter de lui jusqu'a 72 % du demi-cadre visible dans chaque axe ecran
 * (72 % de la demi-hauteur au sol vers le haut/bas, 72 % de la demi-largeur
 * vers les cotes) ; le personnage reste donc toujours a l'ecran.
 */
export const PAN_KEEP_VISIBLE = 0.72;

export function createCameraRig(initialTarget = new THREE.Vector3(0, 0.8, 2)): CameraRig {
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 140);
  let width = 1280;
  let height = 720;
  let aspect = width / height;
  let baseHeight = 16;
  let zoomFactor = 1;
  let autoRotate = false;
  let angleCurrent = Math.PI / 4;
  let angleTarget = Math.PI / 4;
  const target = initialTarget.clone();
  const desired = initialTarget.clone();
  let yOffset = 0.9;
  // Point suivi au sol (position du personnage, bornee) et decalage temporaire du fond.
  let followX = initialTarget.x;
  let followZ = initialTarget.z;
  let panX = 0;
  let panZ = 0;
  let isPanning = false;

  const updateFrustum = () => {
    baseHeight = aspect < 0.85 ? 23 : aspect < 1.25 ? 19 : 16;
    const viewHeight = baseHeight * zoomFactor;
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

  /** Axes ecran courants et limites du decalage (ellipse : 72 % du demi-cadre dans chaque axe). */
  const panFrame = () => {
    const halfHeight = (baseHeight * zoomFactor) / 2;
    const halfWidth = halfHeight * aspect;
    const groundHalfV = halfHeight / SIN_ELEVATION;
    return {
      rightX: Math.sin(angleCurrent),
      rightZ: -Math.cos(angleCurrent),
      upX: -Math.cos(angleCurrent),
      upZ: -Math.sin(angleCurrent),
      maxUp: PAN_KEEP_VISIBLE * groundHalfV,
      maxRight: PAN_KEEP_VISIBLE * halfWidth,
    };
  };
  const panLimit = () => {
    const f = panFrame();
    return { up: f.maxUp, right: f.maxRight };
  };
  const panAxes = () => {
    const f = panFrame();
    return { up: panX * f.upX + panZ * f.upZ, right: panX * f.rightX + panZ * f.rightZ };
  };

  const updateDesired = () => {
    desired.set(followX + panX, 0, followZ + panZ);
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
      followX = Math.max(CAMERA_BOUNDS.minX, Math.min(CAMERA_BOUNDS.maxX, x));
      followZ = Math.max(CAMERA_BOUNDS.minZ, Math.min(CAMERA_BOUNDS.maxZ, z));
      yOffset = y + 0.85;
      if (immediate) {
        panX = 0;
        panZ = 0;
        isPanning = false;
        updateDesired();
        target.set(desired.x, yOffset, desired.z);
      } else {
        updateDesired();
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
      // Pendant le glisse, la camera suit la main presque immediatement ; au relachement, retour doux.
      const k = 1 - Math.exp(-dt * (isPanning ? 26 : 7));
      angleCurrent += (angleTarget - angleCurrent) * (1 - Math.exp(-dt * 9));
      updateDesired();
      target.x += (desired.x - target.x) * k;
      target.z += (desired.z - target.z) * k;
      target.y += (yOffset - target.y) * k;
      placeCamera();
    },
    azimuth() {
      return angleCurrent;
    },
    zoom() {
      return zoomFactor;
    },
    groundForward() {
      return { x: -Math.cos(angleCurrent), z: -Math.sin(angleCurrent) };
    },
    groundRight() {
      return { x: Math.sin(angleCurrent), z: -Math.cos(angleCurrent) };
    },
    panByPixels(dx: number, dy: number) {
      if (dx === 0 && dy === 0) return;
      const pixelsPerUnit = height / (baseHeight * zoomFactor);
      const f = panFrame();
      // Le contenu suit le doigt/la souris : la camera part a l'oppose en horizontal
      // et vers le haut de l'ecran quand on tire vers le bas.
      const moveX = (-dx * f.rightX + (dy / SIN_ELEVATION) * f.upX) / pixelsPerUnit;
      const moveZ = (-dx * f.rightZ + (dy / SIN_ELEVATION) * f.upZ) / pixelsPerUnit;
      panX += moveX;
      panZ += moveZ;
      // Bornage sur l'ellipse du cadre : 72 % dans chaque axe, jamais plus.
      const a = panX * f.upX + panZ * f.upZ;
      const b = panX * f.rightX + panZ * f.rightZ;
      const q = Math.hypot(a / f.maxUp, b / f.maxRight);
      if (q > 1) {
        const na = a / q;
        const nb = b / q;
        panX = na * f.upX + nb * f.rightX;
        panZ = na * f.upZ + nb * f.rightZ;
      }
      isPanning = true;
      updateDesired();
    },
    releasePan() {
      panX = 0;
      panZ = 0;
      isPanning = false;
      updateDesired();
    },
    panX: () => panX,
    panZ: () => panZ,
    panLimit,
    panAxes,
    panning: () => isPanning,
    targetX: () => target.x,
    targetZ: () => target.z,
    desiredX: () => desired.x,
    desiredZ: () => desired.z,
  };
}
