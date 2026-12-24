import * as THREE from "three";
import { EngravingBatch, xform } from "../engraving/batch";
import {
  INK, PALE, SHADOW, GOLD, GOLD_DEEP, STONE, STONE_DARK, WOOD, WOOD_DARK, DOOR, LANTERN_GLOW, BELL, FLAME_OUTER,
  FLAME_INNER, TORII_RED, BLOSSOM, FLOWER_GOLD, FLOWER_ROSE, BERRY, HERB_LEAF,
} from "../../palette";
import type { AccessoryId, BodyId, EarsId, HatId, OutfitId, TailId } from "../../simulation/state";

/**
 * Personnage kitsune procedural (chibi, ~1,95 u), construit par fusion de primitives gravees :
 * corps + tete + oreilles + vetement + couvre-chef + accessoire en 1 lot (surface + contour),
 * queues animees a part. Le modele regarde vers +Z.
 */

export interface KitsuneLook {
  fur: string;
  robe: string;
  sash: string;
  /** Ancien champ (PNJ) : nombre de queues quand `tail` n'est pas fourni. */
  tails?: number;
  hat?: HatId;
  /** Couleur des yeux (iris). */
  eye?: string;
  outfit?: OutfitId;
  body?: BodyId;
  tail?: TailId;
  ears?: EarsId;
  accessory?: AccessoryId;
  scale?: number;
}

export interface CharacterRig {
  group: THREE.Group;
  update(dt: number, moving: boolean, speedFactor?: number): void;
  /** Change la couleur du pelage (familiers) en reconstruisant le modele. */
  setFur?(fur: string): void;
}

let shadowTexture: THREE.CanvasTexture | null = null;

/** Disque d'ombre douce : dégradé radial lisse, souligné de hachures fines et espacées. */
function getShadowTexture(): THREE.CanvasTexture {
  if (shadowTexture) return shadowTexture;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 63);
  g.addColorStop(0, "rgba(255, 255, 255, 1)");
  g.addColorStop(0.55, "rgba(255, 255, 255, 0.78)");
  g.addColorStop(0.85, "rgba(255, 255, 255, 0.36)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Hachures diagonales discretes, espacées, qui laissent lire le sol entre les traits.
  ctx.globalCompositeOperation = "source-atop";
  ctx.strokeStyle = "rgba(54, 48, 86, 0.72)";
  ctx.lineWidth = 1.5;
  const spacing = 13;
  for (let i = -128; i < 256; i += spacing) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  shadowTexture = new THREE.CanvasTexture(c);
  return shadowTexture;
}

/** Ombre portée douce (aplat translucide à dégradé radial, hachures fines) sous un personnage ou un familier. */
export function createBlobShadow(radius = 0.46): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    color: SHADOW,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.055;
  mesh.name = "blob-shadow";
  mesh.renderOrder = 1;
  return mesh;
}

// --- Formes de corps ----------------------------------------------------------------------

interface BodyMetrics {
  /** Largeur des hanches, des epaules et des membres. */
  width: number;
  /** Galbe de la taille et du ventre. */
  waist: number;
  /** Hauteur des membres et du tronc. */
  height: number;
  /** Taille de la tete, des oreilles et des couvre-chefs. */
  head: number;
}

const BODY_METRICS: Record<BodyId, BodyMetrics> = {
  svelte: { width: 0.86, waist: 0.8, height: 1.04, head: 0.96 },
  standard: { width: 1, waist: 1, height: 1, head: 1 },
  rond: { width: 1.2, waist: 1.14, height: 0.9, head: 1.08 },
  grand: { width: 0.92, waist: 0.94, height: 1.16, head: 0.95 },
};

/** Barre (capsule) orientee entre deux points. */
function addBar(batch: EngravingBatch, a: [number, number, number], b: [number, number, number], radius: number, tint: string): void {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = Math.max(0.001, dir.length());
  const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  batch.add(new THREE.CapsuleGeometry(radius, len, 4, 8), m, tint);
}

// --- Queues -------------------------------------------------------------------------------

interface TailSpec {
  angle: number;
  lift: number;
  size: number;
}

