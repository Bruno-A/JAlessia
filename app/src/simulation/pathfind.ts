import { canStand, type Vec2 } from "./worldData";

/**
 * Calcul de chemin pour les deplacements lances depuis la carte illustree.
 *
 * Le deplacement au clic dans la vue de jeu reste une ligne droite (comportement valide) ;
 * ici, les destinations sont lointaines et peuvent traverser quartiers, batiments, riviere
 * ou rochers : on calcule un chemin qui contourne les obstacles.
 *
 * - grille de praticabilite de 0,5 u sur tout le territoire, construite une seule fois ;
 * - A* a 8 voisins sans coupe d'angle, heuristique octile ;
 * - lissage par visibilite directe (`canStand` echantillonne tous les 0,1 u, pas de
 *   verification des trajets) pour obtenir des points de passage naturels plutot qu'un
 *   escalier de cases ;
 * - si la destination n'est pas atteignable, le chemin s'arrete au point atteignable le
 *   plus proche et `reached` vaut false.
 */

const CELL = 0.5;
/** Bornes de la grille : couvre les six zones jouables et leurs couloirs. */
const X0 = -46;
const Z0 = -61.5;
const NX = 193; // -46 .. 50,5
const NZ = 156; // -61,5 .. 16,5
const RADIUS = 0.36;
const SAMPLE = 0.1;
const INF = Number.POSITIVE_INFINITY;

export interface PathResult {
  /** Points de passage, le dernier etant la destination (ou le point atteignable le plus proche). */
  points: Vec2[];
  /** Vrai si le dernier point est exactement la destination demandee. */
  reached: boolean;
}

let grid: Uint8Array | null = null;
const stamp = new Uint8Array(NX * NZ); // 0 libre, 1 dans la liste ouverte, 2 ferme
const gScore = new Float32Array(NX * NZ);
const parent = new Int32Array(NX * NZ);
const heap: number[] = [];
const fScore = new Float32Array(NX * NZ);

const cellX = (ix: number): number => X0 + (ix + 0.5) * CELL;
const cellZ = (iz: number): number => Z0 + (iz + 0.5) * CELL;

/** Grille de praticabilite (meme modele que la marche : `canStand` avec le rayon du personnage). */
function walkGrid(): Uint8Array {
  if (grid) return grid;
  const g = new Uint8Array(NX * NZ);
  for (let iz = 0; iz < NZ; iz += 1) {
    for (let ix = 0; ix < NX; ix += 1) {
      if (canStand(cellX(ix), cellZ(iz), RADIUS)) g[ix + iz * NX] = 1;
    }
  }
  grid = g;
  return g;
}

const cellIx = (x: number): number => Math.min(NX - 1, Math.max(0, Math.floor((x - X0) / CELL)));
const cellIz = (z: number): number => Math.min(NZ - 1, Math.max(0, Math.floor((z - Z0) / CELL)));

/** Case praticable la plus proche de (x, z), en anneaux successifs (8 cases de rayon max). */
function nearestCell(g: Uint8Array, x: number, z: number): number {
  const ix0 = cellIx(x);
  const iz0 = cellIz(z);
  if (g[ix0 + iz0 * NX]) return ix0 + iz0 * NX;
  for (let r = 1; r <= 8; r += 1) {
    let best = -1;
    let bestD = INF;
    for (let dz = -r; dz <= r; dz += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const ix = ix0 + dx;
        const iz = iz0 + dz;
        if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) continue;
        const i = ix + iz * NX;
        if (!g[i]) continue;
        const d = (cellX(ix) - x) ** 2 + (cellZ(iz) - z) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

function heapPush(i: number): void {
  heap.push(i);
  let n = heap.length - 1;
  while (n > 0) {
    const p = (n - 1) >> 1;
    if (fScore[heap[p]] <= fScore[heap[n]]) break;
    const t = heap[p];
    heap[p] = heap[n];
    heap[n] = t;
    n = p;
  }
}

function heapPop(): number {
  const top = heap[0];
  const last = heap.pop() as number;
  if (heap.length > 0) {
    heap[0] = last;
    let n = 0;
    for (;;) {
      const l = n * 2 + 1;
      const r = l + 1;
      let m = n;
      if (l < heap.length && fScore[heap[l]] < fScore[heap[m]]) m = l;
      if (r < heap.length && fScore[heap[r]] < fScore[heap[m]]) m = r;
      if (m === n) break;
      const t = heap[m];
      heap[m] = heap[n];
      heap[n] = t;
      n = m;
    }
  }
  return top;
}

/** Heuristique octile (en unites de case). */
function octile(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
}

function reconstruct(cell: number, startCell: number): number[] {
  const out: number[] = [];
  let c = cell;
  while (c !== -1) {
    out.push(c);
    if (c === startCell) break;
    c = parent[c];
  }
  out.reverse();
  return out;
}

/** A* ; renvoie les cases du chemin et si la case d'arrivee est bien la destination. */
function search(g: Uint8Array, startCell: number, goalCell: number): { cells: number[]; reached: boolean } {
  stamp.fill(0);
  gScore.fill(INF);
  heap.length = 0;
  const gx = goalCell % NX;
  const gz = (goalCell / NX) | 0;
  parent[startCell] = -1;
  gScore[startCell] = 0;
  fScore[startCell] = octile(startCell % NX, (startCell / NX) | 0, gx, gz);
  stamp[startCell] = 1;
  heapPush(startCell);
  let bestFallback = startCell;
  let bestFallbackD = octile(startCell % NX, (startCell / NX) | 0, gx, gz);
  while (heap.length > 0) {
    const cur = heapPop();
    if (stamp[cur] === 2) continue;
    stamp[cur] = 2;
    if (cur === goalCell) return { cells: reconstruct(cur, startCell), reached: true };
    const cx = cur % NX;
    const cz = (cur / NX) | 0;
    const h = octile(cx, cz, gx, gz);
    if (h < bestFallbackD) {
      bestFallbackD = h;
      bestFallback = cur;
    }
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dz === 0) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= NX || nz >= NZ) continue;
        const ni = nx + nz * NX;
        if (!g[ni]) continue;
        // Pas de coupe d'angle : en diagonale, les deux cases orthogonales doivent etre libres.
        if (dx !== 0 && dz !== 0 && (!g[cx + dx + cz * NX] || !g[cx + (cz + dz) * NX])) continue;
        // La grille de 0,5 u peut laisser deux cases voisines libres alors qu'un collider
        // etroit (lanterne, garde-fou du pont) coupe le segment entre leurs centres :
        // chaque arete du chemin est donc verifiee sur le modele de la marche.
        if (!segmentClear(cellX(cx), cellZ(cz), cellX(nx), cellZ(nz))) continue;
        const step = dx !== 0 && dz !== 0 ? Math.SQRT2 : 1;
        const ng = gScore[cur] + step;
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          parent[ni] = cur;
          fScore[ni] = ng + octile(nx, nz, gx, gz);
          stamp[ni] = 1;
          heapPush(ni);
        }
      }
    }
  }
  return { cells: reconstruct(bestFallback, startCell), reached: false };
}

