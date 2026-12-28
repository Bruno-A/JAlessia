/**
 * Carte illustree du territoire, affichee par-dessus la scene 3D quand on dezoome
 * au-dela de MAP_ZOOM_START (voir cameraRig) et retiree quand on zoome.
 *
 * Style du jeu : parchemin, contours a l'encre, hachures legeres, lavis pastel.
 * Contenu « comme en jeu » :
 *  - terrain explore : dessin complet (zones, riviere, chemins, forets, batiments) ;
 *  - zones connues sans y etre alle : meme dessin sous un voile de papier clair ;
 *  - reste : parchemin nu (aucun nom, aucun pictogramme, aucun contour) ;
 *  - noms de quartiers : seulement si leur point d'ancrage est explore ou connu ;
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

export interface MapView {
  setViewport(width: number, height: number): void;
  setVisible(visible: boolean, opacity: number): void;
  visible(): boolean;
  opacity(): number;
  pan(): { x: number; y: number };
  resetPan(): void;
  panByPixels(dx: number, dy: number): void;
  /** La grille d'exploration ou les zones connues ont change : le calque sera recalcule. */
  invalidate(): void;
  draw(state: MapDynamicState, explored: Uint8Array, known: Uint8Array): void;
  screenToWorld(clientX: number, clientY: number): { x: number; z: number };
  worldToScreen(x: number, z: number): { x: number; y: number };
  info(): {
    scale: number;
    centerX: number;
    centerY: number;
    panX: number;
    panY: number;
    visible: boolean;
    opacity: number;
    dirty: boolean;
  };
}

// --- Fenetre monde couverte par la carte (tout le territoire jouable + marges) ---
const VIEW_MIN_X = -48;
const VIEW_MAX_X = 78;
const VIEW_MIN_Z = -95;
const VIEW_MAX_Z = 18;
const WORLD_W = VIEW_MAX_X - VIEW_MIN_X; // 126
const WORLD_D = VIEW_MAX_Z - VIEW_MIN_Z; // 113
const WORLD_CX = (VIEW_MIN_X + VIEW_MAX_X) / 2; // 15
const WORLD_CZ = (VIEW_MIN_Z + VIEW_MAX_Z) / 2; // -38.5
/** Marge de la feuille de parchemin autour de la fenetre monde (unites monde). */
const SHEET_MARGIN = 2;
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

