/**
 * Carte illustree du territoire, affichee par-dessus la scene 3D quand on dezoome
 * au-dela de MAP_ZOOM_START (voir cameraRig) et retiree quand on zoome.
 *
 * Deux niveaux :
 *  - niveau 1 (dezoom MAP_ZOOM_START .. MAP2_ZOOM_START) : carte detaillee du territoire
 *    a l'echelle d'origine — quartiers, maisons, chemins, riviere, pont, torii, PNJ ;
 *  - niveau 2 (dezoom au-dela de MAP2_ZOOM_START) : carte regionale simplifiee — geographie
 *    (bois, vergers, bocage, sources, colline, riviere, reliefs, sentiers entre villages)
 *    et villages representes par un embleme, sans maisons ni rues internes. Les trois
 *    villages tiennent en entier dans le cadre, en bureau comme en tablette.
 *
 * Style du jeu : parchemin, contours a l'encre, hachures legeres, lavis pastel.
 * Les quartiers sont des formes organiques (plus d'ovales).
 * Contenu « comme en jeu » :
 *  - terrain explore : dessin complet (zones, riviere, chemins, forets, batiments) ;
 *  - zones connues sans y etre alle : meme dessin sous un voile de papier clair ;
 *  - reste : parchemin nu (aucun nom, aucun pictogramme, aucun contour) ;
 *  - noms de quartiers : seulement si leur point d'ancrage est explore ou connu ;
 *  - au niveau 2, un village est un embleme entier : il apparait des que son point
 *    d'ancrage est explore ou connu, et n'est jamais coupe par le bord du brouillard ;
 *  - au niveau 2, la cartographie de base (reliefs, riviere, etang, pont, sentiers entre
 *    villages) est imprimee sur toute la feuille ; regions, arbres, noms et villages
 *    restent soumis au brouillard ;
 *  - PNJ : pictogrammes seulement a portee de vue du personnage (regle du jeu) ;
 *  - reperes des objectifs de quete en cours : toujours affiches, meme dans une zone
 *    encore masquee, sans jamais reveler le terrain autour ;
 *  - position du personnage : marqueur et nom.
 *
 * Le dessin statique (masque d'exploration) n'est recompose que lorsque la carte est
 * visible et que la grille a change ; la couche dynamique est redessinee a chaque image.
 */
import {
  BAMBOO,
  BRIDGE,
  BUILDINGS,
  MAP_AREAS,
  MAP_CORRIDORS,
  MAP_LABELS,
  MONUMENT,
  MOUNTAINS,
  PATHS,
  RIVER_HALF_WIDTH,
  ROCKS,
  SOURCE_POND,
  TORII,
  TREES,
  riverZ,
} from "../simulation/worldData";
import { MASK_CELL, MASK_H, MASK_W, MASK_X0, MASK_Z0, gridAt } from "../simulation/exploration";
import { INK, PAPER } from "../palette";
import { mapLevel2BlendAt } from "../input/cameraRig";

export type MapObjectiveKind = "target" | "turnin" | "quest";

export interface MapPlayerInfo {
  x: number;
  z: number;
  facing: number;
  name: string;
}

export interface MapNpcInfo {
  x: number;
  z: number;
  name: string;
  robe: string;
  marker: "quest" | "turnin" | null;
}

export interface MapObjectiveInfo {
  x: number;
  z: number;
  kind: MapObjectiveKind;
}

export interface MapDynamicState {
  player: MapPlayerInfo;
  npcs: MapNpcInfo[];
  objectives: MapObjectiveInfo[];
  time: number;
}

export interface MapRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MapInfo {
  scale: number;
  centerX: number;
  centerY: number;
  panX: number;
  panY: number;
  visible: boolean;
  opacity: number;
  dirty: boolean;
  /** Niveau de carte actif : 1 = carte detaillee, 2 = carte regionale simplifiee. */
  level: 1 | 2;
  /** Fondu vers le niveau 2 : 0 = niveau 1, 1 = niveau 2. */
  levelBlend: number;
  /** Feuille de parchemin du niveau actif (pixels CSS). */
  sheet: MapRect;
  /** Etendue monde couverte par le niveau actif. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface MapView {
  setViewport(width: number, height: number): void;
  /** Zoom courant de la camera : choisit le niveau de carte et le fondu entre les deux. */
  setZoom(zoom: number): void;
  setVisible(visible: boolean, opacity: number): void;
  visible(): boolean;
  opacity(): number;
  level(): 1 | 2;
  levelBlend(): number;
  pan(): { x: number; y: number };
  resetPan(): void;
  panByPixels(dx: number, dy: number): void;
  /** La grille d'exploration ou les zones connues ont change : le calque sera recalcule. */
  invalidate(): void;
  draw(state: MapDynamicState, explored: Uint8Array, known: Uint8Array): void;
  screenToWorld(clientX: number, clientY: number): { x: number; z: number };
  worldToScreen(x: number, z: number): { x: number; y: number };
  info(): MapInfo;
}

// --- Niveau 1 : carte detaillee, a l'echelle d'origine ------------------------------
// Fenetre monde couverte par la carte (tout le territoire jouable + marges). Le bord
// est elargi a l'est (82) pour qu'Akatsuki (x 48..76) ne touche jamais le cadre.
const L1_MIN_X = -48;
const L1_MAX_X = 82;
const L1_MIN_Z = -95;
const L1_MAX_Z = 18;
/** Marge de la feuille de parchemin autour de la fenetre monde (unites monde). */
const L1_SHEET_MARGIN = 2;

// --- Niveau 2 : carte regionale simplifiee ------------------------------------------
// La geographie (trois villages, vallees, reliefs) tient dans ce cadre, avec ses marges :
// Akatsuki a l'est, Yukimura au nord et Vicus Kitsune au sud restent entiers. Le cadre est
// ajuste au contenu pour que la feuille, de meme proportion, remplisse la carte.
const L2_MIN_X = -54;
const L2_MAX_X = 82;
const L2_MIN_Z = -98;
const L2_MAX_Z = 24;
/** Marge entre le bord de la feuille et la geographie (pixels CSS). */
const L2_PAD = 14;

/** Part du cadre que le glisse de la carte peut parcourir au maximum (chaque cote). */
const MAP_PAN_FRACTION = 0.22;

// --- Palette de la carte (lavis pastel accordes au parchemin du jeu) ---
const AREA_FILL: Record<string, string> = {
  village: "#ead9b0",
  bois: "#cfdfb8",
  est: "#d9e6c1",
  ouest: "#e3e6bb",
  sources: "#cfe3dc",
  colline: "#dfe2bf",
  yukimura: "#dbe7f2",
  akatsuki: "#f2e2cf",
};
const CORRIDOR_FILL = "#d5e2bd";
const SHEET_FILL = "#f8f1e0";
const RIVER_FILL = "#c4ddd9";
const RIVER_INK = "#7fa39f";
const PATH_COLOR = "#b9a175";
const BRIDGE_FILL = "#dcbd90";
const ROCK_FILL = "#d2cbbb";
const TREE_FILL: Record<string, string> = {
  broad: "#b7cfa0",
  pine: "#a7c19a",
  blossom: "#eac3c6",
  sacred: "#96b58e",
};
const BAMBOO_INK = "#86a67f";
const TORII_INK = "#c9614f";
const PLAYER_COLOR = "#b5462f";
const OBJECTIVE_COLOR: Record<MapObjectiveKind, { fill: string; halo: string }> = {
  target: { fill: "#e2b24a", halo: "rgba(216, 171, 69, 0.24)" },
  turnin: { fill: "#5f8fd0", halo: "rgba(95, 143, 208, 0.22)" },
  quest: { fill: "#d96a5a", halo: "rgba(217, 106, 90, 0.22)" },
};
const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';
const MOUNTAIN_FILL = "#e6dfcc";
const MOUNTAIN_SHADE = "#d3cbb5";

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function haloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fill: string,
  halo = "rgba(248, 241, 224, 0.92)",
): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 11);
  ctx.strokeStyle = halo;
  ctx.lineWidth = Math.max(2.4, size * 0.34);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Taille de police reduite jusqu'a tenir dans maxWidth (sans descendre sous minSize). */
