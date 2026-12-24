import * as THREE from "three";
import { tileToWorld, type GridState } from "../../simulation/grid";

/** Place les props de l'etat de simulation a partir d'un modele GLB par type. */
export function createPropLayer(
  templates: Record<string, THREE.Object3D>,
  state: GridState,
): THREE.Group {
  const group = new THREE.Group();
  group.name = "props";

  for (const prop of state.props) {
    const template = templates[prop.kind];
    if (!template) continue;
    const object = template.clone(true);
    const world = tileToWorld(prop.tile);
    object.position.set(world.x, 0.12, world.z);
    object.name = prop.id;
    group.add(object);
  }

  return group;
}