/** Segment direct praticable de bout en bout (echantillonne sur le modele de la marche). */
function segmentClear(ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return canStand(bx, bz, RADIUS);
  const steps = Math.max(1, Math.ceil(len / SAMPLE));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (!canStand(ax + dx * t, az + dz * t, RADIUS)) return false;
  }
  return true;
}

/**
 * Point de contournement pour un pas brut (case voisine) dont le segment direct est
 * bloque : on essaie de part et d'autre de la normale, de plus en plus loin, un point
 * praticable et degage depuis les deux extremites.
 */
function cornerPoint(ax: number, az: number, bx: number, bz: number): Vec2 | null {
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;
  for (let d = 0.25; d <= 1.5; d += 0.25) {
    for (const side of [1, -1]) {
      const px = mx + nx * side * d;
      const pz = mz + nz * side * d;
      if (!canStand(px, pz, RADIUS)) continue;
      if (segmentClear(ax, az, px, pz) && segmentClear(px, pz, bx, bz)) return { x: px, z: pz };
    }
  }
  return null;
}

/** Remplace l'escalier de cases par quelques points de passage relies par des lignes degagees. */
function smooth(sx: number, sz: number, pts: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  let ax = sx;
  let az = sz;
  let i = 0;
  let detours = 0;
  while (i < pts.length) {
    let far = -1;
    for (let j = pts.length - 1; j >= i; j -= 1) {
      if (segmentClear(ax, az, pts[j].x, pts[j].z)) {
        far = j;
        break;
      }
    }
    if (far < 0) {
      // Aucun point brut n'est visible depuis le point courant (cas rare : le point de
      // depart exact n'est pas le centre de sa case) : on intercale un point de
      // contournement valide des deux cotes plutot que de sauter a l'aveugle.
      const mid = detours < 4 ? cornerPoint(ax, az, pts[i].x, pts[i].z) : null;
      if (mid) {
        out.push(mid);
        ax = mid.x;
        az = mid.z;
        detours += 1;
        continue;
      }
      far = i; // faute de contournement, on garde le pas brut
    }
    out.push(pts[far]);
    ax = pts[far].x;
    az = pts[far].z;
    i = far + 1;
    detours = 0;
  }
  return out;
}

/**
 * Chemin de (sx, sz) vers (tx, tz). Le dernier point est la destination, ou le point
 * atteignable le plus proche si elle est hors d'atteinte (`reached` = false).
 * Renvoie null si le point de depart lui-meme n'offre aucune case praticable.
 */
export function findPath(sx: number, sz: number, tx: number, tz: number): PathResult | null {
  const g = walkGrid();
  const startCell = nearestCell(g, sx, sz);
  if (startCell < 0) return null;
  const goalCell = nearestCell(g, tx, tz);
  if (goalCell < 0) return null;

  const res = search(g, startCell, goalCell);
  const cells = res.cells;
  const raw: Vec2[] = [];
  // La premiere case est celle du depart : on part du point exact du personnage.
  for (let i = 1; i < cells.length; i += 1) {
    const c = cells[i];
    const ix = c % NX;
    const iz = (c / NX) | 0;
    raw.push({ x: cellX(ix), z: cellZ(iz) });
  }
  if (res.reached) {
    // Dernier point : la destination exacte (deja validee praticable par l'appelant).
    if (raw.length > 0) raw[raw.length - 1] = { x: tx, z: tz };
    else raw.push({ x: tx, z: tz });
  } else if (raw.length === 0) {
    raw.push({ x: cellX(startCell % NX), z: cellZ((startCell / NX) | 0) });
  }
  const points = smooth(sx, sz, raw);
  return { points, reached: res.reached };
}
