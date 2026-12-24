import * as THREE from "three";
import { tileToWorld, type GridState } from "../../simulation/grid";

export interface TileField {
  group: THREE.Group;
  pickables: THREE.Object3D[];
}

/** Instancie une tuile GLB par case de la grille (clone de modele, aucun cout de dessin partage). */
export function createTileField(template: THREE.Object3D, state: GridState): TileField {
  const group = new THREE.Group();
  group.name = "tiles";
  const pickables: THREE.Object3D[] = [];
  const half = state.size / 2;

  for (let x = -half; x < half; x += 1) {
    for (let z = -half; z < half; z += 1) {
      const tile = template.clone(true);
      const world = tileToWorld({ x, z });
      tile.position.set(world.x, 0, world.z);
      tile.traverse((obj) => {
        obj.userData.tile = { x, z };
      });
      group.add(tile);
      pickables.push(tile);
    }
  }

  return { group, pickables };
}
