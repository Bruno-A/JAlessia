import * as THREE from "three";
import { PAPER_HEX } from "../engraving/engraving";

/**
 * Scene dediee a l'apercu du personnage sur l'ecran de creation :
 * fond parchemin uni, un seul personnage, camera orthographique cadree serre
 * sur sa silhouette et centree dans la zone libre laissee par le panneau de
 * creation. Aucun rendu continu : l'appelant dessine a la demande (changement
 * de couleur/modele, redimensionnement).
 */

export interface FreeRect {
  /** Coordonnees en pixels CSS, origine en haut a gauche du conteneur. */
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PreviewStage {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  /** Installe le personnage (ou le retire avec `null`) ; il regarde la camera. */
  setCharacter(group: THREE.Object3D | null): void;
  /** Recalcule le cadrage pour que le personnage occupe le rectangle libre. */
  frame(rect: FreeRect, viewportWidth: number, viewportHeight: number): void;
  /** Orientation demandee par le joueur (radians, 0 = de face vers la camera). */
  setYaw(offset: number): void;
  getYaw(): number;
  /** Inclinaison avant/arriere demandee par le joueur (radians, > 0 = bascule vers l'avant). */
  setPitch(offset: number): void;
  getPitch(): number;
}

/** Meme point de vue que la camera du village (isometrique). */
const ELEVATION = Math.atan(1 / Math.SQRT2);
const AZIMUTH = Math.PI / 4;
const DISTANCE = 14;
/** Orientation du personnage : de face vers la camera (le modele regarde vers +Z). */
const CHARACTER_YAW = Math.PI / 4;
/** Part du rectangle libre occupee par la silhouette du personnage. */
const FILL = 0.82;
/** Hauteur du pivot d'inclinaison (milieu du buste) : le personnage bascule sans quitter le cadre. */
const PIVOT_Y = 0.95;

export function createPreviewStage(): PreviewStage {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);

  let character: THREE.Object3D | null = null;
  let yawOffset = 0;
  let pitchOffset = 0;
  // Ordre YXZ : l'inclinaison se fait autour de l'axe X propre du personnage, avant le lacet.
  const orientation = new THREE.Euler(0, 0, 0, "YXZ");
  const orientationQuat = new THREE.Quaternion();
  const pivot = new THREE.Vector3(0, PIVOT_Y, 0);
  const pivotMoved = new THREE.Vector3();
  const applyOrientation = () => {
    if (!character) return;
    orientation.set(pitchOffset, CHARACTER_YAW + yawOffset, 0);
    character.rotation.copy(orientation);
    // Compense la rotation pour que le pivot (0, PIVOT_Y, 0) reste fixe : le personnage
    // pivote sur lui-meme au lieu de balayer le cadre.
    orientationQuat.setFromEuler(orientation);
    pivotMoved.copy(pivot).applyQuaternion(orientationQuat);
    character.position.set(pivot.x - pivotMoved.x, pivot.y - pivotMoved.y, pivot.z - pivotMoved.z);
  };
  const center = new THREE.Vector3(0, 0.95, 0);
  const rightAxis = new THREE.Vector3();
  const upAxis = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  const placeCamera = (target: THREE.Vector3) => {
    const ce = Math.cos(ELEVATION);
    const dir = new THREE.Vector3(
      Math.cos(AZIMUTH) * ce,
      Math.sin(ELEVATION),
      Math.sin(AZIMUTH) * ce,
    );
    camera.position.copy(target).addScaledVector(dir, DISTANCE);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  };

  /** Etendue de la silhouette projetee dans le repere de la camera (axes ecran). */
  const measureSilhouette = () => {
    if (!character) return null;
    character.updateMatrixWorld(true);
    const inv = camera.matrixWorldInverse;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    character.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const attr = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
      if (!attr) return;
      for (let i = 0; i < attr.count; i += 1) {
        vertex.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
        if (vertex.x < minX) minX = vertex.x;
        if (vertex.x > maxX) maxX = vertex.x;
        if (vertex.y < minY) minY = vertex.y;
        if (vertex.y > maxY) maxY = vertex.y;
      }
    });
    if (!Number.isFinite(minX)) return null;
    return { minX, maxX, minY, maxY };
  };

  return {
    scene,
    camera,
    setCharacter(group: THREE.Object3D | null) {
      if (character) scene.remove(character);
      character = group;
      if (group) {
        group.position.set(0, 0, 0);
        group.rotation.set(0, 0, 0);
        scene.add(group);
        applyOrientation();
      }
    },
    setYaw(offset: number) {
      yawOffset = offset;
      applyOrientation();
    },
    getYaw() {
      return yawOffset;
    },
    setPitch(offset: number) {
      pitchOffset = offset;
      applyOrientation();
    },
    getPitch() {
      return pitchOffset;
    },
    frame(rect: FreeRect, viewportWidth: number, viewportHeight: number) {
      const W = Math.max(1, viewportWidth);
      const H = Math.max(1, viewportHeight);

      center.set(0, 0.95, 0);
      placeCamera(center);
      let extentX = 1.2;
      let extentY = 2.0;
      const bounds = measureSilhouette();
      if (bounds) {
        extentX = Math.max(0.01, bounds.maxX - bounds.minX);
        extentY = Math.max(0.01, bounds.maxY - bounds.minY);
        // Recale la cible sur le centre de la silhouette pour la centrer dans la zone libre.
        const offX = (bounds.minX + bounds.maxX) / 2;
        const offY = (bounds.minY + bounds.maxY) / 2;
        rightAxis.setFromMatrixColumn(camera.matrixWorld, 0);
        upAxis.setFromMatrixColumn(camera.matrixWorld, 1);
        center.addScaledVector(rightAxis, offX).addScaledVector(upAxis, offY);
        placeCamera(center);
      }

      const freeW = Math.max(40, rect.right - rect.left);
      const freeH = Math.max(40, rect.bottom - rect.top);
      // Echelle : la silhouette tient dans FILL du rectangle libre.
      const pxPerUnit = Math.min((freeW * FILL) / extentX, (freeH * FILL) / extentY);
      const viewW = W / pxPerUnit;
      const viewH = H / pxPerUnit;
      // Decale le frustum pour que le centre de la silhouette tombe au centre de la zone libre.
      const freeCx = (rect.left + rect.right) / 2;
      const freeCy = (rect.top + rect.bottom) / 2;
      camera.left = (-freeCx * viewW) / W;
      camera.right = camera.left + viewW;
      camera.top = (freeCy * viewH) / H;
      camera.bottom = camera.top - viewH;
      camera.updateProjectionMatrix();
    },
  };
}
