import * as THREE from "three";
import { engravingShared } from "../engraving/engraving";
import {
  EXPLORE_RADIUS,
  EXPLORE_STEP,
  MASK_H,
  MASK_SIZE_X,
  MASK_SIZE_Z,
  MASK_W,
  MASK_X0,
  MASK_Z0,
  REVEAL_ZONES,
  gridAt,
  paintCircle,
  type RevealZoneId,
} from "../../simulation/exploration";

/**
 * Masque d'exploration affiche par le shader (brume de papier) :
 *  - canal R : terrain deja explore (vu de pres autour du personnage) ;
 *  - canal G : terrain connu sans y etre alle (parchemin, repliques de PNJ).
 *
 * Une seule petite texture RG8 (100x90, ~18 Ko) partagee par tous les materiaux
 * graves ; elle n'est re-encodee et renvoyee au GPU que lorsqu'une case change.
 * Aucun calcul par image en dehors d'un test de distance quand le personnage marche.
 */
export interface ViewMask {
  /** Installe la grille exploree et les zones deja revelees, puis marque le disque du personnage. */
  load(explored: Uint8Array, flags: Record<string, number>, x: number, z: number): void;
  /** Marque le terrain vu autour du personnage ; true si de nouvelles cases ont ete explorees. */
  explore(x: number, z: number): boolean;
  /** Peint une zone connue ; true si elle a ete ajoutee au masque. */
  reveal(id: RevealZoneId): boolean;
  exploredGrid(): Uint8Array;
  /** Grille des zones connues sans y etre alle (pour la carte illustree). */
  knownGrid(): Uint8Array;
  exploredAt(x: number, z: number): boolean;
  knownAt(x: number, z: number): boolean;
  /** Nombre d'envois de la texture au GPU (diagnostic). */
  uploads(): number;
}

export function createViewMask(): ViewMask {
  const explored = new Uint8Array(MASK_W * MASK_H);
  const known = new Uint8Array(MASK_W * MASK_H);
  const texData = new Uint8Array(MASK_W * MASK_H * 2);
  const texture = new THREE.DataTexture(texData, MASK_W, MASK_H, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  engravingShared.uMask.value = texture;
  engravingShared.uMaskRect.value.set(MASK_X0, MASK_Z0, MASK_SIZE_X, MASK_SIZE_Z);

  let uploadCount = 0;
  let lastX = Number.NaN;
  let lastZ = Number.NaN;

  const sync = (): void => {
    for (let i = 0; i < explored.length; i += 1) {
      texData[i * 2] = explored[i];
      texData[i * 2 + 1] = known[i];
    }
    texture.needsUpdate = true;
    uploadCount += 1;
  };

  return {
    load(exploredGrid, flags, x, z) {
      explored.set(exploredGrid);
      known.fill(0);
      for (const zone of Object.values(REVEAL_ZONES)) {
        if (flags[zone.flag]) paintCircle(known, zone.x, zone.z, zone.r);
      }
      paintCircle(explored, x, z, EXPLORE_RADIUS);
      lastX = x;
      lastZ = z;
      sync();
    },
    explore(x, z) {
      const dx = x - lastX;
      const dz = z - lastZ;
      if (dx * dx + dz * dz < EXPLORE_STEP * EXPLORE_STEP) return false;
      lastX = x;
      lastZ = z;
      const changed = paintCircle(explored, x, z, EXPLORE_RADIUS);
      if (changed === 0) return false;
      sync();
      return true;
    },
    reveal(id) {
      const zone = REVEAL_ZONES[id];
      const changed = paintCircle(known, zone.x, zone.z, zone.r);
      if (changed === 0) return false;
      sync();
      return true;
    },
    exploredGrid: () => explored,
    knownGrid: () => known,
    exploredAt: (x, z) => gridAt(explored, x, z),
    knownAt: (x, z) => gridAt(known, x, z),
    uploads: () => uploadCount,
  };
}