export function createMapView(canvas: HTMLCanvasElement): MapView {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponible pour la carte");
  const layer = document.createElement("canvas");
  const lctx = layer.getContext("2d")!;
  const terrain = document.createElement("canvas");
  const tctx = terrain.getContext("2d")!;
  const tmp = document.createElement("canvas");
  const tmpCtx = tmp.getContext("2d")!;
  const maskExplored = makeMaskCanvas();
  const maskKnown = makeMaskCanvas();
  const maskUnion = makeMaskCanvas();

  let cssW = 1;
  let cssH = 1;
  let dpr = 1;
  let scale = 1;
  let centerX = 0;
  let centerY = 0;
  let panPX = 0;
  let panPY = 0;
  let viewVisible = false;
  let viewOpacity = 0;
  let dirty = true;

  const X = (x: number): number => centerX + (x - WORLD_CX) * scale;
  const Y = (z: number): number => centerY + (z - WORLD_CZ) * scale;
  const S = (u: number): number => u * scale;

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
    scale = Math.min(availW / WORLD_W, availH / WORLD_D);
    centerX = cssW / 2;
    centerY = top + availH / 2;
    clampMapPan();
    dirty = true;
  };

  // --- Dessin du terrain complet (sans masque) ---------------------------------------
  const drawRiver = (): void => {
    tctx.beginPath();
    let first = true;
    for (let x = VIEW_MIN_X - 2; x <= VIEW_MAX_X + 2; x += 1.5) {
      const py = Y(riverZ(x) - RIVER_HALF_WIDTH);
      if (first) {
        tctx.moveTo(X(x), py);
        first = false;
      } else tctx.lineTo(X(x), py);
    }
    for (let x = VIEW_MAX_X + 2; x >= VIEW_MIN_X - 2; x -= 1.5) {
      tctx.lineTo(X(x), Y(riverZ(x) + RIVER_HALF_WIDTH));
    }
    tctx.closePath();
    tctx.fillStyle = RIVER_FILL;
    tctx.fill();
    tctx.lineWidth = 1.1;
    tctx.strokeStyle = RIVER_INK;
    tctx.globalAlpha = 0.9;
    tctx.stroke();
    // Hachures legeres de l'eau (deux lignes ondulees).
    tctx.lineWidth = 0.8;
    tctx.globalAlpha = 0.42;
    for (const off of [-0.75, 0.65]) {
      tctx.beginPath();
      let start = true;
      for (let x = VIEW_MIN_X - 2; x <= VIEW_MAX_X + 2; x += 1.5) {
        const py = Y(riverZ(x) + off);
        if (start) {
          tctx.moveTo(X(x), py);
          start = false;
        } else tctx.lineTo(X(x), py);
      }
      tctx.stroke();
    }
    tctx.globalAlpha = 1;
  };

  const drawPond = (): void => {
    const px = X(SOURCE_POND.x);
    const py = Y(SOURCE_POND.z);
    const r = S(SOURCE_POND.r);
    tctx.beginPath();
    tctx.ellipse(px, py, r, r * 0.82, 0, 0, Math.PI * 2);
    tctx.fillStyle = RIVER_FILL;
    tctx.fill();
    tctx.lineWidth = 1.1;
    tctx.strokeStyle = RIVER_INK;
    tctx.globalAlpha = 0.9;
    tctx.stroke();
    tctx.globalAlpha = 0.42;
    tctx.lineWidth = 0.8;
    for (const k of [-0.35, 0.15]) {
      tctx.beginPath();
      tctx.moveTo(px - r * 0.55, py + r * k);
      tctx.quadraticCurveTo(px, py + r * (k - 0.22), px + r * 0.55, py + r * k);
      tctx.stroke();
    }
    tctx.globalAlpha = 1;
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

  const drawBuildingPictos = (): void => {
    // Monuments et torii (reperes forts de la carte)
    for (const t of TORII) {
      const cx = X(t.x);
      const cy = Y(t.z);
      const w = Math.max(9, S(t.span));
      const h = Math.max(7, S(t.span * 0.7));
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
    }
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
    tctx.fillStyle = CORRIDOR_FILL;
    for (const c of MAP_CORRIDORS) {
      tctx.fillRect(X(c.x0), Y(c.z0), S(c.x1 - c.x0), S(c.z1 - c.z0));
    }

    // 2. Zones du territoire : lavis pastel, contour encre, liseré pointillé (hachures légères)
    for (const area of MAP_AREAS) {
      const cx = X(area.x);
      const cy = Y(area.z);
      const rx = S(area.rx);
      const rz = S(area.rz);
      tctx.beginPath();
      tctx.ellipse(cx, cy, rx, rz, 0, 0, Math.PI * 2);
      tctx.fillStyle = AREA_FILL[area.id] ?? "#dbe4c6";
      tctx.fill();
      tctx.lineWidth = 1.6;
      tctx.strokeStyle = INK;
      tctx.globalAlpha = 0.8;
      tctx.stroke();
      tctx.globalAlpha = 0.3;
      tctx.lineWidth = 0.9;
      tctx.setLineDash([Math.max(2, S(0.55)), Math.max(1.5, S(0.42))]);
      tctx.beginPath();
      tctx.ellipse(cx, cy, Math.max(2, rx - S(0.95)), Math.max(2, rz - S(0.95)), 0, 0, Math.PI * 2);
      tctx.stroke();
      tctx.setLineDash([]);
      tctx.globalAlpha = 1;
    }

    // 3. Riviere, etang, pont
    drawRiver();
    drawPond();
    {
      const bz = riverZ(BRIDGE.x);
      const bw = S(BRIDGE.halfWidth * 2);
      const bh = S((BRIDGE.halfLength + 0.2) * 2);
      const bx = X(BRIDGE.x) - bw / 2;
      const by = Y(bz) - bh / 2;
      tctx.fillStyle = BRIDGE_FILL;
      tctx.fillRect(bx, by, bw, bh);
      tctx.lineWidth = 1.1;
      tctx.strokeStyle = INK;
      tctx.strokeRect(bx, by, bw, bh);
      tctx.globalAlpha = 0.5;
      tctx.lineWidth = 0.8;
      for (let k = 1; k < 4; k += 1) {
        tctx.beginPath();
        tctx.moveTo(bx, by + (bh * k) / 4);
        tctx.lineTo(bx + bw, by + (bh * k) / 4);
        tctx.stroke();
      }
      tctx.globalAlpha = 1;
    }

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
      MASK_W * MASK_CELL * scale,
      MASK_H * MASK_CELL * scale,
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

  // --- Feuille de parchemin et noms --------------------------------------------------
  const sheetRect = () => ({
    left: X(VIEW_MIN_X - SHEET_MARGIN),
    top: Y(VIEW_MIN_Z - SHEET_MARGIN),
    right: X(VIEW_MAX_X + SHEET_MARGIN),
    bottom: Y(VIEW_MAX_Z + SHEET_MARGIN),
  });

  const drawSheet = (target: CanvasRenderingContext2D): void => {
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

  const drawLabels = (target: CanvasRenderingContext2D, explored: Uint8Array, known: Uint8Array): void => {
    for (const label of MAP_LABELS) {
      // Un nom n'apparait que si son point d'ancrage est deja explore ou connu.
      if (!gridAt(explored, label.x, label.z) && !gridAt(known, label.x, label.z)) continue;
      // Sur une carte tres reduite (telephone), les noms de lieux secondaires se
      // chevaucheraient : seuls les noms de quartiers restent portes.
      if (label.kind === "place" && scale < 5) continue;
      const px = X(label.x);
      const py = Y(label.z);
      const base = label.kind === "region" ? Math.min(15, Math.max(9, scale * 1.9)) : Math.min(11, Math.max(8, scale * 1.35));
      const maxWidth = label.kind === "region" ? Math.max(74, 30 * scale) : Math.max(50, 15 * scale);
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

  // --- Calque statique (feuille + terrain masque + noms) -----------------------------
  const rebuild = (explored: Uint8Array, known: Uint8Array): void => {
    dirty = false;
    drawTerrain();
    updateMaskCanvases(explored, known);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.clearRect(0, 0, cssW, cssH);
    drawSheet(lctx);
    // Zones connues non visitees : meme terrain sous un voile de papier clair.
    compositeMasked(lctx, terrain, maskKnown, 0.46);
    // Terrain explore : dessin net par-dessus.
    compositeMasked(lctx, terrain, maskExplored, 1);
    drawLabels(lctx, explored, known);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  // --- Couche dynamique (PNJ visibles, reperes de quete, personnage) -----------------
  const drawNpcMarker = (target: CanvasRenderingContext2D, px: number, py: number, npc: MapNpcInfo): void => {
    const r = Math.max(3.2, Math.min(5, scale * 0.62));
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
    const r = Math.max(5.2, Math.min(8, scale * 1.1)) * pulse;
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
    const size = Math.max(9, Math.min(12, scale * 1.35));
    haloText(target, player.name, px, py - 14 - size * 0.35, `700 ${size}px ${SERIF}`, INK);
  };

  const drawDynamic = (target: CanvasRenderingContext2D, dyn: MapDynamicState): void => {
    for (const npc of dyn.npcs) drawNpcMarker(target, X(npc.x), Y(npc.z), npc);
    for (const npc of dyn.npcs) {
      if (npc.marker) drawObjectiveMarker(target, X(npc.x), Y(npc.z) - Math.max(10, scale * 1.8), npc.marker, dyn.time);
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
      for (const cv of [canvas, layer, terrain, tmp]) {
        if (cv.width !== pw || cv.height !== ph) {
          cv.width = pw;
          cv.height = ph;
        }
      }
      layout();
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
      ctx.drawImage(layer, 0, 0, cssW, cssH);
      drawDynamic(ctx, state);
      ctx.restore();
    },
    screenToWorld(clientX: number, clientY: number) {
      return {
        x: WORLD_CX + (clientX - centerX - panPX) / scale,
        z: WORLD_CZ + (clientY - centerY - panPY) / scale,
      };
    },
    worldToScreen(x: number, z: number) {
      return { x: centerX + panPX + (x - WORLD_CX) * scale, y: centerY + panPY + (z - WORLD_CZ) * scale };
    },
    info: () => ({
      scale,
      centerX,
      centerY,
      panX: panPX,
      panY: panPY,
      visible: viewVisible,
      opacity: viewOpacity,
      dirty,
    }),
  };
}
