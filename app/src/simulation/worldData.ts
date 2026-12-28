/**
 * Description du monde du MVP (tranche verticale) : Vicus Kitsune + le Bois du Grand Renard.
 * Source unique de verite pour les positions, collisions et zones jouables.
 * Aucun objet Three.js ici.
 */

import {
  WALL, WALL_WARM, WALL_SAND, WALL_PEACH, ROOF_CORAL, ROOF_PEACH, ROOF_PEACH_LIGHT, ROOF_ROSE, ROOF_MINT, TORII_RED, LEAF, PINE,
  BLOSSOM, SACRED_LEAF, ROCK, ROCK_LIGHT, ROCK_DARK, MOUNTAIN_1, MOUNTAIN_2, MOUNTAIN_3, MOUNTAIN_4, FUR_ROUX, FUR_AMBRE,
  FUR_CREAM, FUR_GREYLILAC, FUR_APRICOT, FUR_ARGENTE, ROBE_INDIGO, ROBE_MOUSSE, ROBE_ROSE, ROBE_TEAL, ROBE_PEACH, ROBE_TANGERINE, ROBE_PRUNE,
  SASH_GOLD, SASH_CREAM, SASH_SAND, SASH_ROSE,
} from "../palette";

export interface Vec2 {
  x: number;
  z: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  kind: string;
}

export interface RectCollider {
  x: number;
  z: number;
  hw: number;
  hd: number;
  kind: string;
}

// --- Riviere et pont ----------------------------------------------------------------

export const RIVER_HALF_WIDTH = 2.0;

/** Ligne centrale de la riviere (z en fonction de x). */
export function riverZ(x: number): number {
  return -14.5 + Math.sin(x * 0.1) * 1.0;
}

export const BRIDGE = {
  x: 4,
  halfWidth: 1.15,
  /** Demi-longueur du tablier de part et d'autre de la ligne centrale de la riviere. */
  halfLength: 3.3,
  archHeight: 0.55,
};

export function inRiver(x: number, z: number): boolean {
  return Math.abs(z - riverZ(x)) < RIVER_HALF_WIDTH;
}

export function onBridge(x: number, z: number): boolean {
  return Math.abs(x - BRIDGE.x) <= BRIDGE.halfWidth && Math.abs(z - riverZ(x)) <= BRIDGE.halfLength + 0.2;
}

/** Hauteur du sol (pont en arche, plateau du sanctuaire). */
export function groundHeight(x: number, z: number): number {
  let h = 0;
  if (onBridge(x, z)) {
    const t = (z - riverZ(x)) / (BRIDGE.halfLength + 0.2);
    h = Math.max(h, BRIDGE.archHeight * Math.max(0, 1 - t * t));
  }
  if (inSanctuaryPlatform(x, z)) h = Math.max(h, SANCTUARY_PLATFORM.height);
  return h;
}

// --- Zones jouables -----------------------------------------------------------------

const VILLAGE = { x: 0, z: 1.5, rx: 19, rz: 14 };
const ZONE = { x: 1, z: -26.5, rx: 24, rz: 11 };
const VILLAGE_EST = { x: 31.5, z: 2.5, rx: 15, rz: 12 };
const VILLAGE_OUEST = { x: -31.5, z: 4, rx: 14, rz: 12 };
const SOURCES = { x: 1, z: -51.5, rx: 25, rz: 9.5 };
const COLLINE = { x: 36.5, z: -29, rx: 13.5, rz: 12 };
/** Village de neige, au nord des sources du Grand Renard. */
const YUKIMURA = { x: 1, z: -79, rx: 15, rz: 12 };
/** Village de l'aurore, a l'est de la colline aux carillons. */
const AKATSUKI = { x: 62, z: -29, rx: 14, rz: 12 };
/** Passages etroits entre deux zones (rectangle praticable). */
const CORRIDORS = [
  // Bois -> sources du Grand Renard (entre les rochers -6.6,-36 et 1.8,-37.2)
  { x0: -4.3, x1: -0.4, z0: -43.2, z1: -35.8 },
  // Bois -> colline aux carillons (entre les rochers 23.4,-30.6 et 24.4,-24)
  { x0: 22.8, x1: 26.6, z0: -29.2, z1: -25.4 },
  // Sources -> Yukimura (passe entre les sources et le village du nord)
  { x0: -0.6, x1: 3.2, z0: -70.0, z1: -60.5 },
  // Colline -> Akatsuki (a l'est de la colline aux carillons)
  { x0: 48.5, x1: 56.0, z0: -31.2, z1: -26.8 },
];

/** Bornes du suivi de camera (le personnage reste dans le monde agrandi). */
export const CAMERA_BOUNDS = { minX: -46, maxX: 77, minZ: -92, maxZ: 17.5 };

