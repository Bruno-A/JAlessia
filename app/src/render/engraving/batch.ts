import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { createEngravingMaterial, getOutlineMaterial, type EngravingMaterialOptions } from "./engraving";

/**
 * Lot statique grave : fusionne toutes les pieces ajoutees en un seul mesh (couleur et tonalite
 * portees par sommets) + un seul mesh d'enveloppe pour les contours a l'encre.
 * Reduit fortement le nombre de draw calls d'un decor entier.
 */

export interface BatchPartOptions {
  toneShift?: number;
  seed?: number;
  /** false : pas de contour a l'encre pour cette piece (decalques au sol, eau, etc.). */
  outline?: boolean;
}

export class EngravingBatch {
  private surfaces: THREE.BufferGeometry[] = [];
  private hullSources: THREE.BufferGeometry[] = [];

  add(
    geometry: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    tint: THREE.ColorRepresentation,
    options: BatchPartOptions = {},
  ): void {
    const color = new THREE.Color(tint);
    const source = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    source.applyMatrix4(matrix);
    if (source.getAttribute("uv")) source.deleteAttribute("uv");
    if (source.getAttribute("color")) source.deleteAttribute("color");

    const count = source.getAttribute("position").count;
    const tintArr = new Float32Array(count * 3);
    const toneArr = new Float32Array(count);
    const seedArr = new Float32Array(count);
    const tone = options.toneShift ?? 0;
    const seed = options.seed ?? 0;
    for (let i = 0; i < count; i += 1) {
      tintArr[i * 3] = color.r;
      tintArr[i * 3 + 1] = color.g;
      tintArr[i * 3 + 2] = color.b;
      toneArr[i] = tone;
      seedArr[i] = seed;
    }
    source.setAttribute("aTint", new THREE.BufferAttribute(tintArr, 3));
    source.setAttribute("aTone", new THREE.BufferAttribute(toneArr, 1));
    source.setAttribute("aSeed", new THREE.BufferAttribute(seedArr, 1));
    this.surfaces.push(source);

    if (options.outline !== false) {
      const hull = new THREE.BufferGeometry();
      const pos = source.getAttribute("position") as THREE.BufferAttribute;
      hull.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos.array as ArrayLike<number>), 3));
      this.hullSources.push(hull);
    }
  }

  /** Construit le groupe (mesh grave + contour). */
  build(materialOptions: EngravingMaterialOptions & { outlineThickness?: number } = {}): THREE.Group {
    const group = new THREE.Group();
    group.name = "engraving-batch";

    if (this.surfaces.length > 0) {
      const merged = mergeGeometries(this.surfaces, false);
      if (!merged) throw new Error("Fusion de la geometrie gravee impossible");
      merged.computeBoundingSphere();
      const material = createEngravingMaterial({
        ...materialOptions,
        tint: "#000000",
        toneShift: 0,
        seed: 0,
      });
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = "engraved-static";
      mesh.frustumCulled = false;
      group.add(mesh);
    }

    if (this.hullSources.length > 0) {
      const mergedHull = mergeGeometries(this.hullSources, false);
      if (mergedHull) {
        const welded = mergeVertices(mergedHull, 0.002);
        welded.computeVertexNormals();
        welded.computeBoundingSphere();
        const hullMesh = new THREE.Mesh(welded, getOutlineMaterial(materialOptions.outlineThickness ?? 0.032));
        hullMesh.name = "engraved-static-outline";
        hullMesh.frustumCulled = false;
        hullMesh.userData.isOutline = true;
        group.add(hullMesh);
      }
    }

    this.surfaces = [];
    this.hullSources = [];
    return group;
  }
}

// --- Helpers de matrices -------------------------------------------------------------

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();

/** Matrice de transformation : position, rotation (radians, ordre YXZ), echelle. */
export function xform(
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  _pos.set(x, y, z);
  _scl.set(sx, sy, sz);
  _euler.set(rx, ry, rz, "YXZ");
  _quat.setFromEuler(_euler);
  return new THREE.Matrix4().compose(_pos, _quat, _scl);
}
