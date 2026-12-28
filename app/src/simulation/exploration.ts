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
export const MASK_X0 = -72;
export const MASK_Z0 = -117;
export const MASK_W = 116;
export const MASK_H = 110;
export const MASK_SIZE_X = MASK_W * MASK_CELL;
export const MASK_SIZE_Z = MASK_H * MASK_CELL;

/**
 * Grille precedente (100 x 90, origine -72 / -87) : remappee par decalage exact
 * de cellules (0 en x, 20 en z), sans perte.
 */
const PREV_MASK_W = 100;
const PREV_MASK_H = 90;
const PREV_MASK_CELLS = PREV_MASK_W * PREV_MASK_H;
const PREV_OFFSET_X = 0;
const PREV_OFFSET_Z = 20;

/**
 * Grille de l'ancien monde (72 x 74, origine -54 / -66). Une sauvegarde
 * anterieure est remappee par decalage exact de cellules (12 en x, 34 en z),
 * sans perte : chaque case exploree reste a la meme position monde.
 */
const LEGACY_MASK_W = 72;
const LEGACY_MASK_H = 74;
const LEGACY_MASK_CELLS = LEGACY_MASK_W * LEGACY_MASK_H;
const LEGACY_OFFSET_X = 12;
const LEGACY_OFFSET_Z = 34;

/**
 * Rayon marque comme explore a chaque deplacement : le rayon de portee plus
 * une demi-case, pour que tout le cadre visible au zoom par defaut soit
 * entierement explore (aucune brume visible en jeu normal).
 */
export const EXPLORE_RADIUS = VIEW_RADIUS + MASK_CELL * 0.5;
/** Pas minimal (unites monde) entre deux mises a jour de la grille exploree. */
export const EXPLORE_STEP = 0.7;
export const MASK_CELLS = MASK_W * MASK_H;

export type RevealZoneId = "sanctuaire" | "bosquet" | "clairiere" | "sources" | "colline" | "yukimura" | "akatsuki";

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
  sources: { id: "sources", flag: "reveal_sources", x: 1, z: -51.5, r: 12, name: "les sources du Grand Renard" },
  colline: { id: "colline", flag: "reveal_colline", x: 36.5, z: -29, r: 11, name: "la colline aux carillons" },
  yukimura: { id: "yukimura", flag: "reveal_yukimura", x: 1, z: -79, r: 14, name: "le village de Yukimura" },
  akatsuki: { id: "akatsuki", flag: "reveal_akatsuki", x: 62, z: -29, r: 14, name: "le village d'Akatsuki" },
};

export const REVEAL_ZONE_ORDER: RevealZoneId[] = ["sanctuaire", "bosquet", "clairiere", "sources", "colline", "yukimura", "akatsuki"];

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
  if (typeof raw !== "string") return null;
  if (raw.length === MASK_CELLS) {
    const grid = new Uint8Array(MASK_CELLS);
    for (let i = 0; i < MASK_CELLS; i += 1) {
      const c = raw.charCodeAt(i);
      if (c === 49) grid[i] = 255;
      else if (c !== 48) return null;
    }
    return grid;
  }
  if (raw.length === PREV_MASK_CELLS) {
    // Grille precedente (100 x 90) : decalage exact vers la grille agrandie.
    return remapGrid(raw, PREV_MASK_W, PREV_MASK_H, PREV_OFFSET_X, PREV_OFFSET_Z);
  }
  if (raw.length === LEGACY_MASK_CELLS) {
    // Ancienne grille (monde d'origine) : remappee par decalage exact vers la nouvelle grille.
    return remapGrid(raw, LEGACY_MASK_W, LEGACY_MASK_H, LEGACY_OFFSET_X, LEGACY_OFFSET_Z);
  }
  return null;
}

/** Remappe une grille plus ancienne par decalage exact de cellules. */
function remapGrid(raw: string, w: number, h: number, offsetX: number, offsetZ: number): Uint8Array | null {
  for (let i = 0; i < w * h; i += 1) {
    const c = raw.charCodeAt(i);
    if (c !== 48 && c !== 49) return null;
  }
  const grid = createEmptyMaskGrid();
  for (let j = 0; j < h; j += 1) {
    const nj = j + offsetZ;
    for (let i = 0; i < w; i += 1) {
      if (raw.charCodeAt(j * w + i) !== 49) continue;
      const ni = i + offsetX;
      if (ni < 0 || ni >= MASK_W || nj < 0 || nj >= MASK_H) continue;
      grid[nj * MASK_W + ni] = 255;
    }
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