function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  base: number,
  maxWidth: number,
  minSize: number,
  style: string,
): number {
  let size = base;
  while (size > minSize) {
    ctx.font = `${style} ${size}px ${SERIF}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 0.5;
  }
  return size;
}

function makeMaskCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = MASK_W;
  c.height = MASK_H;
  return c;
}

// --- Formes organiques (lavis des quartiers, sans ovales) ---------------------------

interface WorldPoint {
  x: number;
  z: number;
}

const shapeCache = new Map<string, WorldPoint[]>();

/** Nombre pseudo-aleatoire deterministe dans [0, 1) tire d'une cle texte. */
function seedNumber(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Contour organique ferme : une base elliptique se deforme en lobes deterministes
 * (meme graine = meme forme). Les lobes ne font que s'ajouter (facteur >= 1) : la forme
 * dessinee contient toujours l'ellipse de reference, donc le quartier jouable. Le relief
 * regle l'amplitude maximale des lobes (0.13 pour les quartiers, davantage au niveau 2).
 */
function blobPoints(seed: string, cx: number, cz: number, rx: number, rz: number, relief = 0.13, n = 96): WorldPoint[] {
  const base = seedNumber(seed) * Math.PI * 2;
  const pts: WorldPoint[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const l2 = 0.5 + 0.5 * Math.sin(2 * a + base + 0.7);
    const l3 = 0.5 + 0.5 * Math.sin(3 * a + base * 1.7 + 2.1);
    const l5 = 0.5 + 0.5 * Math.sin(5 * a + base * 2.3 + 4.0);
    const l7 = 0.5 + 0.5 * Math.sin(7 * a + base * 3.1 + 1.2);
    const f = 1 + relief * (0.42 * l2 * l2 + 0.32 * l3 * l3 + 0.17 * l5 * l5 + 0.09 * l7 * l7);
    pts.push({ x: cx + Math.cos(a) * rx * f, z: cz + Math.sin(a) * rz * f });
  }
  return pts;
}

function cachedBlob(
  id: string,
  seed: string,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  relief = 0.13,
): WorldPoint[] {
  let pts = shapeCache.get(id);
  if (!pts) {
    pts = blobPoints(seed, cx, cz, rx, rz, relief);
    shapeCache.set(id, pts);
  }
  return pts;
}

/** Trace un contour organique ferme et lisse (courbes passant par les milieux). */
function blobPath(
  ctx: CanvasRenderingContext2D,
  pts: WorldPoint[],
  xOf: (x: number) => number,
  yOf: (z: number) => number,
): void {
  const n = pts.length;
  const px = (i: number): number => xOf(pts[(i + n) % n].x);
  const py = (i: number): number => yOf(pts[(i + n) % n].z);
  ctx.beginPath();
  ctx.moveTo((px(n - 1) + px(0)) / 2, (py(n - 1) + py(0)) / 2);
  for (let i = 0; i < n; i += 1) {
    const cx1 = px(i);
    const cy1 = py(i);
    ctx.quadraticCurveTo(cx1, cy1, (cx1 + px(i + 1)) / 2, (cy1 + py(i + 1)) / 2);
  }
  ctx.closePath();
}

/** Trace la silhouette d'un pic (courbes douces : plus de triangles anguleux). */
function peakSilhouette(ctx: CanvasRenderingContext2D, px: number, py: number, w: number, h: number): void {
  const half = w / 2;
  ctx.beginPath();
  ctx.moveTo(px - half, py);
  ctx.quadraticCurveTo(px - half * 0.5, py - h * 0.34, px - half * 0.16, py - h * 0.66);
  ctx.quadraticCurveTo(px - half * 0.04, py - h * 0.9, px + half * 0.1, py - h * 0.78);
  ctx.quadraticCurveTo(px + half * 0.3, py - h * 0.54, px + half * 0.62, py - h * 0.24);
  ctx.quadraticCurveTo(px + half * 0.82, py - h * 0.08, px + half, py);
  ctx.closePath();
}

/** Petit pic de montagne (lavis + encre + versant ombre) pour la carte regionale. */
function drawPeak(ctx: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, shadeRight: boolean): void {
  const half = w / 2;
  peakSilhouette(ctx, px, py, w, h);
  ctx.fillStyle = MOUNTAIN_FILL;
  ctx.fill();
  // Versant ombre, contenu dans la silhouette (lavis leger, sans hachure dure).
  ctx.save();
  ctx.clip();
  ctx.fillStyle = MOUNTAIN_SHADE;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  if (shadeRight) {
    ctx.moveTo(px - half * 0.02, py - h * 0.86);
    ctx.quadraticCurveTo(px + half * 0.36, py - h * 0.42, px + half * 0.8, py);
    ctx.lineTo(px - half, py);
    ctx.lineTo(px - half, py - h);
    ctx.closePath();
  } else {
    ctx.moveTo(px - half * 0.02, py - h * 0.86);
    ctx.quadraticCurveTo(px - half * 0.42, py - h * 0.4, px - half * 0.86, py);
    ctx.lineTo(px + half, py);
    ctx.lineTo(px + half, py - h);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
  // Contour encre de la silhouette.
  peakSilhouette(ctx, px, py, w, h);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.48;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// --- Carte regionale (niveau 2) : geographie ----------------------------------------

/** Grandes regions naturelles du niveau 2 (lavis organiques plus larges que les zones jouables). */
const L2_REGIONS: { id: string; cx: number; cz: number; rx: number; rz: number; fill: string }[] = [
  { id: "bois", cx: 1, cz: -26.5, rx: 27.5, rz: 14.5, fill: "#c8dcb0" },
  { id: "vergers", cx: -31.5, cz: 4, rx: 16.5, rz: 13.5, fill: "#e4e7bd" },
  { id: "bocage", cx: 31.5, cz: 2.5, rx: 17.5, rz: 13.5, fill: "#d6e4bd" },
  { id: "sources", cx: 1, cz: -51.5, rx: 27.5, rz: 12, fill: "#cfe3dc" },
  { id: "colline", cx: 36.5, cz: -29, rx: 15.5, rz: 13.5, fill: "#e0dfbd" },
];

/** Sentiers du niveau 2 : liaisons entre villages, hors rues internes. */
const L2_TRAILS: WorldPoint[][] = [
  // Vicus Kitsune -> pont -> carrefour du bois -> sources -> Yukimura
  [
    { x: 4, z: -12.0 }, { x: 4, z: -14.1 }, { x: 4, z: -18.2 }, { x: 4, z: -21.4 },
    { x: 1.4, z: -25.4 }, { x: -0.6, z: -29.6 }, { x: -1.2, z: -33.0 }, { x: -2.0, z: -36.2 },
    { x: -2.4, z: -39.4 }, { x: -2.2, z: -43.4 }, { x: -1.2, z: -47.4 }, { x: 0.6, z: -50.6 },
    { x: 3.0, z: -54.0 }, { x: 2.6, z: -58.0 }, { x: 2.0, z: -62.0 }, { x: 1.3, z: -67.2 },
  ],
  // Carrefour du bois -> bosquet -> colline aux carillons -> Akatsuki
  [
    { x: 4, z: -21.4 }, { x: 8.8, z: -20.4 }, { x: 12.6, z: -21.6 }, { x: 15.4, z: -23.8 },
    { x: 19.0, z: -25.8 }, { x: 22.6, z: -27.1 }, { x: 25.6, z: -27.2 }, { x: 29.2, z: -27.0 },
    { x: 33.4, z: -27.8 }, { x: 38.2, z: -29.2 }, { x: 42.6, z: -30.4 }, { x: 46.4, z: -29.6 },
    { x: 49.6, z: -29.1 },
  ],
  // Vicus Kitsune -> bocage de l'est
  [{ x: 18.4, z: 2.4 }, { x: 23.4, z: 2.2 }, { x: 28.0, z: 2.2 }, { x: 33.4, z: 2.4 }],
  // Vicus Kitsune -> vergers de l'ouest
  [{ x: -18.6, z: 3.9 }, { x: -24.4, z: 3.8 }, { x: -30.4, z: 4.0 }, { x: -36.0, z: 4.2 }],
];

/** Noms des regions naturelles au niveau 2 (les villages ont leur propre cartouche). */
const L2_LABELS: { id: string; text: string; x: number; z: number }[] = [
  { id: "bois", text: "Bois du Grand Renard", x: -1, z: -36.6 },
  { id: "sources", text: "Sources du Grand Renard", x: -4, z: -59.6 },
  { id: "colline", text: "Colline aux carillons", x: 36.5, z: -43.5 },
  { id: "ouest", text: "Vergers de l'ouest", x: -31.5, z: -2.0 },
  { id: "est", text: "Bocage de l'est", x: 31.5, z: 10.8 },
];

/** Villages simplifies du niveau 2 : un embleme (lavis + torii), sans maisons ni rues. */
type VillageEmblem = "torii" | "snow" | "sun";
const L2_VILLAGES: {
  id: string;
  label: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
  wash: string;
  emblem: VillageEmblem;
  labelDz: number;
}[] = [
  { id: "village", label: "Vicus Kitsune", x: 0, z: 1.5, rx: 19, rz: 14, wash: AREA_FILL.village, emblem: "torii", labelDz: 8.4 },
  { id: "yukimura", label: "Yukimura", x: 1, z: -79, rx: 15, rz: 12, wash: AREA_FILL.yukimura, emblem: "snow", labelDz: 7.2 },
  { id: "akatsuki", label: "Akatsuki", x: 62, z: -29, rx: 14, rz: 12, wash: AREA_FILL.akatsuki, emblem: "sun", labelDz: 7.0 },
];

/** Semis deterministe de points dans une ellipse (spirale doree). */
function scatter(seed: string, cx: number, cz: number, rx: number, rz: number, count: number): WorldPoint[] {
  const out: WorldPoint[] = [];
  const base = seedNumber(seed) * Math.PI * 2;
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.5) / count;
    const ang = i * 2.399963 + base;
    const r = Math.sqrt(u) * 0.8;
    out.push({ x: cx + Math.cos(ang) * rx * r, z: cz + Math.sin(ang) * rz * r });
  }
  return out;
}

export function createMapView(canvas: HTMLCanvasElement): MapView {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponible pour la carte");
  // Calques statiques : niveau 1 (carte detaillee) et niveau 2 (carte regionale).
  const layer = document.createElement("canvas");
  const lctx = layer.getContext("2d")!;
  const layer2 = document.createElement("canvas");
  const l2ctx = layer2.getContext("2d")!;
  const terrain = document.createElement("canvas");
  const tctx = terrain.getContext("2d")!;
  const terrain2 = document.createElement("canvas");
  const t2ctx = terrain2.getContext("2d")!;
  const tmp = document.createElement("canvas");
  const tmpCtx = tmp.getContext("2d")!;
  const maskExplored = makeMaskCanvas();
  const maskKnown = makeMaskCanvas();
  const maskUnion = makeMaskCanvas();

  let cssW = 1;
  let cssH = 1;
  let dpr = 1;
  let panPX = 0;
  let panPY = 0;
  let viewVisible = false;
  let viewOpacity = 0;
  let dirty = true;
  let zoomNow = 1;
  let levelBlend = 0;

  interface Frame {
    scale: number;
    /** Point ecran ou tombe le centre monde (wcx, wcz). */
    cx: number;
    cy: number;
    wcx: number;
    wcz: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    sheetL: number;
    sheetT: number;
    sheetR: number;
    sheetB: number;
  }

  const frameOf = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    scale: number,
    cx: number,
    cy: number,
    sheet: MapRect,
  ): Frame => ({
    scale,
    cx,
    cy,
    wcx: (minX + maxX) / 2,
    wcz: (minZ + maxZ) / 2,
    minX,
    maxX,
    minZ,
    maxZ,
    sheetL: sheet.left,
    sheetT: sheet.top,
    sheetR: sheet.right,
    sheetB: sheet.bottom,
  });

  let view1: Frame = frameOf(L1_MIN_X, L1_MAX_X, L1_MIN_Z, L1_MAX_Z, 1, 0, 0, { left: 0, top: 0, right: 1, bottom: 1 });
  let view2: Frame = view1;
  // Cadre courant des fonctions X / Y / S (change avant chaque calque : niveau 1, niveau 2).
  let T: Frame = view1;

  const activeFrame = (): Frame => (levelBlend >= 0.5 ? view2 : view1);
  const activeLevel = (): 1 | 2 => (levelBlend >= 0.5 ? 2 : 1);

  const X = (x: number): number => T.cx + (x - T.wcx) * T.scale;
  const Y = (z: number): number => T.cy + (z - T.wcz) * T.scale;
  const S = (u: number): number => u * T.scale;

  const clampMapPan = (): void => {
    const maxX = cssW * MAP_PAN_FRACTION;
    const maxY = cssH * MAP_PAN_FRACTION;
    panPX = Math.max(-maxX, Math.min(maxX, panPX));
    panPY = Math.max(-maxY, Math.min(maxY, panPY));
  };

  const layout = (): void => {
    const aspect = cssW / cssH;
    const compact = aspect < 1.25;
    // Laisse la place au HUD du haut (bandeau, menu, carte de quete) et du bas (actions, camera).
    const top = compact ? 196 : 74;
    const bottom = compact ? 132 : 92;
    const side = 16;
    const availW = Math.max(40, cssW - side * 2);
    const availH = Math.max(40, cssH - top - bottom);

    // Niveau 1 : la feuille entoure le territoire detaille (marge de 2 unites).
    const w1 = L1_MAX_X - L1_MIN_X;
    const d1 = L1_MAX_Z - L1_MIN_Z;
    const s1 = Math.min(availW / w1, availH / d1);
    const c1x = cssW / 2;
    const c1y = top + availH / 2;
    const w1cx = (L1_MIN_X + L1_MAX_X) / 2;
    const w1cz = (L1_MIN_Z + L1_MAX_Z) / 2;
    view1 = frameOf(L1_MIN_X, L1_MAX_X, L1_MIN_Z, L1_MAX_Z, s1, c1x, c1y, {
      left: c1x + (L1_MIN_X - L1_SHEET_MARGIN - w1cx) * s1,
      top: c1y + (L1_MIN_Z - L1_SHEET_MARGIN - w1cz) * s1,
      right: c1x + (L1_MAX_X + L1_SHEET_MARGIN - w1cx) * s1,
      bottom: c1y + (L1_MAX_Z + L1_SHEET_MARGIN - w1cz) * s1,
    });

    // Niveau 2 : feuille de meme proportion que la geographie, la plus grande possible
    // dans la zone libre (bureau : limitee en hauteur, tablette : limitee en largeur).
    const aspect2 = (L2_MAX_X - L2_MIN_X) / (L2_MAX_Z - L2_MIN_Z);
    let sheetW = availW;
    let sheetH = sheetW / aspect2;
    if (sheetH > availH) {
      sheetH = availH;
      sheetW = sheetH * aspect2;
    }
    const sheetL = Math.round((cssW - sheetW) / 2);
    const sheetT = Math.round(top + (availH - sheetH) / 2);
    const sheetR = sheetL + Math.round(sheetW);
    const sheetB = sheetT + Math.round(sheetH);
    const s2 = Math.min(
      (sheetR - sheetL - L2_PAD * 2) / (L2_MAX_X - L2_MIN_X),
      (sheetB - sheetT - L2_PAD * 2) / (L2_MAX_Z - L2_MIN_Z),
    );
    view2 = frameOf(L2_MIN_X, L2_MAX_X, L2_MIN_Z, L2_MAX_Z, s2, (sheetL + sheetR) / 2, (sheetT + sheetB) / 2, {
      left: sheetL,
      top: sheetT,
      right: sheetR,
      bottom: sheetB,
    });

    T = activeFrame();
    clampMapPan();
    dirty = true;
  };

  // --- Riviere, etang, pont (communs aux deux niveaux) --------------------------------
  const drawRiver = (target: CanvasRenderingContext2D, over = 2): void => {
    const x0 = T.minX - over;
    const x1 = T.maxX + over;
    target.beginPath();
    let first = true;
    for (let x = x0; x <= x1; x += 1.5) {
      const py = Y(riverZ(x) - RIVER_HALF_WIDTH);
      if (first) {
        target.moveTo(X(x), py);
        first = false;
      } else target.lineTo(X(x), py);
    }
    for (let x = x1; x >= x0; x -= 1.5) {
      target.lineTo(X(x), Y(riverZ(x) + RIVER_HALF_WIDTH));
    }
    target.closePath();
    target.fillStyle = RIVER_FILL;
    target.fill();
    target.lineWidth = 1.1;
    target.strokeStyle = RIVER_INK;
    target.globalAlpha = 0.9;
    target.stroke();
    // Hachures legeres de l'eau (deux lignes ondulees).
    target.lineWidth = 0.8;
    target.globalAlpha = 0.42;
    for (const off of [-0.75, 0.65]) {
      target.beginPath();
      let start = true;
      for (let x = x0; x <= x1; x += 1.5) {
        const py = Y(riverZ(x) + off);
        if (start) {
          target.moveTo(X(x), py);
          start = false;
        } else target.lineTo(X(x), py);
      }
      target.stroke();
    }
    target.globalAlpha = 1;
  };

  const drawPond = (target: CanvasRenderingContext2D): void => {
    const px = X(SOURCE_POND.x);
    const py = Y(SOURCE_POND.z);
    const r = S(SOURCE_POND.r);
    target.beginPath();
    target.ellipse(px, py, r, r * 0.82, 0, 0, Math.PI * 2);
    target.fillStyle = RIVER_FILL;
    target.fill();
    target.lineWidth = 1.1;
    target.strokeStyle = RIVER_INK;
    target.globalAlpha = 0.9;
    target.stroke();
    target.globalAlpha = 0.42;
    target.lineWidth = 0.8;
    for (const k of [-0.35, 0.15]) {
      target.beginPath();
      target.moveTo(px - r * 0.55, py + r * k);
      target.quadraticCurveTo(px, py + r * (k - 0.22), px + r * 0.55, py + r * k);
      target.stroke();
    }
    target.globalAlpha = 1;
  };

  const drawBridge = (target: CanvasRenderingContext2D): void => {
    const bz = riverZ(BRIDGE.x);
    const bw = S(BRIDGE.halfWidth * 2);
    const bh = S((BRIDGE.halfLength + 0.2) * 2);
    const bx = X(BRIDGE.x) - bw / 2;
    const by = Y(bz) - bh / 2;
    target.fillStyle = BRIDGE_FILL;
    target.fillRect(bx, by, bw, bh);
    target.lineWidth = 1.1;
    target.strokeStyle = INK;
    target.strokeRect(bx, by, bw, bh);
    target.globalAlpha = 0.5;
    target.lineWidth = 0.8;
    for (let k = 1; k < 4; k += 1) {
      target.beginPath();
      target.moveTo(bx, by + (bh * k) / 4);
      target.lineTo(bx + bw, by + (bh * k) / 4);
      target.stroke();
    }
    target.globalAlpha = 1;
  };

  // ================================================================================
  // NIVEAU 1 : carte detaillee (territoire, maisons, chemins, habitants)
  // ================================================================================
  const drawCorridors1 = (): void => {
    tctx.fillStyle = CORRIDOR_FILL;
    for (const c of MAP_CORRIDORS) {
      const w = c.x1 - c.x0;
      const h = c.z1 - c.z0;
      const x = X(c.x0);
      const y = Y(c.z0);
      const pw = S(w);
      const ph = S(h);
      // Passage prolonge de chaque cote pour rejoindre les formes organiques des quartiers.
      const long = w >= h;
      const ext = S(1.1);
      const rad = Math.min(long ? ph : pw, S(2.2)) / 2;
      if (long) roundRectPath(tctx, x - ext, y, pw + ext * 2, ph, rad);
      else roundRectPath(tctx, x, y - ext, pw, ph + ext * 2, rad);
      tctx.fill();
    }
  };

  const drawAreas1 = (): void => {
    // Quartiers : lavis pastel sur forme organique, contour encre, liseré pointillé.
    for (const area of MAP_AREAS) {
      const outer = cachedBlob(`l1:${area.id}`, `l1-${area.id}`, area.x, area.z, area.rx, area.rz);
      blobPath(tctx, outer, X, Y);
      tctx.fillStyle = AREA_FILL[area.id] ?? "#dbe4c6";
      tctx.fill();
      tctx.lineWidth = 1.6;
      tctx.strokeStyle = INK;
      tctx.globalAlpha = 0.8;
      tctx.stroke();
      tctx.globalAlpha = 0.3;
      tctx.lineWidth = 0.9;
      tctx.setLineDash([Math.max(2, S(0.55)), Math.max(1.5, S(0.42))]);
      const inner = cachedBlob(`l1:${area.id}:in`, `l1-${area.id}`, area.x, area.z, area.rx * 0.93, area.rz * 0.93);
      blobPath(tctx, inner, X, Y);
      tctx.stroke();
      tctx.setLineDash([]);
      tctx.globalAlpha = 1;
    }
  };

  const drawPaths = (): void => {
    tctx.strokeStyle = PATH_COLOR;
    tctx.lineWidth = Math.max(1.1, S(0.36));
    tctx.lineCap = "round";
    tctx.lineJoin = "round";
    tctx.setLineDash([Math.max(1.8, S(0.55)), Math.max(1.4, S(0.42))]);
    for (const path of PATHS) {
      tctx.beginPath();
      path.forEach((p, i) => {
        if (i === 0) tctx.moveTo(X(p.x), Y(p.z));
        else tctx.lineTo(X(p.x), Y(p.z));
      });
      tctx.stroke();
    }
    tctx.setLineDash([]);
    tctx.lineCap = "butt";
  };

  const drawBuilding = (b: (typeof BUILDINGS)[number]): void => {
    const bx = X(b.x);
    const by = Y(b.z);
    const w = Math.max(6, S(b.hw * 2));
    const h = Math.max(6, S(b.hd * 2));
    const x0 = bx - w / 2;
    const y0 = by - h / 2;
    const tint = b.tint ?? "#f4e8d0";
    const roof = b.roof ?? "#f0a58f";
    tctx.lineWidth = 1.15;
    tctx.strokeStyle = INK;

    roundRectPath(tctx, x0, y0, w, h, Math.min(2.5, w * 0.12));
    tctx.fillStyle = tint;
    tctx.fill();
    tctx.stroke();

    if (b.kind === "house") {
      tctx.beginPath();
      tctx.moveTo(x0 - w * 0.08, y0 + h * 0.44);
      tctx.lineTo(bx, y0 - h * 0.06);
      tctx.lineTo(x0 + w * 1.08, y0 + h * 0.44);
      tctx.closePath();
      tctx.fillStyle = roof;
      tctx.fill();
      tctx.stroke();
    } else if (b.kind === "pagoda") {
      // Pagode : corps etroit et trois toits debordants (chapeaux a bords releves).
      const bw = w * 0.56;
      roundRectPath(tctx, bx - bw / 2, y0 + h * 0.1, bw, h * 0.82, 2);
      tctx.fillStyle = tint;
      tctx.fill();
      tctx.stroke();
      for (let k = 0; k < 3; k += 1) {
        const ww = w * (0.8 + k * 0.1);
        const yy = y0 + h * (0.08 + k * 0.27);
        tctx.beginPath();
        tctx.moveTo(bx - ww / 2, yy + h * 0.15);
        tctx.lineTo(bx - ww / 2 + ww * 0.14, yy);
        tctx.lineTo(bx + ww / 2 - ww * 0.14, yy);
        tctx.lineTo(bx + ww / 2, yy + h * 0.15);
        tctx.closePath();
        tctx.fillStyle = roof;
        tctx.fill();
        tctx.stroke();
      }
    } else if (b.kind === "stall") {
      const n = 5;
      for (let k = 0; k < n; k += 1) {
        tctx.fillStyle = k % 2 === 0 ? roof : "#fff8ea";
        tctx.fillRect(x0 + (w * k) / n, y0, w / n, h * 0.42);
      }
      tctx.strokeRect(x0, y0, w, h * 0.42);
    } else if (b.kind === "kiosk") {
      tctx.beginPath();
      tctx.moveTo(x0 - w * 0.1, y0 + h * 0.42);
      tctx.lineTo(bx, y0 - h * 0.02);
      tctx.lineTo(x0 + w * 1.1, y0 + h * 0.42);
      tctx.closePath();
      tctx.fillStyle = roof;
      tctx.fill();
      tctx.stroke();
    } else {
      // monument : petit edicule dore
      tctx.fillStyle = roof;
      tctx.fillRect(x0 + w * 0.2, y0 + h * 0.1, w * 0.6, h * 0.3);
      tctx.strokeRect(x0 + w * 0.2, y0 + h * 0.1, w * 0.6, h * 0.3);
    }
  };

  const drawTorii1 = (x: number, z: number, span: number): void => {
    const cx = X(x);
    const cy = Y(z);
    const w = Math.max(9, S(span));
    const h = Math.max(7, S(span * 0.7));
    tctx.strokeStyle = TORII_INK;
    tctx.lineCap = "round";
    tctx.lineWidth = Math.max(1.6, S(0.26));
    tctx.beginPath();
    tctx.moveTo(cx - w / 2, cy - h / 2);
    tctx.lineTo(cx - w / 2, cy + h / 2);
    tctx.moveTo(cx + w / 2, cy - h / 2);
    tctx.lineTo(cx + w / 2, cy + h / 2);
    tctx.stroke();
    tctx.lineWidth = Math.max(2, S(0.32));
    tctx.beginPath();
    tctx.moveTo(cx - w * 0.64, cy - h / 2);
    tctx.lineTo(cx + w * 0.64, cy - h / 2);
    tctx.stroke();
    tctx.lineWidth = Math.max(1.3, S(0.2));
    tctx.beginPath();
    tctx.moveTo(cx - w * 0.5, cy - h * 0.1);
    tctx.lineTo(cx + w * 0.5, cy - h * 0.1);
    tctx.stroke();
    tctx.lineCap = "butt";
  };

  const drawBuildingPictos = (): void => {
    // Monuments et torii (reperes forts de la carte)
    for (const t of TORII) drawTorii1(t.x, t.z, t.span);
    // Petit sanctuaire de la place (hokora)
    {
      const cx = X(MONUMENT.x);
      const cy = Y(MONUMENT.z);
      const w = Math.max(7, S(1.5));
      const h = Math.max(7, S(1.5));
      tctx.fillStyle = "#f3d79a";
      tctx.strokeStyle = INK;
      tctx.lineWidth = 1.1;
      tctx.fillRect(cx - w / 2, cy - h * 0.2, w, h * 0.62);
      tctx.strokeRect(cx - w / 2, cy - h * 0.2, w, h * 0.62);
      tctx.beginPath();
      tctx.moveTo(cx - w * 0.66, cy - h * 0.2);
      tctx.lineTo(cx, cy - h * 0.72);
      tctx.lineTo(cx + w * 0.66, cy - h * 0.2);
      tctx.closePath();
      tctx.fillStyle = TORII_INK;
      tctx.fill();
      tctx.stroke();
    }
    for (const b of BUILDINGS) drawBuilding(b);
  };

  const drawTerrain = (): void => {
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.clearRect(0, 0, cssW, cssH);
    tctx.globalAlpha = 1;
    tctx.setLineDash([]);

    // 1. Passages entre quartiers (sans contour : ils prolongent les zones)
    drawCorridors1();

    // 2. Quartiers : lavis pastel, contour encre, liseré pointillé (hachures légères)
    drawAreas1();

    // 3. Riviere, etang, pont
    drawRiver(tctx);
    drawPond(tctx);
    drawBridge(tctx);

    // 4. Sentiers
    drawPaths();

    // 5. Rochers, arbres, bambous
    for (const r of ROCKS) {
      tctx.beginPath();
      tctx.ellipse(X(r.x), Y(r.z), Math.max(1, S(r.rx)), Math.max(1, S(r.rz)), 0, 0, Math.PI * 2);
      tctx.fillStyle = ROCK_FILL;
      tctx.fill();
      tctx.lineWidth = 0.7;
      tctx.strokeStyle = INK;
      tctx.globalAlpha = 0.5;
      tctx.stroke();
      tctx.globalAlpha = 1;
    }
    for (const t of TREES) {
      const radius = Math.max(1.8, S((t.kind === "sacred" ? 1.3 : 0.62) * t.scale));
      const px = X(t.x);
      const py = Y(t.z);
      tctx.beginPath();
      tctx.arc(px, py, radius, 0, Math.PI * 2);
      tctx.fillStyle = TREE_FILL[t.kind] ?? "#b7cfa0";
      tctx.fill();
      tctx.lineWidth = 0.8;
      tctx.strokeStyle = INK;
      tctx.globalAlpha = 0.6;
      tctx.stroke();
      tctx.globalAlpha = 1;
      // Petit trait de feuillage (hachure legere)
      tctx.beginPath();
      tctx.moveTo(px, py - radius * 0.45);
      tctx.lineTo(px, py + radius * 0.45);
      tctx.strokeStyle = INK;
      tctx.globalAlpha = 0.28;
      tctx.stroke();
      tctx.globalAlpha = 1;
    }
    for (const b of BAMBOO) {
      const n = 6;
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * Math.PI * 2 + b.x * 0.7;
        const rr = b.radius * 0.72 * (0.5 + ((k * 37) % 10) / 20);
        const px = X(b.x + Math.cos(a) * rr);
        const py = Y(b.z + Math.sin(a) * rr);
        const hgt = Math.max(4, S(1.25));
        tctx.beginPath();
        tctx.moveTo(px, py);
        tctx.lineTo(px, py - hgt);
        tctx.strokeStyle = BAMBOO_INK;
        tctx.lineWidth = 1;
        tctx.stroke();
      }
    }

    // 6. Batiments, torii, sanctuaire
    drawBuildingPictos();
  };

  // ================================================================================
  // NIVEAU 2 : carte regionale simplifiee (geographie, villages en emblemes)
  // ================================================================================
  /** Petit torii d'encre (embleme de village au niveau 2). */
  const drawTorii2 = (target: CanvasRenderingContext2D, x: number, z: number, span: number): void => {
    const cx = X(x);
    const cy = Y(z);
    const w = Math.max(16, S(span));
    const h = w * 0.72;
    target.save();
    target.strokeStyle = TORII_INK;
    target.lineCap = "round";
    // Poteaux (legerement rentres vers le haut).
    target.lineWidth = Math.max(2.2, w * 0.095);
    target.beginPath();
    target.moveTo(cx - w * 0.33, cy - h * 0.36);
    target.lineTo(cx - w * 0.4, cy + h * 0.5);
    target.moveTo(cx + w * 0.33, cy - h * 0.36);
    target.lineTo(cx + w * 0.4, cy + h * 0.5);
    target.stroke();
    // Linteau superieur releve aux extremites.
    target.lineWidth = Math.max(2.8, w * 0.125);
    target.beginPath();
    target.moveTo(cx - w * 0.58, cy - h * 0.34);
    target.quadraticCurveTo(cx, cy - h * 0.56, cx + w * 0.58, cy - h * 0.34);
    target.stroke();
    // Traverse.
    target.lineWidth = Math.max(1.8, w * 0.075);
    target.beginPath();
    target.moveTo(cx - w * 0.44, cy - h * 0.12);
    target.lineTo(cx + w * 0.44, cy - h * 0.12);
    target.stroke();
    // Petit cartouche central.
    target.fillStyle = "#f6e7c4";
    target.strokeStyle = INK;
    target.lineWidth = 1;
    target.fillRect(cx - w * 0.055, cy - h * 0.4, w * 0.11, h * 0.2);
    target.strokeRect(cx - w * 0.055, cy - h * 0.4, w * 0.11, h * 0.2);
    target.restore();
  };

  const drawRegionBlob = (target: CanvasRenderingContext2D, id: string, cx: number, cz: number, rx: number, rz: number, fill: string): void => {
    const outer = cachedBlob(`l2:${id}`, `l2-${id}`, cx, cz, rx, rz, 0.16);
    blobPath(target, outer, X, Y);
    target.fillStyle = fill;
    target.fill();
    target.lineWidth = 1.5;
    target.strokeStyle = INK;
    target.globalAlpha = 0.62;
    target.stroke();
    target.globalAlpha = 0.24;
    target.lineWidth = 0.9;
    target.setLineDash([Math.max(2.4, S(0.9)), Math.max(1.8, S(0.66))]);
    const inner = cachedBlob(`l2:${id}:in`, `l2-${id}`, cx, cz, rx * 0.93, rz * 0.93, 0.16);
    blobPath(target, inner, X, Y);
    target.stroke();
    target.setLineDash([]);
    target.globalAlpha = 1;
  };

  const drawTreeGlyph2 = (target: CanvasRenderingContext2D, x: number, z: number, kind: string, scaleFactor = 1): void => {
    const radius = Math.max(2.4, S(1.55)) * scaleFactor;
    const px = X(x);
    const py = Y(z);
    target.beginPath();
    target.arc(px, py, radius, 0, Math.PI * 2);
    target.fillStyle = TREE_FILL[kind] ?? TREE_FILL.broad;
    target.fill();
    target.lineWidth = 0.85;
    target.strokeStyle = INK;
    target.globalAlpha = 0.55;
    target.stroke();
    target.globalAlpha = 0.26;
    target.beginPath();
    target.moveTo(px, py - radius * 0.5);
    target.lineTo(px, py + radius * 0.5);
    target.stroke();
    target.globalAlpha = 1;
  };

  // Terrain du niveau 2 soumis au brouillard : regions, clairiere, arbres, bosquet, colline.
  const drawTerrain2Masked = (): void => {
    t2ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    t2ctx.clearRect(0, 0, cssW, cssH);
    t2ctx.globalAlpha = 1;
    t2ctx.setLineDash([]);

    // 1. Grandes regions naturelles (lavis organiques, plus de quartiers en ovales).
    for (const r of L2_REGIONS) drawRegionBlob(t2ctx, r.id, r.cx, r.cz, r.rx, r.rz, r.fill);

    // Clairiere du renardeau (clairiere claire dans le bois).
    {
      const outer = cachedBlob("l2:clairiere", "l2-clairiere", -12.4, -26.6, 5.4, 3.6);
      blobPath(t2ctx, outer, X, Y);
      t2ctx.fillStyle = "#dce8c6";
      t2ctx.fill();
      t2ctx.lineWidth = 1.1;
      t2ctx.strokeStyle = INK;
      t2ctx.globalAlpha = 0.35;
      t2ctx.stroke();
      t2ctx.globalAlpha = 1;
    }

    // 2. Bois, vergers, bocage : arbres semes ; colline : courbes de niveau ; sources : roseaux.
    scatter("l2-bois", 1, -26.5, 26, 13.5, 26).forEach((p, i) => {
      if (Math.hypot(p.x - 4, p.z + 24) < 4.2) return; // laisse le carrefour des sentiers lisible
      if (Math.hypot(p.x + 12.4, p.z + 26.6) < 4.6) return; // clairiere
      drawTreeGlyph2(t2ctx, p.x, p.z, i % 5 === 0 ? "blossom" : i % 3 === 0 ? "pine" : "broad");
    });
    scatter("l2-vergers", -31.5, 4, 15, 12, 13).forEach((p, i) => {
      drawTreeGlyph2(t2ctx, p.x, p.z, i % 3 === 0 ? "broad" : "blossom");
    });
    scatter("l2-bocage", 31.5, 2.5, 16, 12, 13).forEach((p, i) => {
      drawTreeGlyph2(t2ctx, p.x, p.z, i % 4 === 0 ? "blossom" : i % 3 === 0 ? "pine" : "broad");
    });
    // Bosquet de bambous (traits dresses) et arbre sacre du sanctuaire.
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * Math.PI * 2 + 0.5;
      const rr = S(2.6) * (0.45 + ((k * 29) % 10) / 20);
      const bx = X(16.2) + Math.cos(a) * rr;
      const bz = Y(-23.2) + Math.sin(a) * rr * 0.7;
      const hgt = Math.max(5, S(1.9));
      t2ctx.beginPath();
      t2ctx.moveTo(bx, bz);
      t2ctx.lineTo(bx, bz - hgt);
      t2ctx.strokeStyle = BAMBOO_INK;
      t2ctx.lineWidth = 1.1;
      t2ctx.stroke();
    }
    drawTreeGlyph2(t2ctx, 6, -34.6, "sacred", 1.35);
    drawTorii2(t2ctx, 6, -30.6, 2.2);

    // Colline aux carillons : courbes de niveau.
    const contours: [number, number, number][] = [
      [0, 9.5, 5.2],
      [0.5, 5.8, 3.1],
      [0.8, 2.4, 1.4],
    ];
    for (const [dz, rx, rz] of contours) {
      const ring = cachedBlob(`l2:colline:${rx}`, `l2-colline-${rx}`, 36.5, -32.2 + dz, rx, rz);
      blobPath(t2ctx, ring, X, Y);
      t2ctx.strokeStyle = INK;
      t2ctx.lineWidth = 1;
      t2ctx.globalAlpha = 0.34;
      t2ctx.stroke();
    }
    t2ctx.globalAlpha = 1;

    // Roseaux autour de l'etang des sources.
    for (let k = 0; k < 7; k += 1) {
      const a = 0.7 + k * 0.62;
      const rx = X(SOURCE_POND.x) + Math.cos(a) * S(SOURCE_POND.r + 0.8);
      const ry = Y(SOURCE_POND.z) + Math.sin(a) * S((SOURCE_POND.r + 0.8) * 0.82);
      const hgt = Math.max(4, S(1.25));
      t2ctx.beginPath();
      t2ctx.moveTo(rx, ry);
      t2ctx.lineTo(rx + (k % 2 === 0 ? 1 : -1) * S(0.25), ry - hgt);
      t2ctx.strokeStyle = BAMBOO_INK;
      t2ctx.lineWidth = 1;
      t2ctx.stroke();
    }
  };

  // Reliefs du niveau 2 (cartographie imprimee, hors brouillard) : les montagnes du pourtour.
  const drawReliefs2 = (target: CanvasRenderingContext2D): void => {
    for (const m of MOUNTAINS) {
      if (m.x < L2_MIN_X + 6 || m.x > L2_MAX_X - 6) continue;
      if (m.z < L2_MIN_Z + 6 || m.z > L2_MAX_Z - 6) continue;
      // Laisse libres les coins du cartouche (haut gauche) et de la rose des vents (haut droite).
      if (m.z < L2_MIN_Z + 26 && (m.x < L2_MIN_X + 42 || m.x > L2_MAX_X - 26)) continue;
      const w = S(m.radius * 1.75);
      const h = S(m.radius * 0.62);
      const px = X(m.x);
      const py = Y(m.z + m.radius * 0.2);
      drawPeak(target, px - w * 0.3, py, w * 0.78, h * 0.82, false);
      drawPeak(target, px + w * 0.3, py + h * 0.04, w * 0.82, h * 0.9, true);
      drawPeak(target, px, py + h * 0.1, w, h, true);
    }
  };

  // Eau et sentiers du niveau 2 (cartographie imprimee, hors brouillard).
  const drawWaterTrails2 = (target: CanvasRenderingContext2D): void => {
    drawRiver(target, L2_PAD / T.scale + 2);
    drawPond(target);
    drawBridge(target);
    // Sentiers reliant les villages (aucune rue interne aux villages).
    target.save();
    target.strokeStyle = PATH_COLOR;
    target.lineWidth = Math.max(1.4, S(0.5));
    target.lineCap = "round";
    target.lineJoin = "round";
    target.setLineDash([Math.max(2.4, S(0.85)), Math.max(1.8, S(0.62))]);
    for (const trail of L2_TRAILS) {
      target.beginPath();
      trail.forEach((p, i) => {
        if (i === 0) target.moveTo(X(p.x), Y(p.z));
        else target.lineTo(X(p.x), Y(p.z));
      });
      target.stroke();
    }
    target.restore();
  };

  // --- Masques d'exploration (1 px = 1 case) -----------------------------------------
  const updateMaskCanvases = (explored: Uint8Array, known: Uint8Array): void => {
    const targets: [HTMLCanvasElement, number][] = [
      [maskExplored, 0],
      [maskKnown, 1],
      [maskUnion, 2],
    ];
    for (const [cv, mode] of targets) {
      const c = cv.getContext("2d")!;
      const img = c.createImageData(MASK_W, MASK_H);
      const d = img.data;
      for (let i = 0; i < MASK_W * MASK_H; i += 1) {
        const e = explored[i] === 255;
        const k = known[i] === 255;
        const on = mode === 0 ? e : mode === 1 ? k : e || k;
        const o = i * 4;
        d[o] = 255;
        d[o + 1] = 255;
        d[o + 2] = 255;
        d[o + 3] = on ? 255 : 0;
      }
      c.putImageData(img, 0, 0);
    }
  };

  const drawMaskOnto = (target: CanvasRenderingContext2D, mask: HTMLCanvasElement): void => {
    target.imageSmoothingEnabled = true;
    target.drawImage(
      mask,
      X(MASK_X0),
      Y(MASK_Z0),
      MASK_W * MASK_CELL * T.scale,
      MASK_H * MASK_CELL * T.scale,
    );
  };

  /** Compose le terrain source a travers un masque (bords adoucis par le lissage) sur le calque. */
  const compositeMasked = (
    target: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    mask: HTMLCanvasElement,
    alpha: number,
  ): void => {
    tmpCtx.setTransform(1, 0, 0, 1, 0, 0);
    tmpCtx.globalAlpha = 1;
    tmpCtx.globalCompositeOperation = "source-over";
    tmpCtx.clearRect(0, 0, tmp.width, tmp.height);
    tmpCtx.drawImage(source, 0, 0);
    tmpCtx.globalCompositeOperation = "destination-in";
    tmpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMaskOnto(tmpCtx, mask);
    tmpCtx.setTransform(1, 0, 0, 1, 0, 0);
    tmpCtx.globalCompositeOperation = "source-over";
    target.save();
    target.globalAlpha = alpha;
    target.imageSmoothingEnabled = true;
    target.drawImage(tmp, 0, 0, cssW, cssH);
    target.restore();
  };

  // --- Feuilles de parchemin et noms --------------------------------------------------
  const sheetRect = (): MapRect => ({ left: T.sheetL, top: T.sheetT, right: T.sheetR, bottom: T.sheetB });

  const drawSheetBase = (target: CanvasRenderingContext2D): MapRect => {
    const r = sheetRect();
    const w = r.right - r.left;
    const h = r.bottom - r.top;
    target.save();
    target.shadowColor = "rgba(42, 31, 22, 0.26)";
    target.shadowBlur = 16;
    target.shadowOffsetY = 4;
    target.fillStyle = SHEET_FILL;
    roundRectPath(target, r.left, r.top, w, h, 12);
    target.fill();
    target.restore();
    target.lineWidth = 2;
    target.strokeStyle = INK;
    roundRectPath(target, r.left, r.top, w, h, 12);
    target.stroke();
    target.lineWidth = 1;
    target.globalAlpha = 0.32;
    roundRectPath(target, r.left + 5, r.top + 5, w - 10, h - 10, 8);
    target.stroke();
    target.globalAlpha = 1;
    return r;
  };

  const drawNorthArrow = (target: CanvasRenderingContext2D, r: MapRect): void => {
    // Repere du nord, en haut a droite de la feuille.
    const nx = r.right - 30;
    const ny = r.top + 16;
    target.strokeStyle = INK;
    target.fillStyle = INK;
    target.lineWidth = 1.4;
    target.beginPath();
    target.moveTo(nx, ny + 22);
    target.lineTo(nx, ny + 2);
    target.moveTo(nx - 4.5, ny + 7);
    target.lineTo(nx, ny + 1);
    target.lineTo(nx + 4.5, ny + 7);
    target.stroke();
    haloText(target, "N", nx, ny + 33, `700 12px ${SERIF}`, INK, SHEET_FILL);
  };

  const drawSheet = (target: CanvasRenderingContext2D): void => {
    const r = drawSheetBase(target);
    drawNorthArrow(target, r);
  };

  const drawLabels = (target: CanvasRenderingContext2D, explored: Uint8Array, known: Uint8Array): void => {
    for (const label of MAP_LABELS) {
      // Un nom n'apparait que si son point d'ancrage est deja explore ou connu.
      if (!gridAt(explored, label.x, label.z) && !gridAt(known, label.x, label.z)) continue;
      // Sur une carte tres reduite, les noms de lieux secondaires se chevaucheraient :
      // seuls les noms de quartiers restent portes.
      if (label.kind === "place" && T.scale < 5) continue;
      const px = X(label.x);
      const py = Y(label.z);
      const base = label.kind === "region" ? Math.min(15, Math.max(9, T.scale * 1.9)) : Math.min(11, Math.max(8, T.scale * 1.35));
      const maxWidth = label.kind === "region" ? Math.max(74, 30 * T.scale) : Math.max(50, 15 * T.scale);
      const style = label.kind === "region" ? "600" : "italic 500";
      const size = fitFontSize(target, label.text, base, maxWidth, 7, style);
      const font = `${style} ${size}px ${SERIF}`;
      haloText(
        target,
        label.text,
        px,
        py,
        font,
        label.kind === "region" ? "rgba(36, 26, 18, 0.88)" : "rgba(72, 56, 39, 0.86)",
      );
    }
  };

  // --- Niveau 2 : noms, emblemes de village, cartouche, rose des vents ----------------
  const drawLabels2 = (target: CanvasRenderingContext2D, explored: Uint8Array, known: Uint8Array): void => {
    for (const label of L2_LABELS) {
      if (!gridAt(explored, label.x, label.z) && !gridAt(known, label.x, label.z)) continue;
      const px = X(label.x);
      const py = Y(label.z);
      const base = Math.min(14, Math.max(10.5, T.scale * 2.9));
      const maxWidth = Math.max(96, 34 * T.scale);
      const size = fitFontSize(target, label.text, base, maxWidth, 9, "italic 500");
      haloText(target, label.text, px, py, `italic 500 ${size}px ${SERIF}`, "rgba(56, 43, 29, 0.84)");
    }
  };

  const drawVillages2 = (target: CanvasRenderingContext2D, explored: Uint8Array, known: Uint8Array): void => {
    for (const v of L2_VILLAGES) {
      // Un village est un embleme entier : il n'apparait que si son ancrage est explore
      // ou connu, et jamais coupe par le bord du brouillard.
      const isExplored = gridAt(explored, v.x, v.z);
      const isKnown = gridAt(known, v.x, v.z);
      if (!isExplored && !isKnown) continue;
      const baseAlpha = isExplored ? 1 : 0.55;
      target.save();
      target.globalAlpha = baseAlpha;

      // Lavis du village (forme organique), contour encre, liseré pointille.
      const outer = cachedBlob(`l2v:${v.id}`, `l2v-${v.id}`, v.x, v.z, v.rx, v.rz, 0.15);
      blobPath(target, outer, X, Y);
      target.fillStyle = v.wash;
      target.fill();
      target.lineWidth = 1.6;
      target.strokeStyle = INK;
      target.globalAlpha = baseAlpha * 0.85;
      target.stroke();
      target.globalAlpha = baseAlpha * 0.28;
      target.lineWidth = 0.9;
      target.setLineDash([Math.max(2.4, S(0.8)), Math.max(1.8, S(0.6))]);
      const inner = cachedBlob(`l2v:${v.id}:in`, `l2v-${v.id}`, v.x, v.z, v.rx * 0.92, v.rz * 0.92, 0.15);
      blobPath(target, inner, X, Y);
      target.stroke();
      target.setLineDash([]);
      target.globalAlpha = baseAlpha;

      // Touches propres a chaque village (sans maisons ni rues).
      if (v.emblem === "sun") {
        // Disque d'aurore derriere le torii.
        const sx = X(v.x);
        const sy = Y(v.z - 1.6);
        const sr = S(4.4);
        target.beginPath();
        target.arc(sx, sy, sr, 0, Math.PI * 2);
        target.fillStyle = "#f3cf8f";
        target.globalAlpha = baseAlpha * 0.62;
        target.fill();
        target.lineWidth = 1.1;
        target.strokeStyle = "rgba(176, 122, 58, 0.75)";
        target.stroke();
        target.globalAlpha = baseAlpha;
      } else if (v.emblem === "snow") {
        // Flocons de neige semes sur le plateau.
        target.strokeStyle = "#7fa6c4";
        target.lineWidth = 1.1;
        target.lineCap = "round";
        for (const p of scatter(`l2snow-${v.id}`, v.x, v.z - 1, v.rx * 0.74, v.rz * 0.72, 9)) {
          const px = X(p.x);
          const py = Y(p.z);
          const rr = Math.max(2.2, S(0.95));
          target.beginPath();
          for (let k = 0; k < 3; k += 1) {
            const a = (k / 3) * Math.PI;
            target.moveTo(px - Math.cos(a) * rr, py - Math.sin(a) * rr);
            target.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
          }
          target.stroke();
        }
        target.lineCap = "butt";
      }

      // Embleme : torii d'encre au centre du village.
      drawTorii2(target, v.x, v.z - 0.4, v.rx * 0.52);

      // Nom du village, sous l'embleme, sur le lavis.
      const size = Math.max(11, Math.min(15.5, T.scale * 3.4));
      haloText(target, v.label, X(v.x), Y(v.z + v.labelDz), `600 ${size}px ${SERIF}`, "rgba(34, 25, 17, 0.9)");
      target.restore();
    }
  };

  const drawCartouche2 = (target: CanvasRenderingContext2D): void => {
    const title = "Les terres kitsune";
    const sub = "Carte des villages";
    const titleFont = `600 ${Math.max(14, Math.min(17, T.scale * 4.4))}px ${SERIF}`;
    const subFont = `italic 500 ${Math.max(10.5, Math.min(12.5, T.scale * 3.2))}px ${SERIF}`;
    target.save();
    target.font = titleFont;
    const tw = target.measureText(title).width;
    target.font = subFont;
    const sw = target.measureText(sub).width;
    const w = Math.max(tw, sw) + 26;
    const h = 50;
    // Cartouche pose en haut a gauche de la feuille, face a la rose des vents.
    const x = view2.sheetL + 12;
    const y = view2.sheetT + 12;
    roundRectPath(target, x, y, w, h, 8);
    target.fillStyle = "rgba(248, 241, 224, 0.95)";
    target.fill();
    target.lineWidth = 1.4;
    target.strokeStyle = INK;
    target.stroke();
    target.lineWidth = 0.8;
    target.globalAlpha = 0.32;
    roundRectPath(target, x + 3.5, y + 3.5, w - 7, h - 7, 5.5);
    target.stroke();
    target.globalAlpha = 1;
    target.textAlign = "left";
    target.textBaseline = "middle";
    target.font = titleFont;
    target.fillStyle = INK;
    target.fillText(title, x + 13, y + 17);
    target.font = subFont;
    target.fillStyle = "rgba(72, 56, 39, 0.86)";
    target.fillText(sub, x + 13, y + 35);
    target.restore();
  };

  const drawCompass2 = (target: CanvasRenderingContext2D): void => {
    const cx = view2.sheetR - 42;
    const cy = view2.sheetT + 46;
    target.save();
    // Cercle discret.
    target.beginPath();
    target.arc(cx, cy, 19, 0, Math.PI * 2);
    target.strokeStyle = INK;
    target.globalAlpha = 0.35;
    target.lineWidth = 1;
    target.stroke();
    target.globalAlpha = 1;
    // Quatre pointes courtes en diagonale puis quatre longues (nord en haut).
    const point = (angle: number, len: number, halfW: number, strong: boolean): void => {
      const dx = Math.sin(angle);
      const dy = -Math.cos(angle);
      const px = Math.cos(angle);
      const py = Math.sin(angle);
      const tipX = cx + dx * len;
      const tipY = cy + dy * len;
      target.beginPath();
      target.moveTo(cx, cy);
      target.lineTo(tipX, tipY);
      target.lineTo(cx - px * halfW, cy - py * halfW);
      target.closePath();
      target.fillStyle = strong ? INK : "#f8f1e0";
      target.fill();
      target.beginPath();
      target.moveTo(cx, cy);
      target.lineTo(tipX, tipY);
      target.lineTo(cx + px * halfW, cy + py * halfW);
      target.closePath();
      target.fillStyle = strong ? "#f8f1e0" : INK;
      target.fill();
      target.lineWidth = 0.8;
      target.strokeStyle = INK;
      target.beginPath();
      target.moveTo(cx, cy);
      target.lineTo(tipX, tipY);
      target.lineTo(cx - px * halfW, cy - py * halfW);
      target.moveTo(cx, cy);
      target.lineTo(tipX, tipY);
      target.lineTo(cx + px * halfW, cy + py * halfW);
      target.stroke();
    };
    for (let k = 0; k < 4; k += 1) point(Math.PI / 4 + (k * Math.PI) / 2, 10, 2.6, k % 2 === 0);
    for (let k = 0; k < 4; k += 1) point((k * Math.PI) / 2, 17, 4.2, k % 2 === 0);
    haloText(target, "N", cx, cy - 30, `700 12px ${SERIF}`, INK, SHEET_FILL);
    target.restore();
  };

  // --- Calque statique (feuilles + terrains masques + noms et emblemes) ---------------
  const rebuild = (explored: Uint8Array, known: Uint8Array): void => {
    dirty = false;
    updateMaskCanvases(explored, known);

    // --- Niveau 1 : carte detaillee ---
    T = view1;
    drawTerrain();
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.clearRect(0, 0, cssW, cssH);
    drawSheet(lctx);
    // Zones connues non visitees : meme terrain sous un voile de papier clair.
    compositeMasked(lctx, terrain, maskKnown, 0.46);
    // Terrain explore : dessin net par-dessus.
    compositeMasked(lctx, terrain, maskExplored, 1);
    drawLabels(lctx, explored, known);
    lctx.setTransform(1, 0, 0, 1, 0, 0);

    // --- Niveau 2 : carte regionale simplifiee ---
    T = view2;
    drawTerrain2Masked();
    l2ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    l2ctx.clearRect(0, 0, cssW, cssH);
    drawSheetBase(l2ctx);
    // Tout le dessin du niveau 2 reste dans la feuille (bords arrondis).
    const r2 = sheetRect();
    l2ctx.save();
    roundRectPath(l2ctx, r2.left, r2.top, r2.right - r2.left, r2.bottom - r2.top, 12);
    l2ctx.clip();
    drawReliefs2(l2ctx);
    compositeMasked(l2ctx, terrain2, maskKnown, 0.46);
    compositeMasked(l2ctx, terrain2, maskExplored, 1);
    drawWaterTrails2(l2ctx);
    l2ctx.restore();
    drawLabels2(l2ctx, explored, known);
    drawVillages2(l2ctx, explored, known);
    drawCartouche2(l2ctx);
    drawCompass2(l2ctx);
    l2ctx.setTransform(1, 0, 0, 1, 0, 0);

    T = activeFrame();
  };

  // --- Couche dynamique (PNJ visibles, reperes de quete, personnage) -----------------
  const drawNpcMarker = (target: CanvasRenderingContext2D, px: number, py: number, npc: MapNpcInfo): void => {
    const r = Math.max(3.2, Math.min(5, T.scale * 0.62));
    target.lineWidth = 1;
    target.strokeStyle = INK;
    // Buste : epaules dans la couleur de la robe, tete claire (pictogramme seul, sans nom).
    target.beginPath();
    target.moveTo(px - r * 0.95, py + r * 0.9);
    target.quadraticCurveTo(px - r, py - r * 0.1, px, py - r * 0.15);
    target.quadraticCurveTo(px + r, py - r * 0.1, px + r * 0.95, py + r * 0.9);
    target.closePath();
    target.fillStyle = npc.robe;
    target.fill();
    target.stroke();
    target.beginPath();
    target.arc(px, py - r * 0.95, r * 0.55, 0, Math.PI * 2);
    target.fillStyle = "#fdf0d8";
    target.fill();
    target.stroke();
  };

  const drawObjectiveMarker = (target: CanvasRenderingContext2D, px: number, py: number, kind: MapObjectiveKind, time: number): void => {
    const pulse = 1 + Math.sin(time * 3.2) * 0.08;
    const r = Math.max(5.2, Math.min(8, T.scale * 1.1)) * pulse;
    const colors = OBJECTIVE_COLOR[kind];
    target.beginPath();
    target.arc(px, py, r * 1.9, 0, Math.PI * 2);
    target.fillStyle = colors.halo;
    target.fill();
    target.beginPath();
    target.moveTo(px, py - r);
    target.lineTo(px + r, py);
    target.lineTo(px, py + r);
    target.lineTo(px - r, py);
    target.closePath();
    target.fillStyle = colors.fill;
    target.fill();
    target.lineWidth = 1.4;
    target.strokeStyle = INK;
    target.stroke();
    target.beginPath();
    target.arc(px, py, r * 0.32, 0, Math.PI * 2);
    target.fillStyle = "#fff8e8";
    target.fill();
  };

  const drawPlayerMarker = (target: CanvasRenderingContext2D, px: number, py: number, player: MapPlayerInfo, time: number): void => {
    // Halo discret qui pulse doucement.
    target.beginPath();
    target.arc(px, py, Math.max(9, 11 + Math.sin(time * 2.4) * 1.4), 0, Math.PI * 2);
    target.fillStyle = "rgba(181, 70, 47, 0.16)";
    target.fill();
    // Pointe d'orientation (le personnage regarde (sin(facing), cos(facing)) dans le monde).
    const dirX = Math.sin(player.facing);
    const dirY = Math.cos(player.facing);
    const ang = Math.atan2(dirY, dirX);
    target.save();
    target.translate(px, py);
    target.rotate(ang);
    target.beginPath();
    target.moveTo(10.5, 0);
    target.lineTo(2, 3.6);
    target.lineTo(2, -3.6);
    target.closePath();
    target.fillStyle = PLAYER_COLOR;
    target.fill();
    target.lineWidth = 1.2;
    target.strokeStyle = "#fff8ea";
    target.stroke();
    target.restore();
    // Disque du personnage.
    target.beginPath();
    target.arc(px, py, 5.4, 0, Math.PI * 2);
    target.fillStyle = PLAYER_COLOR;
    target.fill();
    target.lineWidth = 2;
    target.strokeStyle = "#fff8ea";
    target.stroke();
    target.lineWidth = 1;
    target.strokeStyle = INK;
    target.beginPath();
    target.arc(px, py, 6.5, 0, Math.PI * 2);
    target.stroke();
    const size = Math.max(9, Math.min(12, T.scale * 1.35));
    haloText(target, player.name, px, py - 14 - size * 0.35, `700 ${size}px ${SERIF}`, INK);
  };

  const drawDynamic = (target: CanvasRenderingContext2D, dyn: MapDynamicState): void => {
    for (const npc of dyn.npcs) drawNpcMarker(target, X(npc.x), Y(npc.z), npc);
    for (const npc of dyn.npcs) {
      if (npc.marker) drawObjectiveMarker(target, X(npc.x), Y(npc.z) - Math.max(10, T.scale * 1.8), npc.marker, dyn.time);
    }
    for (const obj of dyn.objectives) drawObjectiveMarker(target, X(obj.x), Y(obj.z), obj.kind, dyn.time);
    drawPlayerMarker(target, X(dyn.player.x), Y(dyn.player.z), dyn.player, dyn.time);
  };

  // --- Interface ---------------------------------------------------------------------
  return {
    setViewport(w: number, h: number) {
      cssW = Math.max(1, w);
      cssH = Math.max(1, h);
      dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const pw = Math.round(cssW * dpr);
      const ph = Math.round(cssH * dpr);
      for (const cv of [canvas, layer, layer2, terrain, terrain2, tmp]) {
        if (cv.width !== pw || cv.height !== ph) {
          cv.width = pw;
          cv.height = ph;
        }
      }
      layout();
    },
    setZoom(zoom: number) {
      zoomNow = zoom;
      levelBlend = mapLevel2BlendAt(zoomNow);
      T = activeFrame();
    },
    setVisible(visible: boolean, opacity: number) {
      viewVisible = visible;
      viewOpacity = opacity;
      if (visible) {
        canvas.classList.remove("hidden");
        canvas.style.opacity = String(Math.max(0, Math.min(1, opacity)));
      } else {
        canvas.classList.add("hidden");
      }
    },
    visible: () => viewVisible,
    opacity: () => viewOpacity,
    level: activeLevel,
    levelBlend: () => levelBlend,
    pan: () => ({ x: panPX, y: panPY }),
    resetPan() {
      panPX = 0;
      panPY = 0;
    },
    panByPixels(dx: number, dy: number) {
      if (dx === 0 && dy === 0) return;
      panPX += dx;
      panPY += dy;
      clampMapPan();
    },
    invalidate() {
      dirty = true;
    },
    draw(state: MapDynamicState, explored: Uint8Array, known: Uint8Array) {
      if (!viewVisible) return;
      if (dirty) rebuild(explored, known);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.translate(panPX, panPY);
      ctx.imageSmoothingEnabled = true;
      // Fondu croise entre les deux niveaux : la carte regionale remplace la carte
      // detaillee (sans que celle-ci ne reapparaisse autour de la nouvelle feuille).
      if (levelBlend < 1) {
        ctx.save();
        ctx.globalAlpha = 1 - Math.max(0, levelBlend);
        ctx.drawImage(layer, 0, 0, cssW, cssH);
        ctx.restore();
      }
      if (levelBlend > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, levelBlend);
        ctx.drawImage(layer2, 0, 0, cssW, cssH);
        ctx.restore();
      }
      T = activeFrame();
      // Pendant le fondu, les marqueurs s'effacent puis reapparaissent au nouveau cadre.
      const dynAlpha = 1 - Math.sin(Math.PI * Math.max(0, Math.min(1, levelBlend)));
      ctx.save();
      ctx.globalAlpha = dynAlpha;
      drawDynamic(ctx, state);
      ctx.restore();
      ctx.restore();
    },
    screenToWorld(clientX: number, clientY: number) {
      const f = activeFrame();
      return {
        x: f.wcx + (clientX - f.cx - panPX) / f.scale,
        z: f.wcz + (clientY - f.cy - panPY) / f.scale,
      };
    },
    worldToScreen(x: number, z: number) {
      const f = activeFrame();
      return { x: f.cx + panPX + (x - f.wcx) * f.scale, y: f.cy + panPY + (z - f.wcz) * f.scale };
    },
    info: () => {
      const f = activeFrame();
      return {
        scale: f.scale,
        centerX: f.cx,
        centerY: f.cy,
        panX: panPX,
        panY: panPY,
        visible: viewVisible,
        opacity: viewOpacity,
        dirty,
        level: activeLevel(),
        levelBlend,
        sheet: { left: f.sheetL, top: f.sheetT, right: f.sheetR, bottom: f.sheetB },
        bounds: { minX: f.minX, maxX: f.maxX, minZ: f.minZ, maxZ: f.maxZ },
      };
    },
  };
}
