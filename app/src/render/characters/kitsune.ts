import * as THREE from "three";
import { EngravingBatch, xform } from "../engraving/batch";
import {
  INK, PALE, SHADOW, GOLD, GOLD_DEEP, STONE, STONE_DARK, WOOD, WOOD_DARK, DOOR, LANTERN_GLOW, BELL, FLAME_OUTER,
  FLAME_INNER, TORII_RED, BLOSSOM, FLOWER_GOLD, FLOWER_ROSE, BERRY, HERB_LEAF, FROST_CORE, FROST_EDGE,
  SCARF_RED, SCARF_TRIM,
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
  /**
   * Variante soignee du personnage joueur (creation, portrait du Sac, plateau) :
   * visage de renard kawaii, yeux sans debordement, couvre-chefs ajustes au crane,
   * baton ecarte du chapeau. Les PNJ gardent le modele historique (valeur absente).
   */
  hero?: boolean;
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
  const hero = look.hero === true;
  // Sphere unitaire reutilisee pour les volumes doux de la variante soignee.
  const unitSphere = new THREE.SphereGeometry(1, 14, 10);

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
  } else if (outfit === "tablier") {
    // Tablier clair de village, noue a la taille, avec poche et bretelles.
    b.add(new THREE.CylinderGeometry(0.34 * W * WA, 0.42 * W * WA, 0.52 * H, 18, 1, true, -0.55, 1.1), xform(0, BY(0.3), BZ(0.02)), PALE);
    b.add(new THREE.BoxGeometry(0.34 * W, 0.26 * H, 0.04 * W), xform(0, BY(0.72), BZ(0.3)), PALE);
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.05 * W, 0.34 * H, 0.04 * W), xform(side * 0.12 * W, BY(0.95), BZ(0.2)), PALE);
    }
    b.add(new THREE.BoxGeometry(0.16 * W, 0.1 * H, 0.03 * W), xform(0, BY(0.32), BZ(0.36)), GOLD);
  } else if (outfit === "manteau") {
    // Manteau de givre : cape fermee et chaude, col de fourrure blanche et flocons dores.
    b.add(new THREE.CylinderGeometry(0.3 * W * topW, 0.52 * W * WA, 0.95 * H, 20, 1, true), xform(0, BY(0.6), 0), FROST_EDGE);
    b.add(new THREE.TorusGeometry(0.24 * W * topW, 0.075 * W, 8, 20), xform(0, BY(1.05), 0, Math.PI / 2, 0, 0), FROST_CORE);
    for (let i = 0; i < 5; i += 1) {
      const a = -0.5 + i * 0.25;
      b.add(
        new THREE.SphereGeometry(0.035 * W, 8, 6),
        xform(Math.sin(a) * 0.42 * W * WA, BY(0.42 + (i % 2) * 0.16), Math.cos(a) * 0.42 * W * WA * 0.55 + BZ(0.18)),
        GOLD,
      );
    }
  } else if (outfit === "kimono") {
    // Kimono d'aurore : manches larges, col croise et large obi dore.
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.2 * W, 0.44 * H, 0.26 * W), xform(side * 0.42 * W, BY(0.78), BZ(0.0), 0, 0, side * -0.16), robe);
    }
    addBar(b, [BX(-0.15), BY(1.02), BZ(0.22)], [BX(0.02), BY(0.66), BZ(0.36)], 0.05 * W, sash);
    addBar(b, [BX(0.15), BY(1.02), BZ(0.22)], [BX(-0.02), BY(0.68), BZ(0.36)], 0.05 * W, PALE);
    b.add(new THREE.CylinderGeometry(0.37 * W * WA, 0.4 * W * WA, 0.2 * H, 20, 1, true), xform(0, BY(0.62), 0), sash);
    b.add(new THREE.TorusGeometry(0.375 * W * WA, 0.03 * W, 8, 20), xform(0, BY(0.62), 0, Math.PI / 2, 0, 0), GOLD);
    // Petites fleurs d'aurore dans le bas du kimono.
    for (let i = 0; i < 6; i += 1) {
      const a = -0.9 + i * 0.36;
      b.add(
        new THREE.SphereGeometry(0.04 * W, 8, 6),
        xform(Math.sin(a) * 0.44 * W * WA, BY(0.14 + (i % 2) * 0.1), Math.cos(a) * 0.44 * W * WA * 0.7 + 0.02),
        BLOSSOM,
      );
    }
  }

  // --- Tete ---
  if (hero) {
    // Visage de renard kawaii (joueur) : crane, museau et truffe de renard,
    // grands yeux cernes d'un trait d'encre fin, joues rousses et pommettes rosees.
    b.add(new THREE.SphereGeometry(0.34 * HD, 22, 16), xform(0, HY(0), 0, 0, 0, 0, 1, 0.93, 0.96), fur);

    // Museau : chanfrein arrondi + pointe douce projetee vers l'avant.
    b.add(unitSphere, xform(0, HY(-0.06), HZ(0.292), 0, 0, 0, 0.098 * HD, 0.068 * HD, 0.118 * HD), fur);
    b.add(
      new THREE.ConeGeometry(0.104 * HD, 0.24 * HD, 14),
      xform(0, HY(-0.086), HZ(0.345), Math.PI / 2, 0, 0),
      fur,
    );
    // Bas du museau et menton clairs, fondus sans contour dans le pelage.
    b.add(unitSphere, xform(0, HY(-0.108), HZ(0.35), 0, 0, 0, 0.096 * HD, 0.07 * HD, 0.1 * HD), PALE, { outline: false });
    // Truffe menue a l'encre, avec un reflet.
    b.add(unitSphere, xform(0, HY(-0.056), HZ(0.458), 0, 0, 0, 0.041 * HD, 0.029 * HD, 0.029 * HD), INK, { toneShift: -0.18, outline: false });
    b.add(unitSphere, xform(HX(-0.012), HY(-0.045), HZ(0.484), 0, 0, 0, 0.011 * HD, 0.01 * HD, 0.008 * HD), PALE, { toneShift: 0.35, outline: false });
    // Petite bouche en « w » : deux arcs fins sous la truffe, bien detaches d'elle.
    const mouthArc = new THREE.TorusGeometry(0.017 * HD, 0.005 * HD, 6, 12, Math.PI);
    for (const side of [-1, 1]) {
      b.add(mouthArc, xform(HX(side * 0.017), HY(-0.104), HZ(0.454), 0, 0, Math.PI), INK, { toneShift: -0.2, outline: false });
    }
    // Toupet de joues : la silhouette se lit renard plutot qu'ourson.
    for (const side of [-1, 1]) {
      b.add(
        new THREE.ConeGeometry(0.09 * HD, 0.22 * HD, 10),
        xform(HX(side * 0.3), HY(-0.108), HZ(0.015), 0, 0, side * -2.15, 1, 1, 0.72),
        fur,
      );
      b.add(
        new THREE.ConeGeometry(0.062 * HD, 0.15 * HD, 10),
        xform(HX(side * 0.285), HY(-0.19), HZ(0.04), 0, 0, side * -2.5, 1, 1, 0.72),
        fur,
      );
    }
    // Pommettes rosees, posees sur la normale du crane.
    for (const side of [-1, 1]) {
      const nx = side * 0.662;
      const ny = -0.28;
      const nz = 0.695;
      const blush = new THREE.Matrix4().makeTranslation(HX(side * 0.231), HY(-0.084), HZ(0.223));
      blush.multiply(new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)));
      blush.multiply(new THREE.Matrix4().makeRotationX(-Math.asin(ny)));
      b.add(
        unitSphere,
        blush.clone().multiply(xform(0, 0, 0.01 * HD, 0, 0, 0, 0.072 * HD, 0.046 * HD, 0.013 * HD)),
        "#f59b9b",
        { toneShift: 0.15, outline: false },
      );
    }
    // Yeux : grand iris de la couleur choisie, cerne d'encre fin derriere l'iris (jamais
    // d'enveloppe de contour sur ces pieces), pupille et deux reflets. La couleur reste
    // ainsi strictement a l'interieur de l'oeil, quelles que soient la teinte et sa clarte.
    for (const side of [-1, 1]) {
      const nx = side * 0.375;
      const ny = 0.088;
      const nz = 0.923;
      const frame = new THREE.Matrix4().makeTranslation(HX(side * 0.132), HY(0.024), HZ(0.2995));
      frame.multiply(new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)));
      frame.multiply(new THREE.Matrix4().makeRotationX(-Math.asin(ny)));
      frame.multiply(new THREE.Matrix4().makeRotationZ(side * 0.085));
      const putEye = (
        lx: number,
        ly: number,
        lz: number,
        rx: number,
        ry: number,
        rz: number,
        tint: string,
        opts: { toneShift?: number; outline?: boolean },
      ) => {
        b.add(
          unitSphere,
          frame.clone().multiply(xform(lx * HD, ly * HD, lz * HD, 0, 0, 0, rx * HD, ry * HD, rz * HD)),
          tint,
          opts,
        );
      };
      putEye(0, 0, -0.005, 0.097, 0.106, 0.028, INK, { toneShift: -0.14, outline: false });
      putEye(0, 0, 0.003, 0.082, 0.09, 0.03, eyeColor, { toneShift: 0.06, outline: false });
      putEye(0, 0.002, 0.017, 0.043, 0.052, 0.024, INK, { toneShift: -0.28, outline: false });
      putEye(-0.027, 0.034, 0.032, 0.021, 0.024, 0.014, PALE, { toneShift: 0.35, outline: false });
      putEye(0.026, -0.028, 0.029, 0.011, 0.012, 0.009, PALE, { toneShift: 0.35, outline: false });
    }
  } else {
    // Visage historique (PNJ, familiers) : inchange.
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
  }

  // --- Oreilles (variantes kitsune) ---
  const earIn = sash;
  if (hero) {
    // Oreilles de renard, legerement aplaties, avec l'interieur bien visible de face.
    if (ears === "longues") {
      for (const side of [-1, 1]) {
        b.add(new THREE.ConeGeometry(HS(0.122), HS(0.62), 12), xform(HX(side * 0.175), HY(0.5), HZ(-0.02), 0, 0, side * -0.17, 1, 1, 0.72), fur);
        b.add(
          new THREE.ConeGeometry(HS(0.064), HS(0.36), 10),
          xform(HX(side * 0.177), HY(0.5), HZ(0.025), 0, 0, side * -0.17, 1, 1, 0.72),
          earIn,
          { outline: false },
        );
      }
    } else if (ears === "tombantes") {
      for (const side of [-1, 1]) {
        b.add(new THREE.ConeGeometry(HS(0.115), HS(0.4), 12), xform(HX(side * 0.34), HY(0.1), HZ(-0.01), 0, 0, side * -2.35, 1, 1, 0.74), fur);
        b.add(
          new THREE.ConeGeometry(HS(0.062), HS(0.21), 10),
          xform(HX(side * 0.35), HY(0.09), HZ(0.012), 0, 0, side * -2.35, 1, 1, 0.74),
          earIn,
          { outline: false },
        );
      }
    } else if (ears === "rondes") {
      // Oreilles rondes posees sur les tempes : visibles sous le bord des chapeaux larges.
      for (const side of [-1, 1]) {
        b.add(unitSphere, xform(HX(side * 0.3), HY(0.13), HZ(-0.01), 0, 0, 0, 0.15 * HD, 0.14 * HD, 0.11 * HD), fur);
        b.add(
          unitSphere,
          xform(HX(side * 0.3), HY(0.13), HZ(0.065), 0, 0, 0, 0.088 * HD, 0.082 * HD, 0.06 * HD),
          earIn,
          { outline: false },
        );
      }
    } else {
      // "droites" : oreilles pointues de renard, inclinees vers l'exterieur.
      for (const side of [-1, 1]) {
        b.add(new THREE.ConeGeometry(HS(0.135), HS(0.42), 12), xform(HX(side * 0.185), HY(0.42), HZ(-0.01), 0, 0, side * -0.24, 1, 1, 0.72), fur);
        b.add(
          new THREE.ConeGeometry(HS(0.072), HS(0.25), 10),
          xform(HX(side * 0.19), HY(0.43), HZ(0.042), 0, 0, side * -0.24, 1, 1, 0.72),
          earIn,
          { outline: false },
        );
      }
    }
  } else if (ears === "longues") {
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
  if (hero) {
    // Couvre-chefs ajustes au crane : l'assise epouse la tete (plus de chapeau qui flotte),
    // les oreilles traversent ou depassent naturellement le bord.
    if (hat === "bandeau") {
      b.add(new THREE.TorusGeometry(HS(0.292), HS(0.035), 8, 22), xform(0, HY(0.19), 0, Math.PI / 2, 0, 0), sash);
      b.add(unitSphere, xform(0, HY(0.19), HZ(-0.285), 0, 0, 0, 0.05 * HD, 0.045 * HD, 0.04 * HD), sash);
      for (const side of [-1, 1]) {
        b.add(new THREE.ConeGeometry(HS(0.045), HS(0.22), 8), xform(HX(side * 0.07), HY(0.06), HZ(-0.325), -2.7, 0, side * 0.32), sash);
      }
    } else if (hat === "kasa") {
      // Kasa pose sur le sommet, legerement bascule en arriere pour degager le regard.
      const kasa = new THREE.Matrix4().makeTranslation(0, HY(0.29), HZ(-0.04));
      kasa.multiply(new THREE.Matrix4().makeRotationX(-0.2));
      b.add(new THREE.ConeGeometry(HS(0.48), HS(0.23), 20), kasa.clone().multiply(xform(0, HS(0.115), 0)), GOLD);
      b.add(new THREE.CylinderGeometry(HS(0.042), HS(0.06), HS(0.05), 10), kasa.clone().multiply(xform(0, HS(0.25), 0)), GOLD_DEEP);
      b.add(
        unitSphere,
        kasa.clone().multiply(xform(0, HS(0.275), 0, 0, 0, 0, 0.05 * HD, 0.045 * HD, 0.05 * HD)),
        GOLD_DEEP,
      );
    } else if (hat === "pointu") {
      // Chapeau pointu : bord pose sur le front, cone souple legerement penche.
      const pointed = new THREE.Matrix4().makeTranslation(0, HY(0.25), HZ(-0.02));
      pointed.multiply(new THREE.Matrix4().makeRotationX(-0.1));
      pointed.multiply(new THREE.Matrix4().makeRotationZ(0.07));
      b.add(new THREE.CylinderGeometry(HS(0.46), HS(0.49), HS(0.045), 20), pointed.clone().multiply(xform(0, HS(0.01), 0)), robe);
      b.add(new THREE.ConeGeometry(HS(0.33), HS(0.58), 18), pointed.clone().multiply(xform(0, HS(0.31), 0)), robe);
      b.add(new THREE.TorusGeometry(HS(0.273), HS(0.036), 8, 20), pointed.clone().multiply(xform(0, HS(0.12), 0, Math.PI / 2, 0, 0)), sash);
      b.add(unitSphere, pointed.clone().multiply(xform(0, HS(0.615), 0, 0, 0, 0, 0.048 * HD, 0.048 * HD, 0.048 * HD)), GOLD);
    } else if (hat === "casque") {
      // Casque bombe incline vers l'arriere : le bord degage les yeux et couvre la nuque.
      const helm = new THREE.Matrix4().makeTranslation(0, HY(0), 0);
      helm.multiply(new THREE.Matrix4().makeRotationX(-0.32));
      b.add(
        new THREE.SphereGeometry(HS(0.365), 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
        helm.clone().multiply(xform(0, 0, 0, 0, 0, 0, 1.03, 0.9, 1.02)),
        STONE,
      );
      b.add(new THREE.TorusGeometry(HS(0.355), HS(0.038), 8, 22), helm.clone().multiply(xform(0, HS(0.08), 0, Math.PI / 2, 0, 0)), GOLD_DEEP);
      b.add(unitSphere, helm.clone().multiply(xform(0, HS(0.1), HS(0.345), 0, 0, 0, 0.05 * HD, 0.06 * HD, 0.03 * HD)), GOLD);
      // Protège-joues arrondis, plaques contre les tempes.
      for (const side of [-1, 1]) {
        b.add(
          unitSphere,
          xform(HX(side * 0.345), HY(0.0), HZ(-0.03), 0, 0, side * -0.1, 0.062 * HD, 0.135 * HD, 0.135 * HD),
          STONE_DARK,
        );
      }
    } else if (hat === "couronne") {
      // Couronne posee autour du haut du crane (rayon ajuste au crane a cette hauteur).
      b.add(new THREE.TorusGeometry(HS(0.292), HS(0.035), 8, 22), xform(0, HY(0.165), 0, Math.PI / 2, 0, 0), GOLD);
      const cols = [BLOSSOM, FLOWER_GOLD, FLOWER_ROSE, PALE];
      for (let i = 0; i < 7; i += 1) {
        const th = (i / 7) * Math.PI * 2;
        b.add(
          unitSphere,
          xform(Math.sin(th) * HS(0.296), HY(0.19), Math.cos(th) * HS(0.296), 0, 0, 0, 0.052 * HD, 0.045 * HD, 0.052 * HD),
          cols[i % cols.length],
        );
      }
      b.add(unitSphere, xform(0, HY(0.2), HZ(0.288), 0, 0, 0, 0.05 * HD, 0.05 * HD, 0.04 * HD), FLOWER_ROSE);
    } else if (hat === "capeline") {
      // Capeline de paille : large bord plat, calotte bombee et ruban corail.
      const straw = new THREE.Matrix4().makeTranslation(0, HY(0.24), HZ(-0.03));
      straw.multiply(new THREE.Matrix4().makeRotationX(-0.12));
      b.add(new THREE.CylinderGeometry(HS(0.62), HS(0.66), HS(0.045), 22), straw.clone().multiply(xform(0, HS(0), 0)), GOLD);
      b.add(
        new THREE.SphereGeometry(HS(0.27), 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        straw.clone().multiply(xform(0, HS(0.02), 0, 0, 0, 0, 1, 0.8, 1)),
        GOLD,
      );
      b.add(new THREE.TorusGeometry(HS(0.3), HS(0.035), 8, 20), straw.clone().multiply(xform(0, HS(0.075), 0, Math.PI / 2, 0, 0)), TORII_RED);
    } else if (hat === "bonnet") {
      // Bonnet de neige : calotte douce bordee de fourrure, pompon sur le sommet.
      b.add(
        new THREE.SphereGeometry(HS(0.335), 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        xform(0, HY(0.1), HZ(-0.02), 0, 0, 0, 1, 0.95, 1),
        FROST_EDGE,
      );
      b.add(new THREE.TorusGeometry(HS(0.315), HS(0.055), 8, 22), xform(0, HY(0.2), HZ(-0.02), Math.PI / 2, 0, 0), FROST_CORE);
      b.add(unitSphere, xform(0, HY(0.44), HZ(-0.02), 0, 0, 0, 0.085 * HD, 0.085 * HD, 0.085 * HD), FROST_CORE);
    } else if (hat === "chapeau_fete") {
      // Chapeau de fete d'Akatsuki : petit chapeau rond corail, ruban dore et grelots.
      const party = new THREE.Matrix4().makeTranslation(0, HY(0.27), HZ(-0.02));
      party.multiply(new THREE.Matrix4().makeRotationX(-0.14));
      b.add(new THREE.CylinderGeometry(HS(0.44), HS(0.47), HS(0.04), 22), party.clone().multiply(xform(0, HS(0), 0)), TORII_RED);
      b.add(new THREE.CylinderGeometry(HS(0.27), HS(0.31), HS(0.24), 18), party.clone().multiply(xform(0, HS(0.13), 0)), TORII_RED);
      b.add(new THREE.TorusGeometry(HS(0.295), HS(0.032), 8, 20), party.clone().multiply(xform(0, HS(0.11), 0, Math.PI / 2, 0, 0)), GOLD);
      for (const side of [-1, 1]) {
        b.add(
          unitSphere,
          party.clone().multiply(xform(side * HS(0.45), HS(0.02), 0, 0, 0, 0, 0.05 * HD, 0.05 * HD, 0.05 * HD)),
          GOLD,
        );
      }
    }
  } else if (hat === "bandeau") {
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
  const gripsStaff = hero && accessory === "baton";
  for (const side of [-1, 1]) {
    const grip = gripsStaff && side === 1;
    const armX = (grip ? 0.43 : 0.38) * W;
    const armAngle = grip ? 0.52 : 0.42;
    if (outfit === "tunique") {
      b.add(new THREE.CapsuleGeometry(0.075 * W, 0.26 * H, 4, 10), xform(side * armX, BY(0.84), BZ(0.02), 0, 0, side * armAngle), fur);
      b.add(new THREE.SphereGeometry(0.1 * W, 12, 10), xform(side * 0.36 * W, BY(0.98), 0), robe);
    } else {
      b.add(new THREE.CapsuleGeometry(0.075 * W, 0.26 * H, 4, 10), xform(side * armX, BY(0.84), BZ(0.02), 0, 0, side * armAngle), robe);
    }
    if (grip) {
      // Main droite refermee sur le fut du baton.
      b.add(new THREE.SphereGeometry(0.084 * W, 10, 8), xform(0.565 * W, BY(0.63), BZ(0.1)), fur);
    } else {
      b.add(new THREE.SphereGeometry(0.082 * W, 10, 8), xform(side * 0.48 * W, BY(0.63), BZ(0.03)), fur);
    }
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
    if (hero) {
      // Baton de marche tenu dans la main droite : la main se referme sur le fut,
      // legerement incline vers l'exterieur, et le feu-follet reste sous le bord des
      // couvre-chefs et a l'ecart de la tete : plus de confusion chapeau / baton.
      const gx = 0.565 * W;
      const gy = BY(0.63);
      const gz = BZ(0.1);
      const lean = -0.21;
      const staffM = new THREE.Matrix4().makeTranslation(gx, gy, gz);
      staffM.multiply(new THREE.Matrix4().makeRotationZ(lean));
      const yBottom = -0.62 * H;
      const yTop = 0.74 * H;
      b.add(
        new THREE.CylinderGeometry(0.026 * W, 0.038 * W, yTop - yBottom, 10),
        staffM.clone().multiply(xform(0, (yTop + yBottom) / 2, 0)),
        WOOD_DARK,
      );
      // Coupelle et anneau dores au sommet du fut.
      b.add(
        new THREE.CylinderGeometry(0.075 * W, 0.042 * W, 0.06 * H, 12),
        staffM.clone().multiply(xform(0, yTop + 0.02 * H, 0)),
        GOLD_DEEP,
      );
      b.add(
        new THREE.TorusGeometry(0.07 * W, 0.018 * W, 6, 12),
        staffM.clone().multiply(xform(0, yTop + 0.05 * H, 0, Math.PI / 2, 0, 0)),
        GOLD,
      );
      // Feu-follet et pointe de flamme dans l'axe du fut : flamme dans les tons
      // abricot de la palette, bien distincte du jaune paille du kasa.
      const ballY = yTop + 0.105 * H;
      b.add(
        unitSphere,
        staffM.clone().multiply(xform(0, ballY, 0, 0, 0, 0, 0.075 * W, 0.075 * W, 0.075 * W)),
        FLAME_INNER,
        { toneShift: 2 },
      );
      b.add(
        unitSphere,
        staffM.clone().multiply(xform(0, ballY - 0.01 * H, 0, 0, 0, 0, 0.042 * W, 0.042 * W, 0.042 * W)),
        FLAME_OUTER,
        { toneShift: 2 },
      );
      b.add(
        new THREE.ConeGeometry(0.045 * W, 0.14 * H, 10),
        staffM.clone().multiply(xform(0, ballY + 0.062 * W + 0.06 * H, 0)),
        FLAME_INNER,
        { toneShift: 2 },
      );
      // Doigts : petit bourrelet de pelage autour du fut, sous la main.
      b.add(new THREE.TorusGeometry(0.04 * W, 0.022 * W, 6, 12), xform(gx, gy - 0.012 * H, gz, Math.PI / 2, 0, 0), fur);
    } else {
      // Baton historique (PNJ) : inchange.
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
    }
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
  } else if (accessory === "foulard") {
    // Foulard de renard : tour de cou rouge soutenu et liseré crème (lisible à l'échelle de jeu
    // sur les robes pastel), nœud devant et deux pans bordés qui retombent sur la poitrine.
    const ringR = 0.235 * W * topW;
    b.add(new THREE.TorusGeometry(ringR, 0.078 * W, 12, 22), xform(0, BY(1.04), 0, Math.PI / 2, 0, 0), SCARF_RED);
    b.add(new THREE.TorusGeometry(ringR, 0.024 * W, 8, 22), xform(0, BY(1.09), 0, Math.PI / 2, 0, 0), SCARF_TRIM);
    b.add(unitSphere, xform(0.03 * W, BY(1.0), BZ(0.31), 0, 0, 0, 0.085 * W, 0.075 * W, 0.06 * W), SCARF_RED);
    b.add(unitSphere, xform(0.03 * W, BY(1.0), BZ(0.335), 0, 0, 0, 0.048 * W, 0.043 * W, 0.036 * W), SCARF_TRIM);
    const pan1 = xform(0.15 * W, BY(0.84), BZ(0.32), -0.12, 0, 0.12);
    b.add(new THREE.BoxGeometry(0.15 * W, 0.42 * H, 0.045 * W), pan1.clone(), SCARF_RED);
    b.add(new THREE.BoxGeometry(0.155 * W, 0.055 * H, 0.05 * W), pan1.clone().multiply(xform(0, -0.19 * H, 0)), SCARF_TRIM);
    const pan2 = xform(0.27 * W, BY(0.89), BZ(0.28), -0.08, 0, 0.22);
    b.add(new THREE.BoxGeometry(0.12 * W, 0.32 * H, 0.04 * W), pan2.clone(), SCARF_RED);
    b.add(new THREE.BoxGeometry(0.125 * W, 0.05 * H, 0.045 * W), pan2.clone().multiply(xform(0, -0.145 * H, 0)), SCARF_TRIM);
  } else if (accessory === "moufles") {
    // Moufles de neige : deux poches de fourrure claire autour des mains, bordees de blanc.
    for (const side of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.105 * W, 12, 10), xform(side * 0.48 * W, BY(0.63), BZ(0.03), 0, 0, 0, 1, 0.95, 1), FROST_EDGE);
      b.add(new THREE.TorusGeometry(0.08 * W, 0.026 * W, 8, 14), xform(side * 0.485 * W, BY(0.7), BZ(0.03), Math.PI / 2, 0, 0), FROST_CORE);
    }
  } else if (accessory === "eventail") {
    // Eventail d'aurore deploye dans la main, plumes rose et or.
    const fx = 0.58 * W;
    const fy = BY(0.74);
    const fz = BZ(0.16);
    const fan = new THREE.Matrix4().makeTranslation(fx, fy, fz);
    fan.multiply(new THREE.Matrix4().makeRotationZ(-0.5));
    fan.multiply(new THREE.Matrix4().makeRotationX(0.25));
    for (let i = 0; i < 5; i += 1) {
      const a = -0.55 + i * 0.275;
      b.add(
        new THREE.BoxGeometry(0.035 * W, 0.3 * H, 0.022 * W),
        fan.clone().multiply(xform(Math.sin(a) * 0.14 * H, 0.15 * H, Math.cos(a) * 0.03 * H, 0, 0, -a)),
        i % 2 === 0 ? TORII_RED : GOLD,
      );
    }
    b.add(unitSphere, fan.clone().multiply(xform(0, 0, 0, 0, 0, 0, 0.03 * W, 0.03 * W, 0.03 * W)), GOLD_DEEP);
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