/** Zones du territoire (memes ellipses que la jouabilite) pour la carte illustree. */
export interface MapAreaDef {
  id: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export const MAP_AREAS: MapAreaDef[] = [
  { id: "village", ...VILLAGE },
  { id: "bois", ...ZONE },
  { id: "est", ...VILLAGE_EST },
  { id: "ouest", ...VILLAGE_OUEST },
  { id: "sources", ...SOURCES },
  { id: "colline", ...COLLINE },
  { id: "yukimura", ...YUKIMURA },
  { id: "akatsuki", ...AKATSUKI },
];

/** Passages etroits praticables (memes rectangles que la jouabilite), pour la carte. */
export const MAP_CORRIDORS = CORRIDORS;

export interface MapLabelDef {
  id: string;
  text: string;
  x: number;
  z: number;
  kind: "region" | "place";
}

/**
 * Noms portes sur la carte illustree. Chacun n'apparait que si son point
 * d'ancrage est explore ou connu : un quartier encore masque ne revele pas son nom.
 */
export const MAP_LABELS: MapLabelDef[] = [
  { id: "village", text: "Vicus Kitsune", x: 1.5, z: 9.8, kind: "region" },
  { id: "bois", text: "Bois du Grand Renard", x: -10.5, z: -32.5, kind: "region" },
  { id: "est", text: "Bocage de l'est", x: 31.5, z: 12.2, kind: "region" },
  { id: "ouest", text: "Vergers de l'ouest", x: -31.0, z: -3.6, kind: "region" },
  { id: "sources", text: "Sources du Grand Renard", x: -3.5, z: -58.4, kind: "region" },
  { id: "colline", text: "Colline aux carillons", x: 36.5, z: -29.4, kind: "region" },
  { id: "yukimura", text: "Yukimura", x: 1, z: -79.5, kind: "region" },
  { id: "akatsuki", text: "Akatsuki", x: 62, z: -29.5, kind: "region" },
  { id: "sanctuaire", text: "Sanctuaire", x: 6, z: -32.2, kind: "place" },
  { id: "clairiere", text: "Clairière du renardeau", x: -12.4, z: -23.4, kind: "place" },
  { id: "bosquet", text: "Bosquet de bambous", x: 16.2, z: -30.6, kind: "place" },
];

export const SANCTUARY_PLATFORM = { x: 6, z: -29.5, hw: 3.5, hd: 2.7, height: 0.2 };

export function inSanctuaryPlatform(x: number, z: number): boolean {
  return (
    Math.abs(x - SANCTUARY_PLATFORM.x) <= SANCTUARY_PLATFORM.hw &&
    Math.abs(z - SANCTUARY_PLATFORM.z) <= SANCTUARY_PLATFORM.hd
  );
}

function inEllipse(x: number, z: number, e: { x: number; z: number; rx: number; rz: number }): boolean {
  const dx = (x - e.x) / e.rx;
  const dz = (z - e.z) / e.rz;
  return dx * dx + dz * dz <= 1;
}

// --- Batiments et mobilier (visuel + collisions) -------------------------------------

export interface BuildingDef {
  id: string;
  kind: "pagoda" | "house" | "stall" | "kiosk" | "monument";
  x: number;
  z: number;
  hw: number;
  hd: number;
  rot?: number;
  tint?: string;
  roof?: string;
}

export const BUILDINGS: BuildingDef[] = [
  { id: "pagode", kind: "pagoda", x: -8, z: -5.5, hw: 2.7, hd: 2.7, roof: ROOF_CORAL, tint: WALL_WARM },
  { id: "maison_hana", kind: "house", x: -8.5, z: 8.5, hw: 2.3, hd: 2.1, roof: ROOF_PEACH, tint: WALL },
  { id: "etal_kenta", kind: "stall", x: 7.5, z: -3.5, hw: 1.8, hd: 1.3, roof: ROOF_ROSE, tint: WALL_SAND },
  { id: "kiosque_tamako", kind: "kiosk", x: 8.5, z: 7.0, hw: 2.0, hd: 1.5, roof: ROOF_MINT, tint: WALL_SAND },
  { id: "maison_1", kind: "house", x: -14.5, z: -4.0, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_2", kind: "house", x: 14.0, z: -3.5, hw: 2.1, hd: 1.9, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_3", kind: "house", x: 14.5, z: 9.5, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_4", kind: "house", x: -4.0, z: 13.2, hw: 2.2, hd: 1.7, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_5", kind: "house", x: 4.2, z: 13.4, hw: 2.2, hd: 1.7, roof: ROOF_PEACH, tint: WALL },
  // Bocage de l'est : auberge, forge et maisons
  { id: "auberge", kind: "house", x: 31.2, z: -3.6, hw: 2.8, hd: 2.2, roof: ROOF_CORAL, tint: WALL_WARM },
  { id: "forge", kind: "house", x: 38.6, z: 2.0, hw: 2.2, hd: 2.0, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_est_1", kind: "house", x: 26.8, z: 8.4, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_est_2", kind: "house", x: 40.2, z: 9.0, hw: 2.0, hd: 1.8, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_est_3", kind: "house", x: 24.0, z: -6.0, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  // Vergers de l'ouest : salon de thé, serre et maisons
  { id: "salon_the", kind: "kiosk", x: -29.6, z: 8.8, hw: 2.2, hd: 1.6, roof: ROOF_MINT, tint: WALL_SAND },
  { id: "serre", kind: "house", x: -36.8, z: -0.6, hw: 2.4, hd: 1.9, roof: ROOF_MINT, tint: WALL_PEACH },
  { id: "maison_ouest_1", kind: "house", x: -26.2, z: -1.4, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_ouest_2", kind: "house", x: -40.2, z: 7.6, hw: 2.0, hd: 1.8, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  // Yukimura (village de neige, au nord des sources)
  { id: "maison_yukino", kind: "house", x: -6.5, z: -84.5, hw: 2.3, hd: 2.0, roof: ROOF_CORAL, tint: WALL_WARM },
  { id: "boutique_yukimura", kind: "stall", x: 7.2, z: -83.0, hw: 1.9, hd: 1.4, roof: ROOF_MINT, tint: WALL_SAND },
  { id: "maison_neige_1", kind: "house", x: -9.6, z: -74.6, hw: 2.0, hd: 1.8, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_neige_2", kind: "house", x: 9.8, z: -74.8, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_neige_3", kind: "house", x: -1.0, z: -87.6, hw: 2.2, hd: 1.7, roof: ROOF_PEACH_LIGHT, tint: WALL_SAND },
  // Akatsuki (village de l'aurore, a l'est de la colline aux carillons)
  { id: "maison_hoshi", kind: "house", x: 57.6, z: -37.0, hw: 2.3, hd: 2.0, roof: ROOF_CORAL, tint: WALL_WARM },
  { id: "boutique_akatsuki", kind: "kiosk", x: 68.2, z: -34.0, hw: 2.1, hd: 1.6, roof: ROOF_ROSE, tint: WALL_SAND },
  { id: "maison_aurore_1", kind: "house", x: 69.0, z: -23.6, hw: 2.0, hd: 1.8, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
  { id: "maison_aurore_2", kind: "house", x: 56.8, z: -22.4, hw: 2.0, hd: 1.8, roof: ROOF_PEACH, tint: WALL },
  { id: "maison_aurore_3", kind: "house", x: 63.6, z: -20.2, hw: 2.0, hd: 1.8, roof: ROOF_PEACH_LIGHT, tint: WALL_PEACH },
];

export interface ToriiDef {
  x: number;
  z: number;
  span: number;
  height: number;
  rot?: number;
  tint?: string;
}

export const TORII: ToriiDef[] = [
  { x: 4, z: -10.2, span: 3.2, height: 4.3, tint: TORII_RED },
  { x: 6, z: -25.7, span: 2.8, height: 3.8, tint: TORII_RED },
  // Entree de Yukimura (axe nord-sud : poteaux a gauche et a droite du sentier)
  { x: 1.3, z: -66.8, span: 3.0, height: 4.0, tint: TORII_RED },
  // Entree d'Akatsuki (axe est-ouest : torii tourne d'un quart de tour)
  { x: 52.5, z: -29.0, span: 3.0, height: 4.0, rot: Math.PI / 2, tint: TORII_RED },
];

export interface TreeDef {
  x: number;
  z: number;
  scale: number;
  kind: "broad" | "pine" | "sacred" | "blossom";
  tint?: string;
}

export const TREES: TreeDef[] = [
  // Village
  { x: -13.2, z: -8.4, scale: 1.0, kind: "broad", tint: LEAF },
  { x: 13.4, z: -9.2, scale: 1.1, kind: "blossom", tint: BLOSSOM },
  { x: 17.0, z: 2.2, scale: 1.0, kind: "broad", tint: LEAF },
  { x: -16.2, z: 5.4, scale: 1.05, kind: "pine", tint: PINE },
  { x: 10.2, z: 12.4, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: -10.6, z: 13.4, scale: 1.0, kind: "pine", tint: PINE },
  { x: 7.6, z: -8.6, scale: 0.85, kind: "blossom", tint: BLOSSOM },
  // Zone
  { x: -20.4, z: -29.6, scale: 1.15, kind: "pine", tint: PINE },
  { x: -19.2, z: -21.2, scale: 1.0, kind: "broad", tint: LEAF },
  { x: -8.8, z: -33.2, scale: 1.1, kind: "broad", tint: LEAF },
  { x: -17.4, z: -31.6, scale: 0.95, kind: "pine", tint: PINE },
  { x: -2.4, z: -33.0, scale: 1.05, kind: "broad", tint: LEAF },
  { x: 0.6, z: -29.4, scale: 0.9, kind: "blossom", tint: BLOSSOM },
  { x: 22.2, z: -21.0, scale: 1.1, kind: "pine", tint: PINE },
  { x: 21.8, z: -29.8, scale: 1.05, kind: "broad", tint: LEAF },
  { x: 14.2, z: -33.6, scale: 1.1, kind: "broad", tint: LEAF },
  { x: -11.6, z: -18.9, scale: 0.85, kind: "blossom", tint: BLOSSOM },
  // Arbre sacre du sanctuaire
  { x: 6, z: -34.6, scale: 1.9, kind: "sacred", tint: SACRED_LEAF },
  // Bocage de l'est
  { x: 22.6, z: 10.2, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: 33.4, z: 12.4, scale: 1.05, kind: "blossom", tint: BLOSSOM },
  { x: 36.0, z: 11.8, scale: 1.0, kind: "broad", tint: LEAF },
  { x: 43.8, z: 1.0, scale: 1.05, kind: "pine", tint: PINE },
  { x: 21.2, z: 5.8, scale: 0.9, kind: "broad", tint: LEAF },
  // Vergers de l'ouest
  { x: -21.4, z: 8.8, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: -37.6, z: 11.8, scale: 1.05, kind: "blossom", tint: BLOSSOM },
  { x: -43.4, z: -2.2, scale: 1.0, kind: "pine", tint: PINE },
  { x: -33.4, z: -4.6, scale: 0.95, kind: "broad", tint: LEAF },
  // Sources du Grand Renard
  { x: -21.6, z: -54.2, scale: 1.1, kind: "pine", tint: PINE },
  { x: -14.0, z: -58.4, scale: 1.05, kind: "broad", tint: LEAF },
  { x: 20.6, z: -56.6, scale: 1.1, kind: "pine", tint: PINE },
  { x: -5.2, z: -58.0, scale: 1.0, kind: "broad", tint: LEAF },
  // Colline aux carillons
  { x: 44.0, z: -34.0, scale: 1.05, kind: "blossom", tint: BLOSSOM },
  { x: 31.6, z: -31.8, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: 27.4, z: -34.6, scale: 1.0, kind: "pine", tint: PINE },
  { x: 40.4, z: -20.4, scale: 1.0, kind: "broad", tint: LEAF },
  // Yukimura
  { x: -13.0, z: -70.5, scale: 1.05, kind: "pine", tint: PINE },
  { x: 13.6, z: -77.6, scale: 1.0, kind: "blossom", tint: BLOSSOM },
  { x: -12.6, z: -76.0, scale: 1.0, kind: "broad", tint: LEAF },
  { x: 14.0, z: -83.8, scale: 1.05, kind: "pine", tint: PINE },
  { x: -2.0, z: -71.0, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: 5.6, z: -70.6, scale: 1.0, kind: "pine", tint: PINE },
  // Akatsuki
  { x: 52.4, z: -35.6, scale: 1.0, kind: "pine", tint: PINE },
  { x: 51.8, z: -23.0, scale: 0.95, kind: "blossom", tint: BLOSSOM },
  { x: 73.2, z: -23.0, scale: 1.0, kind: "broad", tint: LEAF },
  { x: 65.8, z: -36.8, scale: 1.0, kind: "blossom", tint: BLOSSOM },
  { x: 62.4, z: -39.6, scale: 1.05, kind: "pine", tint: PINE },
];

export interface BambooClusterDef {
  x: number;
  z: number;
  count: number;
  radius: number;
  height: number;
}

export const BAMBOO: BambooClusterDef[] = [
  // Bosquet de l'est (zone)
  { x: 14.4, z: -20.2, count: 7, radius: 0.85, height: 4.6 },
  { x: 17.0, z: -21.8, count: 8, radius: 0.95, height: 5.2 },
  { x: 19.6, z: -23.4, count: 7, radius: 0.85, height: 4.8 },
  { x: 20.4, z: -26.2, count: 7, radius: 0.8, height: 5.0 },
  { x: 17.4, z: -27.2, count: 7, radius: 0.85, height: 4.6 },
  { x: 12.6, z: -26.4, count: 6, radius: 0.75, height: 4.2 },
  { x: 12.8, z: -22.6, count: 6, radius: 0.75, height: 4.8 },
  // Bosquets decoratifs du village
  { x: -17.2, z: -8.4, count: 7, radius: 0.9, height: 4.6 },
  { x: 17.4, z: -7.6, count: 7, radius: 0.9, height: 4.8 },
  { x: 16.8, z: 13.2, count: 6, radius: 0.85, height: 4.4 },
  { x: -16.6, z: 12.8, count: 6, radius: 0.85, height: 4.4 },
  { x: -15.6, z: 0.6, count: 5, radius: 0.7, height: 4.0 },
  { x: 16.0, z: 6.6, count: 6, radius: 0.8, height: 4.2 },
  // Bocage de l'est
  { x: 44.6, z: 6.2, count: 7, radius: 0.85, height: 4.6 },
  // Vergers de l'ouest
  { x: -43.6, z: 3.2, count: 6, radius: 0.8, height: 4.4 },
  // Sources du Grand Renard
  { x: -8.4, z: -52.4, count: 7, radius: 0.85, height: 4.8 },
];

export interface RockDef {
  x: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  tint?: string;
}

export const ROCKS: RockDef[] = [
  // Berges de la riviere (habillage)
  { x: -16.5, z: -12.4, rx: 0.9, ry: 0.55, rz: 0.7, tint: ROCK },
  { x: -10.2, z: -13.6, rx: 0.7, ry: 0.45, rz: 0.6, tint: ROCK },
  { x: -3.2, z: -13.0, rx: 0.8, ry: 0.5, rz: 0.65, tint: ROCK_LIGHT },
  { x: 10.8, z: -13.6, rx: 0.9, ry: 0.55, rz: 0.7, tint: ROCK },
  { x: 15.6, z: -13.0, rx: 0.75, ry: 0.5, rz: 0.6, tint: ROCK_LIGHT },
  { x: -14.0, z: -16.6, rx: 0.8, ry: 0.5, rz: 0.65, tint: ROCK },
  { x: -6.6, z: -17.4, rx: 0.7, ry: 0.42, rz: 0.55, tint: ROCK_LIGHT },
  { x: 12.4, z: -17.6, rx: 0.85, ry: 0.5, rz: 0.65, tint: ROCK },
  // Zone : rochers decoratifs (avec collision)
  { x: -22.0, z: -25.4, rx: 1.5, ry: 0.9, rz: 1.2, tint: ROCK_DARK },
  { x: -21.2, z: -33.6, rx: 1.7, ry: 1.1, rz: 1.3, tint: ROCK_DARK },
  { x: -6.6, z: -36.0, rx: 1.8, ry: 1.0, rz: 1.4, tint: ROCK_DARK },
  { x: 1.8, z: -37.2, rx: 1.6, ry: 1.2, rz: 1.2, tint: ROCK_DARK },
  { x: 10.6, z: -36.4, rx: 1.6, ry: 0.9, rz: 1.3, tint: ROCK_DARK },
  { x: 23.4, z: -30.6, rx: 1.5, ry: 1.0, rz: 1.2, tint: ROCK_DARK },
  { x: 24.4, z: -24.0, rx: 1.4, ry: 0.9, rz: 1.2, tint: ROCK_DARK },
  // Village : rochers d'angle
  { x: -18.2, z: 9.2, rx: 1.2, ry: 0.7, rz: 1.0, tint: ROCK },
  { x: 18.6, z: 8.4, rx: 1.1, ry: 0.7, rz: 1.0, tint: ROCK },
  { x: 0.6, z: 15.8, rx: 1.4, ry: 0.7, rz: 0.9, tint: ROCK },
  { x: -9.6, z: 15.4, rx: 1.2, ry: 0.6, rz: 0.9, tint: ROCK },
  // Bords du bocage de l'est
  { x: 45.4, z: 2.4, rx: 1.1, ry: 0.65, rz: 0.95, tint: ROCK_LIGHT },
  { x: 44.8, z: -6.6, rx: 1.4, ry: 0.8, rz: 1.1, tint: ROCK },
  { x: 20.6, z: -9.6, rx: 1.2, ry: 0.7, rz: 1.0, tint: ROCK_LIGHT },
  { x: 27.6, z: 13.4, rx: 1.3, ry: 0.7, rz: 0.9, tint: ROCK },
  { x: 41.4, z: 13.0, rx: 1.1, ry: 0.6, rz: 0.9, tint: ROCK_LIGHT },
  { x: 46.2, z: 11.0, rx: 1.0, ry: 0.6, rz: 0.9, tint: ROCK },
  { x: 21.4, z: 13.2, rx: 1.1, ry: 0.6, rz: 0.85, tint: ROCK_LIGHT },
  // Bords des vergers de l'ouest
  { x: -44.0, z: 8.8, rx: 1.2, ry: 0.7, rz: 1.0, tint: ROCK },
  { x: -44.4, z: -6.2, rx: 1.3, ry: 0.75, rz: 1.0, tint: ROCK_LIGHT },
  { x: -40.6, z: -8.4, rx: 1.1, ry: 0.65, rz: 0.9, tint: ROCK },
  { x: -21.0, z: -5.4, rx: 1.2, ry: 0.7, rz: 0.95, tint: ROCK_LIGHT },
  { x: -20.2, z: 13.0, rx: 1.1, ry: 0.6, rz: 0.85, tint: ROCK },
  { x: -30.0, z: 14.6, rx: 1.2, ry: 0.65, rz: 0.85, tint: ROCK_LIGHT },
  // Bords des sources du Grand Renard
  { x: -22.4, z: -49.0, rx: 1.4, ry: 0.85, rz: 1.1, tint: ROCK_DARK },
  { x: 11.2, z: -54.4, rx: 1.0, ry: 0.6, rz: 0.85, tint: ROCK_LIGHT },
  { x: 11.4, z: -49.6, rx: 0.9, ry: 0.55, rz: 0.8, tint: ROCK_LIGHT },
  { x: 9.6, z: -59.4, rx: 1.3, ry: 0.75, rz: 1.0, tint: ROCK },
  { x: 24.0, z: -48.6, rx: 1.5, ry: 0.85, rz: 1.1, tint: ROCK_DARK },
  { x: 21.6, z: -59.0, rx: 1.2, ry: 0.7, rz: 0.95, tint: ROCK },
  { x: -17.8, z: -58.6, rx: 1.3, ry: 0.75, rz: 1.0, tint: ROCK_LIGHT },
  { x: -4.2, z: -53.0, rx: 0.85, ry: 0.5, rz: 0.75, tint: ROCK_LIGHT },
  // Bords de la colline aux carillons
  { x: 27.2, z: -36.2, rx: 1.4, ry: 0.85, rz: 1.1, tint: ROCK_DARK },
  { x: 48.0, z: -31.4, rx: 1.3, ry: 0.8, rz: 1.0, tint: ROCK },
  { x: 45.8, z: -21.4, rx: 1.2, ry: 0.7, rz: 0.95, tint: ROCK_LIGHT },
  { x: 48.6, z: -37.0, rx: 1.2, ry: 0.7, rz: 0.95, tint: ROCK },
  { x: 37.0, z: -39.2, rx: 1.3, ry: 0.75, rz: 1.0, tint: ROCK_LIGHT },
  { x: 25.4, z: -20.0, rx: 1.0, ry: 0.6, rz: 0.9, tint: ROCK },
  // Bords de Yukimura
  { x: -11.8, z: -84.4, rx: 1.2, ry: 0.7, rz: 1.0, tint: ROCK_LIGHT },
  { x: 11.6, z: -84.2, rx: 1.1, ry: 0.65, rz: 0.95, tint: ROCK },
  { x: 13.4, z: -75.2, rx: 1.1, ry: 0.6, rz: 0.9, tint: ROCK_LIGHT },
  // Bords d'Akatsuki
  { x: 51.6, z: -32.4, rx: 1.1, ry: 0.65, rz: 0.95, tint: ROCK_LIGHT },
  { x: 72.4, z: -35.0, rx: 1.2, ry: 0.7, rz: 1.0, tint: ROCK },
  { x: 60.4, z: -18.6, rx: 1.0, ry: 0.6, rz: 0.85, tint: ROCK_LIGHT },
  { x: 74.4, z: -29.0, rx: 1.0, ry: 0.6, rz: 0.9, tint: ROCK },
];

export interface DecorLanternDef {
  x: number;
  z: number;
  lit: boolean;
  scale?: number;
}

/** Lanternes decoratives (non liees a une quete). */
export const DECOR_LANTERNS: DecorLanternDef[] = [
  { x: 2.2, z: -8.2, lit: true },
  { x: 5.8, z: -8.2, lit: true },
  { x: -5.6, z: 3.2, lit: true },
  { x: 5.4, z: 2.6, lit: true },
  { x: 2.8, z: -18.6, lit: true },
  { x: 8.4, z: -22.0, lit: true },
  { x: 3.0, z: -23.6, lit: true },
  { x: -5.6, z: -24.6, lit: true },
  // Bocage de l'est
  { x: 22.6, z: 3.6, lit: true },
  { x: 31.4, z: 3.8, lit: true },
  // Vergers de l'ouest
  { x: -22.6, z: 5.4, lit: true },
  { x: -31.4, z: 5.6, lit: true },
  // Sources du Grand Renard
  { x: -4.6, z: -46.0, lit: true },
  // Colline aux carillons
  { x: 30.6, z: -28.6, lit: true },
  { x: 39.6, z: -30.8, lit: true },
  // Yukimura
  { x: -2.6, z: -76.4, lit: true },
  { x: 4.8, z: -76.6, lit: true },
  { x: 9.8, z: -81.2, lit: true },
  // Akatsuki
  { x: 58.2, z: -27.6, lit: true },
  { x: 65.8, z: -26.8, lit: true },
  { x: 67.2, z: -30.8, lit: true },
];

/** Statues de renard (gardiennes). */
export const STATUES: Vec2[] = [
  { x: 1.7, z: -10.0 },
  { x: 6.3, z: -10.0 },
  { x: 3.3, z: -27.1 },
  { x: 8.7, z: -27.1 },
];

/** Petit sanctuaire (hokora) au centre de la place du village. */
export const MONUMENT: Vec2 = { x: 0, z: 1.5 };

/** Montagnes decoratives (hors zone jouable). */
export interface MountainDef {
  x: number;
  z: number;
  radius: number;
  height: number;
  tint?: string;
}

export const MOUNTAINS: MountainDef[] = [
  { x: -30, z: -86, radius: 13, height: 20, tint: MOUNTAIN_1 },
  { x: -8, z: -106, radius: 14, height: 24, tint: MOUNTAIN_2 },
  { x: 20, z: -108, radius: 13, height: 26, tint: MOUNTAIN_2 },
  { x: 44, z: -92, radius: 13, height: 22, tint: MOUNTAIN_2 },
  { x: 90, z: -50, radius: 12, height: 24, tint: MOUNTAIN_4 },
  { x: 92, z: -12, radius: 11, height: 18, tint: MOUNTAIN_1 },
  { x: 80, z: 12, radius: 12, height: 15, tint: MOUNTAIN_3 },
  { x: 42, z: 34, radius: 12, height: 18, tint: MOUNTAIN_2 },
  { x: 12, z: 38, radius: 12, height: 16, tint: MOUNTAIN_1 },
  { x: -14, z: 38, radius: 12, height: 18, tint: MOUNTAIN_2 },
  { x: -40, z: 32, radius: 12, height: 20, tint: MOUNTAIN_2 },
  { x: -62, z: 8, radius: 12, height: 17, tint: MOUNTAIN_1 },
  { x: -58, z: -30, radius: 12, height: 18, tint: MOUNTAIN_2 },
  { x: -44, z: -64, radius: 13, height: 20, tint: MOUNTAIN_2 },
  { x: 48, z: -70, radius: 14, height: 24, tint: MOUNTAIN_4 },
  { x: 90, z: -68, radius: 13, height: 22, tint: MOUNTAIN_4 },
];

// --- PNJ -------------------------------------------------------------------------

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  x: number;
  z: number;
  facing: number;
  fur: string;
  robe: string;
  sash: string;
  tails: number;
  hat: "none" | "kasa" | "bandeau";
  scale?: number;
}

export const NPCS: NpcDef[] = [
  {
    id: "sayuri",
    name: "Ancienne Sayuri",
    role: "Ancienne du village",
    x: -8,
    z: -1.6,
    facing: 0,
    fur: FUR_CREAM,
    robe: ROBE_ROSE,
    sash: SASH_GOLD,
    tails: 3,
    hat: "none",
  },
  {
    id: "kenta",
    name: "Marchand Kenta",
    role: "Marchand",
    x: 7.5,
    z: -1.0,
    facing: 0,
    fur: FUR_ROUX,
    robe: ROBE_INDIGO,
    sash: SASH_GOLD,
    tails: 1,
    hat: "kasa",
  },
  {
    id: "hana",
    name: "Herboriste Hana",
    role: "Herboriste",
    x: -5.1,
    z: 8.2,
    facing: Math.PI / 2,
    fur: FUR_AMBRE,
    robe: ROBE_MOUSSE,
    sash: SASH_CREAM,
    tails: 1,
    hat: "bandeau",
  },
  {
    id: "tamako",
    name: "Tamako",
    role: "Soigneuse de l'animalerie",
    x: 5.6,
    z: 6.6,
    facing: -Math.PI / 2,
    fur: FUR_APRICOT,
    robe: ROBE_PEACH,
    sash: SASH_ROSE,
    tails: 2,
    hat: "bandeau",
  },
  {
    id: "taro",
    name: "Taro",
    role: "Petit curieux",
    x: 2.6,
    z: 3.0,
    facing: Math.PI,
    fur: FUR_AMBRE,
    robe: ROBE_TANGERINE,
    sash: SASH_CREAM,
    tails: 1,
    hat: "none",
    scale: 0.82,
  },
  {
    id: "ren",
    name: "Ren le pêcheur",
    role: "Voisin",
    x: -2.8,
    z: 10.4,
    facing: -Math.PI / 2,
    fur: FUR_GREYLILAC,
    robe: ROBE_TEAL,
    sash: SASH_SAND,
    tails: 1,
    hat: "kasa",
  },
  // --- Habitants des nouveaux quartiers ---
  {
    id: "yuzu",
    name: "Yuzu",
    role: "Maîtresse de thé",
    x: -29.6,
    z: 12.4,
    facing: 0,
    fur: FUR_CREAM,
    robe: ROBE_MOUSSE,
    sash: SASH_GOLD,
    tails: 2,
    hat: "bandeau",
  },
  {
    id: "kenji",
    name: "Kenji",
    role: "Jardinier des vergers",
    x: -35.2,
    z: 5.4,
    facing: 0,
    fur: FUR_AMBRE,
    robe: ROBE_TEAL,
    sash: SASH_CREAM,
    tails: 1,
    hat: "kasa",
  },
  {
    id: "nao",
    name: "Nao l'éclaireuse",
    role: "Éclaireuse",
    x: 24.4,
    z: 4.6,
    facing: -Math.PI / 2,
    fur: FUR_ROUX,
    robe: ROBE_INDIGO,
    sash: SASH_CREAM,
    tails: 1,
    hat: "bandeau",
  },
  {
    id: "tetsu",
    name: "Tetsu le forgeron",
    role: "Forgeron",
    x: 38.4,
    z: 6.0,
    facing: 0,
    fur: FUR_GREYLILAC,
    robe: ROBE_TANGERINE,
    sash: SASH_GOLD,
    tails: 2,
    hat: "bandeau",
  },
  {
    id: "aki",
    name: "Aki",
    role: "Gardienne des sources",
    x: 4.2,
    z: -49.6,
    facing: -1.2,
    fur: FUR_ARGENTE,
    robe: ROBE_ROSE,
    sash: SASH_CREAM,
    tails: 3,
    hat: "none",
  },
  {
    id: "haru",
    name: "Haru",
    role: "Facteur de carillons",
    x: 33.8,
    z: -25.2,
    facing: 0,
    fur: FUR_APRICOT,
    robe: ROBE_PEACH,
    sash: SASH_ROSE,
    tails: 1,
    hat: "kasa",
  },
  // --- Habitants de Yukimura (nord) ---
  {
    id: "yukino",
    name: "Ancienne Yukino",
    role: "Ancienne de Yukimura",
    x: -6.5,
    z: -81.2,
    facing: 0,
    fur: FUR_ARGENTE,
    robe: ROBE_INDIGO,
    sash: SASH_CREAM,
    tails: 3,
    hat: "none",
  },
  {
    id: "tsuru",
    name: "Tsuru",
    role: "Couturière de Yukimura",
    x: 7.2,
    z: -80.4,
    facing: 0,
    fur: FUR_CREAM,
    robe: ROBE_ROSE,
    sash: SASH_GOLD,
    tails: 2,
    hat: "bandeau",
  },
  {
    id: "tobio",
    name: "Tobio",
    role: "Petit tambourinaire",
    x: 2.4,
    z: -77.6,
    facing: 0,
    fur: FUR_AMBRE,
    robe: ROBE_TANGERINE,
    sash: SASH_CREAM,
    tails: 1,
    hat: "none",
    scale: 0.82,
  },
  // --- Habitants d'Akatsuki (est) ---
  {
    id: "hoshi",
    name: "Ancienne Hoshi",
    role: "Ancienne d'Akatsuki",
    x: 57.6,
    z: -34.6,
    facing: 0,
    fur: FUR_CREAM,
    robe: ROBE_TEAL,
    sash: SASH_GOLD,
    tails: 3,
    hat: "none",
  },
  {
    id: "sumire",
    name: "Sumire",
    role: "Marchande d'étoffes",
    x: 68.2,
    z: -31.6,
    facing: 0,
    fur: FUR_ROUX,
    robe: ROBE_PRUNE,
    sash: SASH_GOLD,
    tails: 2,
    hat: "bandeau",
  },
  {
    id: "riku",
    name: "Riku",
    role: "Apprenti musicien",
    x: 62.8,
    z: -25.0,
    facing: 0,
    fur: FUR_GREYLILAC,
    robe: ROBE_MOUSSE,
    sash: SASH_SAND,
    tails: 1,
    hat: "kasa",
    scale: 0.85,
  },
];

// --- Cibles de quete et recoltes -----------------------------------------------------

export const QUEST_LANTERNS: Vec2[] = [
  { x: -4.2, z: -7.2 },
  { x: 10.8, z: -7.8 },
  { x: -11.4, z: 1.6 },
];

export const HERB_SPOTS: Vec2[] = [
  { x: 13.0, z: -19.0 },
  { x: 15.4, z: -23.6 },
  { x: 18.4, z: -24.6 },
  { x: 9.6, z: -19.4 },
  { x: -3.8, z: -19.4 },
];

export const BERRY_BUSHES: Vec2[] = [
  { x: -6.8, z: -22.8 },
  { x: -16.2, z: -23.4 },
  { x: 10.8, z: -21.2 },
  { x: 0.6, z: -20.4 },
];

export const BRAZIERS: Vec2[] = [
  { x: 3.6, z: -30.0 },
  { x: 6.0, z: -31.4 },
  { x: 8.4, z: -30.0 },
];

export const DEN = { x: -14.4, z: -28.8 };
export const RENARDEAU_SPOT: Vec2 = { x: -12.0, z: -26.4 };
export const HIBOU_SPOT: Vec2 = { x: 10.8, z: -28.4 };

/** --- Nouveaux territoires : cibles de recolte et de sorts --- */

/** Etang des sources du Grand Renard (eau + bergeloue, collision circulaire). */
export const SOURCE_POND = { x: 8, z: -52, r: 2.3 };

/** Theiers du verger (Feuille de the : quete q5). */
export const TEA_SPOTS: Vec2[] = [
  { x: -23.0, z: 8.6 },
  { x: -25.4, z: 11.8 },
  { x: -34.6, z: 11.4 },
  { x: -40.6, z: 11.8 },
];

/** Carillons de la colline (Souffle : quete q6). */
export const WIND_CHIMES: Vec2[] = [
  { x: 28.6, z: -22.6 },
  { x: 36.8, z: -35.4 },
  { x: 45.0, z: -26.8 },
];

/** Fleurs de lune des sources (Lueur : quete q7). */
export const MOON_FLOWERS: Vec2[] = [
  { x: -10.6, z: -48.4 },
  { x: 2.0, z: -56.2 },
  { x: 16.4, z: -46.2 },
];

/** Nappes de brume (Souffle : quete q8). */
export const MISTS: Vec2[] = [
  { x: -2.4, z: -40.4 },
  { x: 25.2, z: -27.2 },
  { x: 12.0, z: -46.0 },
];

/** Lanternes des sources (Feu-follet : quete q10). */
export const SOURCE_LANTERNS: Vec2[] = [
  { x: -15.4, z: -45.8 },
  { x: 14.0, z: -44.8 },
  { x: 21.0, z: -52.0 },
];

/** Cristaux de givre de Yukimura (Givre : quetes q11 et suivantes). */
export const FROST_CRYSTALS: Vec2[] = [
  { x: -11.4, z: -81.6 },
  { x: 11.4, z: -86.2 },
  { x: 4.6, z: -86.3 },
];

/** Miroirs d'aurore d'Akatsuki (Eclat : quete q12). */
export const MIRROR_STONES: Vec2[] = [
  { x: 53.6, z: -34.4 },
  { x: 72.6, z: -31.8 },
  { x: 65.4, z: -39.0 },
];

/** Lanternes celestes : 0-1 a Yukimura, 2-4 a Akatsuki (Aurore : quete q13). */
export const SKY_LANTERNS: Vec2[] = [
  { x: -10.0, z: -86.6 },
  { x: 12.4, z: -80.6 },
  { x: 51.8, z: -25.6 },
  { x: 73.4, z: -24.6 },
  { x: 61.6, z: -37.4 },
];

/** Tambours : 0-1 a Yukimura, 2-3 a Akatsuki, 4-5 au sanctuaire (Melodie : quetes q15 et q16). */
export const FESTIVAL_DRUMS: Vec2[] = [
  { x: -3.4, z: -73.0 },
  { x: 3.8, z: -84.0 },
  { x: 60.2, z: -22.6 },
  { x: 71.8, z: -27.6 },
  { x: 9.4, z: -32.8 },
  { x: -1.8, z: -34.2 },
];

/** Grande lanterne de la fete, sur la place de Vicus Kitsune (Aurore : quete q15). */
export const FESTIVAL_LANTERN: Vec2 = { x: 2.2, z: -0.8 };

/** Lanterne du voeu, pres du sanctuaire (Aurore : quete q16). */
export const WISH_LANTERN: Vec2 = { x: 3.4, z: -33.4 };

/** Cachettes secretes a fouiller avec le Flair du familier (talent niveau 3). */
export type CacheKind = "baies" | "tambour" | "cristal" | "graine";
export interface CacheDef {
  id: string;
  x: number;
  z: number;
  reward: CacheKind;
}
export const CACHES: CacheDef[] = [
  { id: "cache_village", x: 4.2, z: 9.6, reward: "baies" },
  { id: "cache_sanctuaire", x: 8.6, z: -34.6, reward: "tambour" },
  { id: "cache_yukimura", x: -12.4, z: -79.4, reward: "cristal" },
  { id: "cache_akatsuki", x: 64.4, z: -27.2, reward: "graine" },
];

// --- Chemins (pour le rendu des sentiers) ---------------------------------------------

export const PATHS: Vec2[][] = [
  // Place -> torii du village
  [
    { x: 0, z: 2.4 },
    { x: 0.8, z: -2.4 },
    { x: 2.6, z: -6.6 },
    { x: 4, z: -10.2 },
  ],
  // Torii -> pont -> carrefour de la zone
  [
    { x: 4, z: -10.2 },
    { x: 4, z: -14.1 },
    { x: 4, z: -18.2 },
    { x: 4, z: -21.4 },
  ],
  // Carrefour -> sanctuaire
  [
    { x: 4, z: -21.4 },
    { x: 5.0, z: -24.2 },
    { x: 6, z: -25.8 },
    { x: 6, z: -28.0 },
  ],
  // Carrefour -> clairiere du renardeau
  [
    { x: 4, z: -21.4 },
    { x: -1.6, z: -22.6 },
    { x: -7.4, z: -25.2 },
    { x: -11.4, z: -26.4 },
  ],
  // Carrefour -> bosquet de bambous
  [
    { x: 4, z: -21.4 },
    { x: 8.8, z: -20.4 },
    { x: 12.6, z: -21.6 },
  ],
  // Place -> Hana
  [
    { x: -1.6, z: 3.2 },
    { x: -3.8, z: 5.4 },
    { x: -5.0, z: 7.4 },
  ],
  // Place -> Kenta
  [
    { x: 2.2, z: 2.0 },
    { x: 4.8, z: -0.2 },
    { x: 7.0, z: -1.0 },
  ],
  // Place -> Tamako
  [
    { x: 1.8, z: 3.0 },
    { x: 4.0, z: 5.0 },
    { x: 5.6, z: 6.4 },
  ],
  // Place -> Sayuri
  [
    { x: -0.6, z: 1.4 },
    { x: -3.6, z: -0.4 },
    { x: -6.8, z: -1.4 },
  ],
  // Place -> bocage de l'est (auberge, forge) et branche vers la forge
  [
    { x: 2.6, z: 2.2 },
    { x: 9.5, z: 2.6 },
    { x: 17.5, z: 2.4 },
    { x: 23.4, z: 2.2 },
    { x: 28.0, z: 2.2 },
    { x: 33.4, z: 2.4 },
    { x: 35.0, z: 2.6 },
  ],
  [
    { x: 35.0, z: 2.6 },
    { x: 36.6, z: 4.6 },
    { x: 37.8, z: 5.6 },
  ],
  // Place -> vergers de l'ouest (salon de the, serre)
  [
    { x: -2.2, z: 3.2 },
    { x: -9.6, z: 4.0 },
    { x: -17.8, z: 3.6 },
    { x: -24.4, z: 3.8 },
    { x: -30.4, z: 4.0 },
    { x: -35.6, z: 4.2 },
    { x: -40.4, z: 4.4 },
  ],
  // Carrefour du bois -> sources du Grand Renard (contourne le plateau du sanctuaire par l'ouest)
  [
    { x: 4, z: -21.4 },
    { x: 1.4, z: -25.4 },
    { x: -0.6, z: -29.6 },
    { x: -1.2, z: -33.0 },
    { x: -2.0, z: -36.2 },
    { x: -2.4, z: -39.4 },
    { x: -2.2, z: -43.4 },
    { x: -1.2, z: -47.4 },
    { x: 0.6, z: -50.6 },
    { x: 2.4, z: -50.2 },
    { x: 3.6, z: -49.9 },
  ],
  // Bosquet de bambous -> colline aux carillons
  [
    { x: 12.6, z: -21.6 },
    { x: 15.4, z: -23.8 },
    { x: 19.0, z: -25.8 },
    { x: 22.6, z: -27.1 },
    { x: 25.6, z: -27.2 },
    { x: 29.2, z: -27.0 },
    { x: 33.4, z: -27.8 },
    { x: 38.2, z: -29.2 },
    { x: 42.6, z: -30.4 },
  ],
  // Sources du Grand Renard -> Yukimura (tout au nord)
  [
    { x: 3.6, z: -49.9 },
    { x: 3.0, z: -54.0 },
    { x: 2.6, z: -58.0 },
    { x: 2.0, z: -62.0 },
    { x: 1.3, z: -66.4 },
    { x: 1.2, z: -70.0 },
    { x: 1.0, z: -74.0 },
    { x: 1.0, z: -77.5 },
  ],
  // Yukimura : place -> Ancienne Yukino
  [
    { x: 1.0, z: -77.5 },
    { x: -2.4, z: -79.2 },
    { x: -6.2, z: -80.2 },
  ],
  // Yukimura : place -> Tsuru
  [
    { x: 1.0, z: -77.5 },
    { x: 4.0, z: -79.0 },
    { x: 7.0, z: -79.6 },
  ],
  // Colline aux carillons -> Akatsuki (a l'est)
  [
    { x: 42.6, z: -30.4 },
    { x: 46.4, z: -29.6 },
    { x: 50.0, z: -29.2 },
    { x: 52.5, z: -29.0 },
    { x: 56.0, z: -29.0 },
    { x: 60.0, z: -28.6 },
    { x: 63.0, z: -28.4 },
  ],
  // Akatsuki : rue -> Ancienne Hoshi
  [
    { x: 60.0, z: -28.6 },
    { x: 58.4, z: -31.2 },
    { x: 57.6, z: -34.0 },
  ],
  // Akatsuki : rue -> Sumire
  [
    { x: 63.0, z: -28.4 },
    { x: 65.6, z: -29.6 },
    { x: 68.2, z: -31.4 },
  ],
  // Akatsuki : rue -> Riku
  [
    { x: 63.0, z: -28.4 },
    { x: 62.8, z: -25.6 },
  ],
];

// --- Collisions -------------------------------------------------------------------

export function buildColliders(): { circles: CircleCollider[]; rects: RectCollider[] } {
  const circles: CircleCollider[] = [];
  const rects: RectCollider[] = [];

  for (const b of BUILDINGS) {
    rects.push({ x: b.x, z: b.z, hw: b.hw + 0.1, hd: b.hd + 0.1, kind: b.kind });
  }
  for (const t of TORII) {
    const half = t.span / 2;
    // Un torii tourne (rot non nul) place ses poteaux le long de l'axe local X.
    const rot = t.rot ?? 0;
    const ox = Math.cos(rot) * half;
    const oz = -Math.sin(rot) * half;
    circles.push({ x: t.x - ox, z: t.z - oz, r: 0.28, kind: "torii" });
    circles.push({ x: t.x + ox, z: t.z + oz, r: 0.28, kind: "torii" });
  }
  for (const tree of TREES) {
    circles.push({ x: tree.x, z: tree.z, r: tree.kind === "sacred" ? 1.25 : 0.42 * tree.scale, kind: "tree" });
  }
  for (const b of BAMBOO) {
    circles.push({ x: b.x, z: b.z, r: b.radius, kind: "bamboo" });
  }
  for (const r of ROCKS) {
    // Les rochers des berges (sans collision utile) restent hors collision.
    if (r.z > -18 && r.z < -11 && r.ry < 0.6) continue;
    circles.push({ x: r.x, z: r.z, r: Math.max(r.rx, r.rz) * 0.85, kind: "rock" });
  }
  for (const s of STATUES) circles.push({ x: s.x, z: s.z, r: 0.45, kind: "statue" });
  circles.push({ x: MONUMENT.x, z: MONUMENT.z, r: 0.85, kind: "monument" });
  for (const l of QUEST_LANTERNS) circles.push({ x: l.x, z: l.z, r: 0.32, kind: "lantern" });
  for (const l of DECOR_LANTERNS) circles.push({ x: l.x, z: l.z, r: 0.3, kind: "lantern" });
  for (const b of BERRY_BUSHES) circles.push({ x: b.x, z: b.z, r: 0.62, kind: "bush" });
  for (const b of BRAZIERS) circles.push({ x: b.x, z: b.z, r: 0.42, kind: "brazier" });
  circles.push({ x: DEN.x, z: DEN.z, r: 1.2, kind: "den" });
  circles.push({ x: HIBOU_SPOT.x, z: HIBOU_SPOT.z, r: 0.36, kind: "owl-post" });
  // Nouveaux territoires : cibles de recolte et de sorts, etang des sources
  for (const t of TEA_SPOTS) circles.push({ x: t.x, z: t.z, r: 0.45, kind: "tea" });
  for (const c of WIND_CHIMES) circles.push({ x: c.x, z: c.z, r: 0.5, kind: "chime" });
  for (const f of MOON_FLOWERS) circles.push({ x: f.x, z: f.z, r: 0.32, kind: "moonflower" });
  for (const l of SOURCE_LANTERNS) circles.push({ x: l.x, z: l.z, r: 0.32, kind: "lantern" });
  circles.push({ x: SOURCE_POND.x, z: SOURCE_POND.z, r: SOURCE_POND.r, kind: "pond" });
  // Nouveaux villages : cibles des sorts et cachettes
  for (const c of FROST_CRYSTALS) circles.push({ x: c.x, z: c.z, r: 0.42, kind: "crystal" });
  for (const m of MIRROR_STONES) circles.push({ x: m.x, z: m.z, r: 0.42, kind: "mirror" });
  for (const s of SKY_LANTERNS) circles.push({ x: s.x, z: s.z, r: 0.36, kind: "skylantern" });
  for (const d of FESTIVAL_DRUMS) circles.push({ x: d.x, z: d.z, r: 0.5, kind: "drum" });
  circles.push({ x: FESTIVAL_LANTERN.x, z: FESTIVAL_LANTERN.z, r: 0.32, kind: "lantern" });
  circles.push({ x: WISH_LANTERN.x, z: WISH_LANTERN.z, r: 0.32, kind: "lantern" });
  for (const c of CACHES) circles.push({ x: c.x, z: c.z, r: 0.5, kind: "cache" });
  for (const n of NPCS) circles.push({ x: n.x, z: n.z, r: 0.4, kind: "npc" });

  return { circles, rects };
}

const colliders = buildColliders();

export const WORLD_BOUNDS = "Vicus Kitsune et le Bois du Grand Renard";

function insideAnyZone(x: number, z: number): boolean {
  if (inEllipse(x, z, VILLAGE)) return true;
  if (inEllipse(x, z, ZONE)) return true;
  if (inEllipse(x, z, VILLAGE_EST)) return true;
  if (inEllipse(x, z, VILLAGE_OUEST)) return true;
  if (inEllipse(x, z, SOURCES)) return true;
  if (inEllipse(x, z, COLLINE)) return true;
  if (inEllipse(x, z, YUKIMURA)) return true;
  if (inEllipse(x, z, AKATSUKI)) return true;
  for (const c of CORRIDORS) {
    if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) return true;
  }
  if (Math.abs(x - BRIDGE.x) <= BRIDGE.halfWidth && z >= -18.4 && z <= -10.0) return true;
  return false;
}

function collidesAt(x: number, z: number, radius: number): boolean {
  for (const c of colliders.circles) {
    const rr = c.r + radius;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  for (const r of colliders.rects) {
    if (Math.abs(x - r.x) < r.hw + radius && Math.abs(z - r.z) < r.hd + radius) return true;
  }
  return false;
}

/** Le point (x, z) est-il praticable pour un personnage de rayon donne ? */
export function canStand(x: number, z: number, radius = 0.36): boolean {
  // Bords : on teste le centre et deux points legerement decales pour eviter de traverser une berge.
  if (!insideAnyZone(x, z)) return false;
  if (inRiver(x, z) && !onBridge(x, z)) return false;
  // Garde-fous du pont : on ne tombe pas dans l'eau en marchant sur le cote.
  if (onBridge(x, z) && Math.abs(x - BRIDGE.x) > BRIDGE.halfWidth - radius * 0.5) return false;
  if (collidesAt(x, z, radius)) return false;
  return true;
}

/** Point praticable le plus proche d'une cible (pour corriger un clic sur l'eau ou un batiment). */
export function nearestWalkable(x: number, z: number, radius = 0.36, maxDistance = 3.2): Vec2 | null {
  if (canStand(x, z, radius)) return { x, z };
  for (let d = 0.3; d <= maxDistance; d += 0.3) {
    const steps = Math.max(8, Math.round(d * 8));
    let best: Vec2 | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (canStand(px, pz, radius)) {
        const dist = (px - x) ** 2 + (pz - z) ** 2;
        if (dist < bestDist) {
          best = { x: px, z: pz };
          bestDist = dist;
        }
      }
    }
    if (best) return best;
  }
  return null;
}
