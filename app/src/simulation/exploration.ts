/**
 * Portee de vue et memoire de l'exploration (aucun objet Three.js ni DOM ici).
 *
 * Le monde jouable tient dans un grand rectangle. Une grille de petites cases
 * (1,5 unite monde) retient, pour chacune, si le terrain a deja ete vu de pres
 * (canal « explore ») ou simplement revele sans y etre alle (canal « connu » :
 * parchemin, repliques de PNJ). La sauvegarde ne conserve que le canal explore
 * (chaine de '0'/'1', ~5 Ko) ; les zones connues se deduisent des drapeaux.
 */

export const VIEW_RADIUS = 24;

/** Demi-diagonale du cadre visible au zoom par defaut (bureau et tablette), marge comprise. */
export const MASK_CELL = 1.5;
export const MASK_X0 = -54;
export const MASK_Z0 = -66;
export const MASK_W = 72;
export const MASK_H = 74;
export const MASK_SIZE_X = MASK_W * MASK_CELL;
export const MASK_SIZE_Z = MASK_H * MASK_CELL;

/**
 * Rayon marque comme explore a chaque deplacement : le rayon de portee plus
 * une demi-case, pour que tout le cadre visible au zoom par defaut soit
 * entierement explore (aucune brume visible en jeu normal).
 */
export const EXPLORE_RADIUS = VIEW_RADIUS + MASK_CELL * 0.5;
/** Pas minimal (unites monde) entre deux mises a jour de la grille exploree. */
export const EXPLORE_STEP = 0.7;
export const MASK_CELLS = MASK_W * MASK_H;

export type RevealZoneId = "sanctuaire" | "bosquet" | "clairiere";

export interface RevealZoneDef {
  id: RevealZoneId;
  /** Drapeau de sauvegarde (state.flags) qui retient la revelation. */
  flag: string;
  x: number;
  z: number;
  r: number;
  /** Nom court de la zone (toasts, compte rendu). */
  name: string;
}

/** Zones connues sans y etre alle : un cercle chacune, dans la grille « connu ». */
export const REVEAL_ZONES: Record<RevealZoneId, RevealZoneDef> = {
  sanctuaire: { id: "sanctuaire", flag: "reveal_sanctuaire", x: 6, z: -30.5, r: 13, name: "le sanctuaire du Grand Renard" },
  bosquet: { id: "bosquet", flag: "reveal_bosquet", x: 15.2, z: -22.8, r: 9.5, name: "le bosquet de bambous" },
  clairiere: { id: "clairiere", flag: "reveal_clairiere", x: -12.4, z: -26.6, r: 9.5, name: "la clairiere du renardeau" },
};

export const REVEAL_ZONE_ORDER: RevealZoneId[] = ["sanctuaire", "bosquet", "clairiere"];

export function createEmptyMaskGrid(): Uint8Array {
  return new Uint8Array(MASK_CELLS);
}

/**
 * Peint un disque plein dans une grille (255 = vu). Retourne le nombre de
 * cases qui ont change (0 si le disque etait deja entierement peint).
 */
export function paintCircle(grid: Uint8Array, x: number, z: number, radius: number): number {
  let changed = 0;
  const r2 = radius * radius;
  const j0 = Math.max(0, Math.ceil((z - radius - MASK_Z0) / MASK_CELL - 0.5));
  const j1 = Math.min(MASK_H - 1, Math.floor((z + radius - MASK_Z0) / MASK_CELL - 0.5));
  for (let j = j0; j <= j1; j += 1) {
    const cz = MASK_Z0 + (j + 0.5) * MASK_CELL;
    const dz = cz - z;
    const rest = r2 - dz * dz;
    if (rest <= 0) continue;
    const span = Math.sqrt(rest);
    const i0 = Math.max(0, Math.ceil((x - span - MASK_X0) / MASK_CELL - 0.5));
    const i1 = Math.min(MASK_W - 1, Math.floor((x + span - MASK_X0) / MASK_CELL - 0.5));
    for (let i = i0; i <= i1; i += 1) {
      const idx = j * MASK_W + i;
      if (grid[idx] !== 255) {
        grid[idx] = 255;
        changed += 1;
      }
    }
  }
  return changed;
}

function cellIndex(x: number, z: number): number {
  const i = Math.floor((x - MASK_X0) / MASK_CELL);
  const j = Math.floor((z - MASK_Z0) / MASK_CELL);
  if (i < 0 || i >= MASK_W || j < 0 || j >= MASK_H) return -1;
  return j * MASK_W + i;
}

export function gridAt(grid: Uint8Array, x: number, z: number): boolean {
  const idx = cellIndex(x, z);
  return idx >= 0 && grid[idx] === 255;
}

/** Grille exploree initiale : le disque autour du point de depart. */
export function createExploredGrid(x: number, z: number): Uint8Array {
  const grid = createEmptyMaskGrid();
  paintCircle(grid, x, z, EXPLORE_RADIUS);
  return grid;
}

/** Encodage compact de la grille exploree : un caractere ('0' ou '1') par case. */
export function encodeExplored(grid: Uint8Array): string {
  let out = "";
  for (let i = 0; i < grid.length; i += 1) out += grid[i] === 255 ? "1" : "0";
  return out;
}

/** Decode une grille exploree ; null si la valeur est absente, corrompue ou d'une autre taille. */
export function decodeExplored(raw: unknown): Uint8Array | null {
  if (typeof raw !== "string" || raw.length !== MASK_CELLS) return null;
  const grid = new Uint8Array(MASK_CELLS);
  for (let i = 0; i < MASK_CELLS; i += 1) {
    const c = raw.charCodeAt(i);
    if (c === 49) grid[i] = 255;
    else if (c !== 48) return null;
  }
  return grid;
}

/** Grille exploree d'une sauvegarde, ou disque autour de (x, z) si absente/invalide (ancienne sauvegarde). */
export function exploredGridFrom(raw: unknown, x: number, z: number): Uint8Array {
  return decodeExplored(raw) ?? createExploredGrid(x, z);
}

/** Grille « connu » reconstruite depuis les drapeaux de sauvegarde. */
export function knownGridFromFlags(flags: Record<string, number>): Uint8Array {
  const grid = createEmptyMaskGrid();
  for (const id of REVEAL_ZONE_ORDER) {
    const zone = REVEAL_ZONES[id];
    if (flags[zone.flag]) paintCircle(grid, zone.x, zone.z, zone.r);
  }
  return grid;
}