function tailSpecs(look: KitsuneLook): TailSpec[] {
  switch (look.tail) {
    case "double":
      return [{ angle: -0.32, lift: 0, size: 1 }, { angle: 0.32, lift: 0, size: 1 }];
    case "triple":
      return [{ angle: -0.46, lift: 0, size: 1 }, { angle: 0, lift: 0, size: 1 }, { angle: 0.46, lift: 0, size: 1 }];
    case "panache":
      return [{ angle: 0.12, lift: 0.34, size: 1.42 }];
    case "simple":
      return [{ angle: 0, lift: 0, size: 1 }];
    default: {
      // PNJ : ancien champ numerique `tails`.
      const count = Math.max(1, look.tails ?? 1);
      const spread = count === 1 ? [0] : count === 2 ? [-0.32, 0.32] : [-0.46, 0, 0.46];
      return spread.map((angle) => ({ angle, lift: 0, size: 1 }));
    }
  }
}

function addTail(batch: EngravingBatch, angle: number, lift: number, fur: string, size = 1): void {
  // Geometrie exprimee dans le repere du pivot de queue (0, 0.42, -0.3).
  const base = new THREE.Matrix4();
  const rot = new THREE.Matrix4().makeRotationY(angle);
  const tilt = new THREE.Matrix4().makeRotationX(-lift);
  const m = base.multiply(rot).multiply(tilt);
  const put = (geo: THREE.BufferGeometry, tint: string, x: number, y: number, z: number, r: number) => {
    const s = size;
    batch.add(geo, new THREE.Matrix4().multiplyMatrices(m, xform(x * s, y * s, z * s, 0, 0, 0, r * s, r * s, r * s)), tint);
  };
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  put(sphere, fur, 0, 0.04, -0.2, 0.14);
  put(sphere, fur, 0, 0.2, -0.42, 0.18);
  put(sphere, fur, 0, 0.44, -0.5, 0.16);
  put(sphere, PALE, 0, 0.62, -0.5, 0.115);
}

// --- Corps, vetements, tete, couvre-chefs, accessoires -------------------------------------

