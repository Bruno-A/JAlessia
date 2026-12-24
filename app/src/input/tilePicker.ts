import * as THREE from "three";
import type { TileCoord } from "../simulation/grid";

/** Selection d'une tuile au clic via Raycaster. Retourne une fonction de nettoyage. */
export function createTilePicker(
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  pickables: THREE.Object3D[],
  onPick: (tile: TileCoord) => void,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, true);
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node && !node.userData.tile) node = node.parent;
      if (node) {
        const tile = node.userData.tile as TileCoord;
        onPick({ x: tile.x, z: tile.z });
        break;
      }
    }
  };

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);
  return () => renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
}
