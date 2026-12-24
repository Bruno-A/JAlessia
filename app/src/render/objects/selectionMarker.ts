import * as THREE from "three";
import { tileToWorld, type TileCoord } from "../../simulation/grid";

const TILE_TOP_Y = 0.135;

export function createSelectionMarker(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(0.94, 0.94);
  const material = new THREE.MeshBasicMaterial({
    color: "#ffd166",
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const marker = new THREE.Mesh(geometry, material);
  marker.rotation.x = -Math.PI / 2;
  marker.renderOrder = 2;
  marker.visible = false;
  marker.name = "selection-marker";
  return marker;
}

export function moveSelectionMarker(marker: THREE.Mesh, coord: TileCoord | null): void {
  if (!coord) {
    marker.visible = false;
    return;
  }
  const world = tileToWorld(coord);
  marker.position.set(world.x, TILE_TOP_Y, world.z);
  marker.visible = true;
}