function buildBodyBatch(look: KitsuneLook): EngravingBatch {
  const b = new EngravingBatch();
  const fur = look.fur;
  const robe = look.robe;
  const sash = look.sash;
  const eyeColor = look.eye ?? INK;
  const hat: HatId = look.hat ?? "none";
  const outfit: OutfitId = look.outfit ?? "robe";
  const ears: EarsId = look.ears ?? "droites";
  const accessory: AccessoryId = look.accessory ?? "none";
  const bm = BODY_METRICS[look.body ?? "standard"];
  const W = bm.width;
  const WA = bm.waist;
  const H = bm.height;
  const HD = bm.head;

  // Reperes : corps (B*) et tete (H*).
  const BY = (y: number) => y * H;
  const BX = (x: number) => x * W;
  const BZ = (z: number) => z * W * WA;
  const HY = (dy: number) => 1.3 * H + dy * HD;
  const HX = (x: number) => x * HD;
  const HZ = (z: number) => z * HD;
  const HS = (v: number) => v * HD;

  // --- Vetement principal (lathe) ---
  const midW = 0.35 + 0.65 * WA;
  const topW = 0.5 + 0.5 * WA;
  const slim = outfit === "armure" ? 0.94 : 1;
  const profile =
    outfit === "tunique"
      ? [
          new THREE.Vector2(0.0, BY(0.36)),
          new THREE.Vector2(0.44 * W * WA, BY(0.38)),
          new THREE.Vector2(0.42 * W * WA, BY(0.5)),
          new THREE.Vector2(0.34 * W * WA, BY(0.74)),
          new THREE.Vector2(0.26 * W * topW, BY(0.98)),
          new THREE.Vector2(0.13 * W, BY(1.08)),
          new THREE.Vector2(0.0, BY(1.1)),
        ]
      : [
          new THREE.Vector2(0.04 * W * slim, BY(0)),
          new THREE.Vector2(0.45 * W * slim, BY(0)),
          new THREE.Vector2(0.47 * W * slim, BY(0.08)),
          new THREE.Vector2(0.42 * W * slim * midW, BY(0.4)),
          new THREE.Vector2(0.32 * W * slim * WA, BY(0.72)),
          new THREE.Vector2(0.26 * W * slim * topW, BY(0.98)),
          new THREE.Vector2(0.13 * W, BY(1.08)),
          new THREE.Vector2(0.0, BY(1.1)),
        ];
  b.add(new THREE.LatheGeometry(profile, 18), xform(), robe);

  // Jambes visibles sous la tunique.
  if (outfit === "tunique") {
    for (const side of [-1, 1]) {
      b.add(new THREE.CapsuleGeometry(0.085 * W, 0.28 * H, 4, 10), xform(side * 0.15 * W, BY(0.27), 0), fur);
    }
  }

  // Ceinture et col.
  if (outfit === "tunique") {
    b.add(new THREE.CylinderGeometry(0.39 * W * WA, 0.44 * W * WA, 0.13 * H, 18, 1, true), xform(0, BY(0.6), 0), sash);
  } else {
    b.add(new THREE.CylinderGeometry(0.345 * W * WA * slim, 0.385 * W * WA * slim, 0.14 * H, 18, 1, true), xform(0, BY(0.66), 0), sash);
  }
  b.add(new THREE.TorusGeometry(0.2 * W * topW, 0.05 * W, 8, 16), xform(0, BY(1.06), 0, Math.PI / 2, 0, 0), sash);

  // --- Variantes de vetement ---
  if (outfit === "haori") {
    // Grandes manches tombantes.
    for (const side of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.145 * W, 12, 10), xform(side * 0.43 * W, BY(0.74), BZ(0.0), 0, 0, side * -0.1, 0.85, 1.3, 0.9), robe);
    }
    // Col en V : sous-robe claire puis revers de la veste qui se rejoignent sur le buste.
    const front = 0.32 * W * WA;
    addBar(b, [BX(-0.13), BY(1.03), front * 0.6], [BX(-0.01), BY(0.74), front], 0.03 * W, PALE);
    addBar(b, [BX(0.13), BY(1.03), front * 0.6], [BX(0.035), BY(0.76), front], 0.03 * W, PALE);
    addBar(b, [BX(-0.2), BY(1.01), front * 0.5], [BX(-0.04), BY(0.68), front], 0.042 * W, sash);
    addBar(b, [BX(0.2), BY(1.01), front * 0.5], [BX(0.1), BY(0.7), front], 0.042 * W, sash);
    // Noeud de ceinture et pans qui retombent sur le devant de la robe.
    const skirtZ = 0.46 * W * midW;
    b.add(new THREE.SphereGeometry(0.075 * W, 10, 8), xform(0, BY(0.64), front + 0.02, 0, 0, 0, 1.25, 0.8, 0.7), sash);
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.065 * W, 0.36 * H, 0.03 * W), xform(side * 0.075 * W, BY(0.42), skirtZ, -0.1, 0, side * 0.08), sash);
    }
  } else if (outfit === "cape") {
    // Cape ouverte sur le devant (cylindre partiel dans le dos).
    const start = 0.78;
    const span = Math.PI * 2 - start * 2;
    const capeGeo = new THREE.CylinderGeometry(
      0.29 * W * (0.8 + 0.2 * WA),
      0.64 * W * (0.6 + 0.4 * WA),
      0.98 * H,
      18,
      1,
      true,
      start,
      span,
    );
    b.add(capeGeo, xform(0, BY(0.6), 0), robe);
    b.add(new THREE.TorusGeometry(0.25 * W * topW, 0.055 * W, 8, 18), xform(0, BY(1.04), 0, Math.PI / 2, 0, 0), sash);
    b.add(new THREE.SphereGeometry(0.07 * W, 10, 8), xform(0, BY(1.0), BZ(0.26)), GOLD);
  } else if (outfit === "armure") {
    // Plastron, epaulières, lames de jupe et embleme dore.
    b.add(new THREE.SphereGeometry(0.3 * W, 16, 12), xform(0, BY(0.86), BZ(0.18), 0, 0, 0, 0.95, 0.95, 0.62), STONE);
    for (const side of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.17 * W, 12, 10), xform(side * 0.37 * W, BY(1.0), 0, 0, 0, side * -0.25, 1, 0.62, 1), STONE_DARK);
      b.add(new THREE.BoxGeometry(0.09 * W, 0.42 * H, 0.34 * W * WA), xform(side * 0.43 * W * WA, BY(0.32), 0, 0, 0, side * -0.1), STONE_DARK);
    }
    b.add(new THREE.SphereGeometry(0.065 * W, 10, 8), xform(0, BY(0.88), BZ(0.4), 0, 0, 0, 1, 1, 0.5), GOLD);
  }

  // --- Tete ---
  b.add(new THREE.SphereGeometry(0.34 * HD, 20, 14), xform(0, HY(0), 0, 0, 0, 0, 1, 0.93, 0.96), fur);
  b.add(new THREE.SphereGeometry(0.155 * HD, 14, 10), xform(0, HY(-0.1), HZ(0.27), 0, 0, 0, 0.85, 0.62, 0.95), PALE);
  b.add(new THREE.SphereGeometry(0.04 * HD, 8, 6), xform(0, HY(-0.075), HZ(0.405)), INK, { toneShift: -3 });
  // Yeux : iris de la couleur choisie, pupille a l'encre et reflet clair.
  for (const side of [-1, 1]) {
    b.add(
      new THREE.SphereGeometry(0.062 * HD, 12, 10),
      xform(HX(side * 0.13), HY(0.04), HZ(0.272), 0, 0, 0, 1, 1.18, 0.5),
      eyeColor,
    );
    b.add(
      new THREE.SphereGeometry(0.028 * HD, 8, 6),
      xform(HX(side * 0.128), HY(0.038), HZ(0.305), 0, 0, 0, 1, 1.25, 0.45),
      INK,
      { toneShift: -3 },
    );
    b.add(new THREE.SphereGeometry(0.014 * HD, 6, 5), xform(HX(side * 0.108), HY(0.062), HZ(0.318)), PALE);
  }

  // --- Oreilles (variantes kitsune) ---
  const earIn = sash;
  if (ears === "longues") {
    for (const side of [-1, 1]) {
      b.add(new THREE.ConeGeometry(HS(0.1), HS(0.6), 10), xform(HX(side * 0.17), HY(0.46), HZ(-0.02), 0, 0, side * -0.12), fur);
      b.add(new THREE.ConeGeometry(HS(0.05), HS(0.36), 8), xform(HX(side * 0.172), HY(0.44), HZ(0.04), 0, 0, side * -0.12), earIn);
    }
  } else if (ears === "tombantes") {
    for (const side of [-1, 1]) {
      b.add(new THREE.ConeGeometry(HS(0.12), HS(0.42), 10), xform(HX(side * 0.31), HY(0.2), HZ(0.0), 0, 0, side * -2.3), fur);
      b.add(new THREE.ConeGeometry(HS(0.06), HS(0.25), 8), xform(HX(side * 0.3), HY(0.19), HZ(0.05), 0, 0, side * -2.3), earIn);
    }
  } else if (ears === "rondes") {
    for (const side of [-1, 1]) {
      b.add(new THREE.SphereGeometry(HS(0.15), 12, 10), xform(HX(side * 0.22), HY(0.3), HZ(-0.02), 0, 0, 0, 1, 0.95, 0.75), fur);
      b.add(new THREE.SphereGeometry(HS(0.09), 10, 8), xform(HX(side * 0.22), HY(0.3), HZ(0.06), 0, 0, 0, 1, 0.9, 0.6), earIn);
    }
  } else {
    // "droites" : oreilles pointues classiques.
    for (const side of [-1, 1]) {
      b.add(new THREE.ConeGeometry(HS(0.13), HS(0.4), 10), xform(HX(side * 0.18), HY(0.36), HZ(-0.02), 0, 0, side * -0.22), fur);
      b.add(new THREE.ConeGeometry(HS(0.065), HS(0.22), 8), xform(HX(side * 0.185), HY(0.35), HZ(0.045), 0, 0, side * -0.22), earIn);
    }
  }

  // --- Couvre-chefs ---
  if (hat === "bandeau") {
    b.add(new THREE.TorusGeometry(HS(0.345), HS(0.045), 8, 20), xform(0, HY(0.14), 0, Math.PI / 2, 0, 0), sash);
    b.add(new THREE.ConeGeometry(HS(0.05), HS(0.2), 6), xform(HX(-0.08), HY(0.0), HZ(-0.37), 2.6, 0, 0.5), sash);
    b.add(new THREE.ConeGeometry(HS(0.05), HS(0.2), 6), xform(HX(0.08), HY(0.0), HZ(-0.37), 2.6, 0, -0.5), sash);
  } else if (hat === "kasa") {
    b.add(new THREE.ConeGeometry(HS(0.56), HS(0.26), 18), xform(0, HY(0.48), 0), GOLD);
    b.add(new THREE.CylinderGeometry(HS(0.06), HS(0.09), HS(0.07), 10), xform(0, HY(0.63), 0), GOLD_DEEP);
  } else if (hat === "pointu") {
    b.add(new THREE.CylinderGeometry(HS(0.5), HS(0.55), HS(0.045), 18), xform(0, HY(0.37), 0), robe);
    b.add(new THREE.ConeGeometry(HS(0.3), HS(0.64), 16), xform(HX(-0.02), HY(0.7), 0, 0, 0, 0.1), robe);
    b.add(new THREE.TorusGeometry(HS(0.25), HS(0.045), 8, 18), xform(HX(-0.005), HY(0.46), 0, Math.PI / 2, 0, 0.1), sash);
    b.add(new THREE.SphereGeometry(HS(0.05), 10, 8), xform(HX(-0.052), HY(1.01), 0), GOLD);
  } else if (hat === "casque") {
    b.add(new THREE.SphereGeometry(HS(0.37), 16, 12), xform(0, HY(0.3), 0, 0, 0, 0, 1, 0.72, 1), STONE);
    b.add(new THREE.TorusGeometry(HS(0.36), HS(0.045), 8, 20), xform(0, HY(0.15), 0, Math.PI / 2, 0, 0), GOLD_DEEP);
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(HS(0.07), HS(0.26), HS(0.34)), xform(HX(side * 0.4), HY(0.03), HZ(-0.06), 0, 0, side * -0.25), STONE_DARK);
    }
    b.add(new THREE.TorusGeometry(HS(0.16), HS(0.028), 6, 12, Math.PI), xform(0, HY(0.42), HZ(0.35)), GOLD);
  } else if (hat === "couronne") {
    b.add(new THREE.TorusGeometry(HS(0.33), HS(0.04), 8, 20), xform(0, HY(0.3), 0, Math.PI / 2, 0, 0), GOLD);
    const cols = [BLOSSOM, FLOWER_GOLD, FLOWER_ROSE, PALE];
    for (let i = 0; i < 7; i += 1) {
      const th = (i / 7) * Math.PI * 2;
      b.add(
        new THREE.SphereGeometry(HS(0.062), 10, 8),
        xform(Math.sin(th) * HS(0.33), HY(0.33), Math.cos(th) * HS(0.33), 0, 0, 0, 1, 0.85, 1),
        cols[i % cols.length],
      );
    }
    b.add(new THREE.SphereGeometry(HS(0.055), 10, 8), xform(0, HY(0.34), HZ(0.345)), FLOWER_ROSE);
  }

  // --- Bras, mains, pieds ---
  for (const side of [-1, 1]) {
    if (outfit === "tunique") {
      b.add(new THREE.CapsuleGeometry(0.075 * W, 0.26 * H, 4, 10), xform(side * 0.38 * W, BY(0.84), BZ(0.02), 0, 0, side * 0.42), fur);
      b.add(new THREE.SphereGeometry(0.1 * W, 12, 10), xform(side * 0.36 * W, BY(0.98), 0), robe);
    } else {
      b.add(new THREE.CapsuleGeometry(0.075 * W, 0.26 * H, 4, 10), xform(side * 0.38 * W, BY(0.84), BZ(0.02), 0, 0, side * 0.42), robe);
    }
    b.add(new THREE.SphereGeometry(0.082 * W, 10, 8), xform(side * 0.48 * W, BY(0.63), BZ(0.03)), fur);
    b.add(new THREE.SphereGeometry(0.11 * W, 10, 8), xform(side * 0.16 * W, BY(0.05), BZ(0.2), 0, 0, 0, 0.9, 0.55, 1.3), fur);
  }

  // --- Accessoires (univers du jeu : lanternes, grelots, feu-follet, recolte, sanctuaire) ---
  if (accessory === "lanterne") {
    const lx = -0.48 * W * WA;
    const lz = BZ(0.16);
    b.add(new THREE.CylinderGeometry(0.012 * W, 0.012 * W, 0.18 * H, 6), xform(lx * 0.9, BY(0.58), lz), GOLD_DEEP);
    b.add(new THREE.CylinderGeometry(0.06 * W, 0.075 * W, 0.04 * H, 10), xform(lx, BY(0.49), lz), GOLD_DEEP);
    b.add(new THREE.CylinderGeometry(0.075 * W, 0.06 * W, 0.04 * H, 10), xform(lx, BY(0.3), lz), GOLD_DEEP);
    b.add(new THREE.SphereGeometry(0.095 * W, 12, 10), xform(lx, BY(0.395), lz, 0, 0, 0, 1, 1.25, 1), LANTERN_GLOW, { toneShift: 2 });
  } else if (accessory === "grelot") {
    b.add(new THREE.TorusGeometry(0.215 * W * topW, 0.034 * W, 8, 18), xform(0, BY(1.02), 0, Math.PI / 2, 0, 0), TORII_RED);
    b.add(new THREE.SphereGeometry(0.07 * W, 12, 10), xform(0, BY(0.95), BZ(0.24)), BELL);
    b.add(new THREE.SphereGeometry(0.025 * W, 8, 6), xform(0, BY(0.9), BZ(0.3)), INK, { toneShift: -3 });
  } else if (accessory === "baton") {
    // Baton de marche tenu dans la main droite ; le feu-follet est pose au sommet,
    // dans un petit logement dore, et suit l'axe du fut (meme inclinaison).
    const sx = 0.62 * W;
    const sz = BZ(0.14);
    const lean = -0.06;
    const axis = new THREE.Matrix4().makeRotationZ(lean);
    // Point du repere du baton (t = hauteur le long du fut depuis son centre).
    const along = (t: number): [number, number, number] => {
      const v = new THREE.Vector3(0, t, 0).applyMatrix4(axis);
      return [sx + v.x, BY(0.8) + v.y, sz + v.z];
    };
    b.add(new THREE.CylinderGeometry(0.028 * W, 0.04 * W, 1.5 * H, 10), xform(sx, BY(0.8), sz, 0, 0, lean), WOOD_DARK);
    // Logement (coupelle) au bout du fut.
    const cup = along(0.75 * H + 0.02 * H);
    b.add(new THREE.CylinderGeometry(0.085 * W, 0.045 * W, 0.07 * H, 12), xform(cup[0], cup[1], cup[2], 0, 0, lean), GOLD_DEEP);
    b.add(new THREE.TorusGeometry(0.08 * W, 0.02 * W, 6, 12), xform(cup[0], cup[1] + 0.03 * H, cup[2], Math.PI / 2, 0, 0), GOLD);
    // Feu-follet : boule posee dans la coupelle et pointe de flamme dans le prolongement du fut.
    const ball = along(0.75 * H + 0.115 * H);
    b.add(new THREE.SphereGeometry(0.082 * W, 14, 10), xform(ball[0], ball[1], ball[2]), FLAME_OUTER, { toneShift: 2 });
    b.add(new THREE.SphereGeometry(0.045 * W, 10, 8), xform(ball[0], ball[1] - 0.01 * H, ball[2]), FLAME_INNER);
    const tip = along(0.75 * H + 0.115 * H + 0.07 * W + 0.065 * H);
    b.add(new THREE.ConeGeometry(0.05 * W, 0.15 * H, 10), xform(tip[0], tip[1], tip[2], 0, 0, lean), FLAME_OUTER);
  } else if (accessory === "sac") {
    // Sac de cueillette porte sur la hanche droite, suspendu a la ceinture par une patte
    // et une boucle doree ; ouverture ouverte d'ou depassent baies et herbe-lune.
    const pouchX = 0.55 * W * WA;
    const pouchZ = BZ(0.14);
    const pouchY = BY(0.375);
    // Corps du sac (bourse arrondie en toile).
    b.add(new THREE.SphereGeometry(0.17 * W, 16, 12), xform(pouchX, pouchY, pouchZ, 0, 0, 0, 0.95, 1.06, 0.74), WOOD);
    // Ourlet de l'ouverture (anneau epousant la bourse) et interieur sombre.
    b.add(new THREE.TorusGeometry(0.112 * W, 0.032 * W, 8, 16), xform(pouchX, BY(0.51), pouchZ, Math.PI / 2, 0, 0, 1, 0.8, 1), WOOD_DARK);
    b.add(new THREE.SphereGeometry(0.105 * W, 12, 8), xform(pouchX, BY(0.5), pouchZ, 0, 0, 0, 0.95, 0.3, 0.72), DOOR);
    // Contenu : deux baies et deux feuilles d'herbe-lune qui depassent de l'ouverture.
    b.add(new THREE.SphereGeometry(0.055 * W, 10, 8), xform(pouchX - 0.05 * W, BY(0.55), pouchZ + 0.02 * W), BERRY);
    b.add(new THREE.SphereGeometry(0.05 * W, 10, 8), xform(pouchX + 0.022 * W, BY(0.558), pouchZ - 0.005 * W), BERRY);
    b.add(new THREE.CapsuleGeometry(0.024 * W, 0.12 * H, 4, 6), xform(pouchX + 0.075 * W, BY(0.6), pouchZ - 0.02 * W, 0, 0, -0.35), HERB_LEAF);
    b.add(new THREE.CapsuleGeometry(0.022 * W, 0.1 * H, 4, 6), xform(pouchX + 0.035 * W, BY(0.588), pouchZ + 0.03 * W, 0.15, 0, 0.28), HERB_LEAF);
    // Patte de suspension : de la ceinture (droite) au bord du sac, avec boucle doree.
    addBar(b, [0.37 * W * WA, BY(0.665), BZ(0.2)], [pouchX - 0.095 * W, BY(0.525), pouchZ + 0.02 * W], 0.038 * W, WOOD_DARK);
    b.add(new THREE.TorusGeometry(0.05 * W, 0.02 * W, 6, 12), xform(pouchX - 0.095 * W, BY(0.54), pouchZ + 0.02 * W), GOLD);
  }

  return b;
}

