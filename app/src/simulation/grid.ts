/**
 * Etat de simulation de la grille : source de verite des regles.
 * Aucun objet Three.js ici.
 */

export interface TileCoord {
  x: number;
  z: number;
}

export interface PlacedProp {
  id: string;
  kind: string;
  tile: TileCoord;
}

export interface GridState {
  size: number;
  props: PlacedProp[];
  selected: TileCoord | null;
}

export const TILE_SIZE = 1;

export function tileKey(coord: TileCoord): string {
  return `${coord.x}:${coord.z}`;
}

export function createGridState(size: number): GridState {
  return { size, props: [], selected: null };
}

export function isInside(state: GridState, coord: TileCoord): boolean {
  const half = state.size / 2;
  return coord.x >= -half && coord.x < half && coord.z >= -half && coord.z < half;
}

/** Convertit une coordonnee de tuile (entiers) en position monde du centre de la tuile. */
export function tileToWorld(coord: TileCoord): { x: number; z: number } {
  return { x: coord.x * TILE_SIZE, z: coord.z * TILE_SIZE };
}

export function selectTile(state: GridState, coord: TileCoord): boolean {
  if (!isInside(state, coord)) return false;
  state.selected = { x: coord.x, z: coord.z };
  return true;
}

export function addProp(state: GridState, kind: string, tile: TileCoord): PlacedProp | null {
  if (!isInside(state, tile)) return null;
  const prop: PlacedProp = { id: `${kind}-${state.props.length}`, kind, tile: { ...tile } };
  state.props.push(prop);
  return prop;
}