const CHARACTER_MATERIAL = {
  paperAmount: 0.66,
  lineStrength: 1,
  rim: 1,
  groundNoise: 0,
  outlineThickness: 0.028,
} as const;

export function buildKitsuneRig(look: KitsuneLook): CharacterRig {
  const group = new THREE.Group();
  group.name = "kitsune";
  group.scale.setScalar(look.scale ?? 1);

  const bm = BODY_METRICS[look.body ?? "standard"];
  const shadow = createBlobShadow(0.72);
  shadow.scale.set(0.68 + 0.32 * bm.width, 0.68 + 0.32 * bm.width * (0.6 + 0.4 * bm.waist), 1);
  group.add(shadow);

  const bodyGroup = new THREE.Group();
  const body = buildBodyBatch(look).build(CHARACTER_MATERIAL);
  bodyGroup.add(body);

  // Queues regroupees dans un seul lot anime
  const tailsBatch = new EngravingBatch();
  for (const spec of tailSpecs(look)) addTail(tailsBatch, spec.angle, spec.lift, look.fur, spec.size);
  const tailsGroup = tailsBatch.build(CHARACTER_MATERIAL);
  tailsGroup.position.set(0, 0.42 * bm.height, -0.3 * bm.width * bm.waist);
  bodyGroup.add(tailsGroup);

  group.add(bodyGroup);

  let phase = Math.random() * 6;
  return {
    group,
    update(dt: number, moving: boolean, speedFactor = 1) {
      phase += dt * (moving ? 9.5 * speedFactor : 2.4);
      if (moving) {
        bodyGroup.position.y = Math.abs(Math.sin(phase)) * 0.055;
        bodyGroup.rotation.x = 0.07;
      } else {
        bodyGroup.position.y = Math.sin(phase) * 0.012 + 0.012;
        bodyGroup.rotation.x = 0;
      }
      tailsGroup.rotation.y = Math.sin(phase * 0.85) * (moving ? 0.32 : 0.2);
      tailsGroup.rotation.x = Math.sin(phase * 1.7) * 0.06;
    },
  };
}
