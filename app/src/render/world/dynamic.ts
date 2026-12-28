import * as THREE from "three";
import { EngravingBatch, xform } from "../engraving/batch";
import {
  STONE, STONE_DARK, INK, LANTERN_GLOW, BRAZIER_METAL, BRAZIER_BOWL, BRAZIER_RIM, EMBERS,
  FLAME_OUTER, FLAME_INNER, HERB_STEM, HERB_LEAF, HERB_LEAF_LIGHT, HERB_FLOWER, HERB_CORE,
  BUSH_1, BUSH_2, BUSH_3, BUSH_TRUNK, BERRY, MARKER_QUEST, MARKER_TURNIN, MARKER_TARGET, MARKER_FAMILIAR, MARKER_BG,
  GLOW_CORE, GLOW_MID, GLOW_EDGE, GLOW_OUT, WOOD, WOOD_DARK, PAPER, TORII_RED,
  TEA_STEM, TEA_LEAF_1, TEA_LEAF_2, TEA_LEAF_3, TEA_BUD,
  CHIME_FRAME, CHIME_TUBE, CHIME_TUBE_ALT, MOON_PETAL, MOON_PETAL_DEEP, MOON_CORE,
  MIST_VEIL, MIST_VEIL_DEEP,
  FROST_CORE, FROST_EDGE, FROST_BASE, MIRROR_STONE, MIRROR_FACE, MIRROR_GLOW,
  SKY_LANTERN_PAPER, SKY_LANTERN_TRIM, DRUM_BODY, DRUM_SKIN, DRUM_RIM, DRUM_RIB, CACHE_RIBBON,
} from "../../palette";

/**
 * Objets dynamiques du monde (etat changeable en jeu) : lanternes de quete, braseros,
 * herbes-lune, buissons a baies, marqueurs flottants et halos de lumiere.
 */

function surfaceMesh(group: THREE.Group): THREE.Mesh {
  const mesh = group.getObjectByName("engraved-static") as THREE.Mesh | undefined;
  if (!mesh) throw new Error("Mesh grave introuvable dans le lot");
  return mesh;
}

// --- Textures procedurales (canvas) ----------------------------------------------------

let glowTexture: THREE.CanvasTexture | null = null;
export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, GLOW_CORE);
  g.addColorStop(0.35, GLOW_MID);
  g.addColorStop(0.7, GLOW_EDGE);
  g.addColorStop(1, GLOW_OUT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

export function createGlowSprite(scale = 2.4): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.85,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(scale);
  sprite.name = "glow";
  sprite.renderOrder = 5;
  sprite.raycast = () => undefined;
  return sprite;
}

export type MarkerKind = "quest" | "turnin" | "target" | "familiar";

let markerTextures: Record<MarkerKind, THREE.CanvasTexture> | null = null;
function getMarkerTexture(kind: MarkerKind): THREE.CanvasTexture {
  if (!markerTextures) {
    const make = (glyph: string, fg: string, bg: string): THREE.CanvasTexture => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d")!;
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = "bold 78px Georgia, 'Times New Roman', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(glyph, 64, 70);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    markerTextures = {
      quest: make("!", MARKER_QUEST, MARKER_BG),
      turnin: make("?", MARKER_TURNIN, MARKER_BG),
      target: make("✦", MARKER_TARGET, MARKER_BG),
      familiar: make("♥", MARKER_FAMILIAR, MARKER_BG),
    };
  }
  return markerTextures[kind];
}

export interface MarkerSprite {
  sprite: THREE.Sprite;
  set(kind: MarkerKind | null): void;
}

export function createMarker(): MarkerSprite {
  const mat = new THREE.SpriteMaterial({ map: getMarkerTexture("quest"), transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.62, 0.62, 1);
  sprite.renderOrder = 20;
  sprite.visible = false;
  sprite.raycast = () => undefined;
  return {
    sprite,
    set(kind: MarkerKind | null) {
      if (!kind) {
        sprite.visible = false;
        return;
      }
      mat.map = getMarkerTexture(kind);
      mat.needsUpdate = true;
      sprite.visible = true;
    },
  };
}

// --- Lanterne de quete ----------------------------------------------------------------

export interface LitRig {
  group: THREE.Group;
  setLit(lit: boolean): void;
  glow: THREE.Sprite;
}

export function buildQuestLantern(x: number, z: number): LitRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "quest-lantern";

  const stone = new EngravingBatch();
  stone.add(new THREE.CylinderGeometry(0.26, 0.36, 0.24, 10), xform(0, 0.12, 0), STONE_DARK);
  stone.add(new THREE.CylinderGeometry(0.1, 0.14, 0.85, 9), xform(0, 0.66, 0), STONE);
  stone.add(new THREE.CylinderGeometry(0.28, 0.22, 0.1, 8), xform(0, 1.12, 0), STONE_DARK);
  stone.add(new THREE.ConeGeometry(0.52, 0.3, 4), xform(0, 1.72, 0, 0, Math.PI / 4, 0), STONE_DARK);
  stone.add(new THREE.SphereGeometry(0.075, 8, 6), xform(0, 1.92, 0), STONE);
  // montants du caisson
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stone.add(new THREE.BoxGeometry(0.06, 0.4, 0.06), xform(sx * 0.19, 1.37, sz * 0.19), STONE_DARK);
    }
  }
  group.add(stone.build({ paperAmount: 0.68, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const light = new EngravingBatch();
  light.add(new THREE.BoxGeometry(0.34, 0.36, 0.34), xform(0, 1.37, 0), LANTERN_GLOW, { toneShift: 0.1 });
  const lightGroup = light.build({ paperAmount: 0.55, groundNoise: 0, lineStrength: 1, rim: 0.4, outlineThickness: 0.03 });
  group.add(lightGroup);
  const lightMesh = surfaceMesh(lightGroup);

  const glow = createGlowSprite(2.2);
  glow.position.set(0, 1.42, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    const u = lightMesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = lit ? 0.85 : 0;
    u.uniforms.uTone.value = lit ? 0.45 : -0.12;
    u.uniforms.uShade.value = lit ? 0.15 : 1;
    glow.visible = lit;
  };
  setLit(false);

  return { group, setLit, glow };
}

// --- Brasero du sanctuaire ------------------------------------------------------------

export function buildBrazier(x: number, z: number, baseY = 0.2): LitRig {
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.name = "brazier";

  const b = new EngravingBatch();
  // tres pieds
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    b.add(new THREE.CylinderGeometry(0.05, 0.07, 0.75, 7), xform(Math.cos(a) * 0.26, 0.36, Math.sin(a) * 0.26, Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28), BRAZIER_METAL);
  }
  // coupe
  b.add(new THREE.CylinderGeometry(0.44, 0.28, 0.34, 12), xform(0, 0.86, 0), BRAZIER_BOWL);
  b.add(new THREE.TorusGeometry(0.44, 0.05, 8, 16), xform(0, 1.03, 0, Math.PI / 2, 0, 0), BRAZIER_RIM);
  // braises
  b.add(new THREE.SphereGeometry(0.3, 10, 6), xform(0, 1.02, 0, 0, 0, 0, 1, 0.35, 1), EMBERS, { toneShift: -0.4 });
  group.add(b.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  // flamme (materiau lumiere)
  const flameBatch = new EngravingBatch();
  flameBatch.add(new THREE.ConeGeometry(0.26, 0.8, 9), xform(0, 1.46, 0), FLAME_OUTER, { toneShift: 0.6, outline: false });
  flameBatch.add(new THREE.ConeGeometry(0.14, 0.5, 9), xform(0, 1.36, 0.02), FLAME_INNER, { toneShift: 0.8, outline: false });
  const flameGroup = flameBatch.build({ paperAmount: 0.15, groundNoise: 0, lineStrength: 0, rim: 0, outlineThickness: 0.001, emissive: 0.85, hatch: 0 });
  flameGroup.visible = false;
  group.add(flameGroup);

  const glow = createGlowSprite(2.8);
  glow.position.set(0, 1.4, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    flameGroup.visible = lit;
    glow.visible = lit;
  };
  setLit(false);
  return { group, setLit, glow };
}

// --- Herbe-lune ---------------------------------------------------------------------

export interface HerbRig {
  group: THREE.Group;
  setAvailable(available: boolean): void;
}

export function buildHerb(x: number, z: number): HerbRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "herb";
  const b = new EngravingBatch();
  b.add(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 5), xform(0, 0.21, 0), HERB_STEM);
  const leaf = new THREE.SphereGeometry(1, 8, 6);
  const leaves: [number, number, number, number][] = [
    [0.16, 0.34, 0.02, 0.6],
    [-0.16, 0.36, 0.02, -0.6],
    [0.02, 0.38, 0.16, 0.35],
    [0.02, 0.38, -0.16, -0.3],
  ];
  for (const [dx, dy, dz, rot] of leaves) {
    b.add(leaf, xform(dx * 0.8, dy, dz * 0.8, 0, 0, rot, 0.18, 0.06, 0.07), HERB_LEAF);
    b.add(leaf, xform(dx * 1.35, dy + 0.08, dz * 1.35, 0.3 * Math.sign(dz || 1), 0, rot * 1.3, 0.2, 0.05, 0.075), HERB_LEAF_LIGHT);
  }
  // fleur lunaire
  b.add(new THREE.SphereGeometry(0.095, 10, 8), xform(0, 0.55, 0), HERB_FLOWER, { toneShift: 0.3 });
  b.add(new THREE.SphereGeometry(0.045, 8, 6), xform(0, 0.57, 0), HERB_CORE);
  group.add(b.build({ paperAmount: 0.62, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.028 }));

  const glow = createGlowSprite(1.1);
  glow.position.set(0, 0.55, 0);
  glow.material.opacity = 0.55;
  group.add(glow);

  return {
    group,
    setAvailable(available: boolean) {
      group.visible = available;
    },
  };
}

// --- Buisson a baies ------------------------------------------------------------------

export interface BushRig {
  group: THREE.Group;
  setBerries(count: number): void;
}

export function buildBush(x: number, z: number): BushRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "berry-bush";
  const b = new EngravingBatch();
  const blob = new THREE.IcosahedronGeometry(1, 1);
  b.add(blob, xform(0, 0.55, 0, 0, 0, 0, 0.72, 0.58, 0.68), BUSH_1);
  b.add(blob, xform(0.42, 0.4, 0.2, 0.3, 0, 0, 0.46, 0.4, 0.44), BUSH_2);
  b.add(blob, xform(-0.4, 0.42, -0.16, 0, 0.5, 0, 0.44, 0.4, 0.42), BUSH_3);
  b.add(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 6), xform(0, 0.16, 0), BUSH_TRUNK);
  group.add(b.build({ paperAmount: 0.68, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const berries: THREE.Mesh[] = [];
  const berryGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const berryMat = new THREE.MeshBasicMaterial({ color: BERRY });
  const spots: [number, number, number][] = [
    [0.25, 0.72, 0.45],
    [-0.3, 0.62, 0.42],
    [0.55, 0.48, 0.38],
    [-0.55, 0.52, -0.1],
    [0.1, 0.86, -0.2],
    [-0.12, 0.5, 0.62],
  ];
  for (const [bx, by, bz] of spots) {
    const berry = new THREE.Mesh(berryGeo, berryMat);
    berry.position.set(bx, by, bz);
    group.add(berry);
    berries.push(berry);
  }
  return {
    group,
    setBerries(count: number) {
      berries.forEach((berry, i) => {
        berry.visible = i < count && count > 0;
      });
      // Entre 1 et 2 baies restantes, on montre les premieres ; au-dela on plafonne aux 6 visuels.
      if (count > berries.length) berries.forEach((berry) => (berry.visible = true));
    },
  };
}

// --- Theier du verger (quete q5) -------------------------------------------------------

export interface TeaRig {
  group: THREE.Group;
  setAvailable(available: boolean): void;
}

export function buildTeaBush(x: number, z: number): TeaRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "tea-bush";
  const b = new EngravingBatch();
  b.add(new THREE.CylinderGeometry(0.06, 0.09, 0.42, 6), xform(0, 0.21, 0), TEA_STEM);
  const blob = new THREE.IcosahedronGeometry(1, 1);
  b.add(blob, xform(0, 0.62, 0, 0, 0.3, 0, 0.5, 0.42, 0.48), TEA_LEAF_1);
  b.add(blob, xform(0.36, 0.5, 0.16, 0.2, 0.8, 0, 0.34, 0.3, 0.32), TEA_LEAF_2);
  b.add(blob, xform(-0.34, 0.52, -0.12, 0, 0.4, 0, 0.34, 0.3, 0.32), TEA_LEAF_3);
  b.add(blob, xform(0.06, 0.9, 0.02, 0, 0.6, 0, 0.26, 0.22, 0.24), TEA_LEAF_2);
  // jeunes pousses claires
  const buds: [number, number, number][] = [
    [0.2, 0.9, 0.18],
    [-0.22, 0.84, -0.16],
    [0.02, 1.02, -0.12],
  ];
  for (const [bx, by, bz] of buds) {
    b.add(new THREE.ConeGeometry(0.07, 0.22, 6), xform(bx, by, bz, 0, 0.6, 0.15), TEA_BUD, { toneShift: 0.18 });
  }
  group.add(b.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));
  return {
    group,
    setAvailable(available: boolean) {
      group.visible = available;
    },
  };
}

// --- Carillon de la colline (quete q6) --------------------------------------------------

export interface ChimeRig {
  group: THREE.Group;
  setRung(rung: boolean): void;
  glow: THREE.Sprite;
}

export function buildChime(x: number, z: number): ChimeRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "wind-chime";

  const frame = new EngravingBatch();
  for (const sx of [-1, 1]) {
    frame.add(new THREE.CylinderGeometry(0.07, 0.09, 2.05, 7), xform(sx * 0.5, 1.025, 0), CHIME_FRAME);
    frame.add(new THREE.SphereGeometry(0.09, 8, 6), xform(sx * 0.5, 2.08, 0), WOOD_DARK);
  }
  // auvent et poutre de suspension
  frame.add(new THREE.BoxGeometry(1.5, 0.1, 0.36), xform(0, 2.2, 0, 0.08, 0, 0), WOOD_DARK);
  frame.add(new THREE.BoxGeometry(0.94, 0.07, 0.1), xform(0, 1.86, 0), CHIME_FRAME);
  group.add(frame.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  // tubes bronze (matiere lumiere : ils s'illuminent quand ils chantent)
  const tubes = new EngravingBatch();
  const defs: [number, number, string][] = [
    [-0.3, 0.78, CHIME_TUBE],
    [0, 0.9, CHIME_TUBE_ALT],
    [0.3, 0.7, CHIME_TUBE],
  ];
  for (const [tx, len, tint] of defs) {
    const top = 1.72;
    tubes.add(new THREE.CylinderGeometry(0.06, 0.06, len, 8), xform(tx, top - len / 2, 0), tint, { toneShift: 0.1 });
    tubes.add(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), xform(tx, top + 0.07, 0), CHIME_FRAME);
    tubes.add(new THREE.SphereGeometry(0.075, 8, 6), xform(tx, top - len - 0.04, 0), CHIME_TUBE_ALT);
  }
  const tubeGroup = tubes.build({ paperAmount: 0.38, groundNoise: 0, lineStrength: 0.8, rim: 0.4, outlineThickness: 0.028 });
  group.add(tubeGroup);
  const tubeMesh = surfaceMesh(tubeGroup);

  const glow = createGlowSprite(1.9);
  glow.position.set(0, 1.4, 0);
  glow.visible = false;
  group.add(glow);

  const setRung = (rung: boolean) => {
    const u = tubeMesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = rung ? 0.75 : 0;
    u.uniforms.uTone.value = rung ? 0.4 : -0.05;
    u.uniforms.uShade.value = rung ? 0.2 : 1;
    glow.visible = rung;
  };
  setRung(false);
  return { group, setRung, glow };
}

// --- Fleur de lune des sources (quete q7) -----------------------------------------------

export interface MoonFlowerRig {
  group: THREE.Group;
  setBloomed(bloomed: boolean): void;
  glow: THREE.Sprite;
}

export function buildMoonFlower(x: number, z: number): MoonFlowerRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "moon-flower";

  // tige et feuilles (toujours visibles)
  const base = new EngravingBatch();
  base.add(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 6), xform(0, 0.21, 0), HERB_STEM);
  const leaf = new THREE.SphereGeometry(1, 8, 6);
  base.add(leaf, xform(0.15, 0.2, 0.02, 0, 0, 0.5, 0.16, 0.05, 0.07), HERB_LEAF);
  base.add(leaf, xform(-0.15, 0.24, 0.02, 0, 0, -0.55, 0.16, 0.05, 0.07), HERB_LEAF_LIGHT);
  base.add(leaf, xform(0.02, 0.26, -0.14, 0.4, 0, 0.2, 0.14, 0.045, 0.06), HERB_LEAF);
  group.add(base.build({ paperAmount: 0.64, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.026 }));

  // bouton ferme
  const budBatch = new EngravingBatch();
  budBatch.add(new THREE.SphereGeometry(0.12, 10, 8), xform(0, 0.5, 0, 0, 0, 0, 0.75, 1.15, 0.75), MOON_PETAL_DEEP, { toneShift: 0.08 });
  budBatch.add(new THREE.ConeGeometry(0.075, 0.14, 6), xform(0, 0.65, 0), TEA_LEAF_2);
  const bud = budBatch.build({ paperAmount: 0.62, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.026 });
  group.add(bud);

  // fleur eclosion (cachee avant la Lueur)
  const openBatch = new EngravingBatch();
  const petal = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const tint = i % 2 === 0 ? MOON_PETAL : MOON_PETAL_DEEP;
    openBatch.add(petal, xform(Math.cos(a) * 0.17, 0.55, Math.sin(a) * 0.17, 0, -a, 0.22, 0.19, 0.055, 0.1), tint, { toneShift: 0.12 });
  }
  openBatch.add(new THREE.SphereGeometry(0.075, 10, 8), xform(0, 0.575, 0), MOON_CORE, { toneShift: 0.25 });
  const openGroup = openBatch.build({ paperAmount: 0.55, groundNoise: 0, lineStrength: 1, rim: 0.8, outlineThickness: 0.024, emissive: 0.35 });
  openGroup.visible = false;
  group.add(openGroup);

  const glow = createGlowSprite(1.25);
  glow.position.set(0, 0.58, 0);
  glow.visible = false;
  group.add(glow);

  return {
    group,
    glow,
    setBloomed(bloomed: boolean) {
      bud.visible = !bloomed;
      openGroup.visible = bloomed;
      glow.visible = bloomed;
    },
  };
}

// --- Nappe de brume (quete q8) ----------------------------------------------------------

export interface MistRig {
  group: THREE.Group;
  setCleared(cleared: boolean): void;
}

export function buildMist(x: number, z: number): MistRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "mist-veil";
  const geo = new THREE.SphereGeometry(1, 12, 8);
  const matLight = new THREE.MeshBasicMaterial({ color: MIST_VEIL, transparent: true, opacity: 0.42, depthWrite: false });
  const matDeep = new THREE.MeshBasicMaterial({ color: MIST_VEIL_DEEP, transparent: true, opacity: 0.34, depthWrite: false });
  const puffs: [number, number, number, number, number, number, boolean][] = [
    [0, 0.75, 0, 0.95, 0.55, 0.8, false],
    [-0.75, 0.6, 0.25, 0.7, 0.45, 0.65, true],
    [0.7, 0.65, -0.2, 0.72, 0.48, 0.62, true],
    [0.1, 1.15, 0.1, 0.6, 0.38, 0.58, false],
    [-0.35, 0.5, -0.45, 0.58, 0.36, 0.52, true],
  ];
  for (const [px, py, pz, sx, sy, sz, deep] of puffs) {
    const mesh = new THREE.Mesh(geo, deep ? matDeep : matLight);
    mesh.position.set(px, py, pz);
    mesh.scale.set(sx, sy, sz);
    mesh.renderOrder = 4;
    group.add(mesh);
  }
  return {
    group,
    setCleared(cleared: boolean) {
      group.visible = !cleared;
    },
  };
}

// --- Parchemin du Grand Renard ---------------------------------------------------------

export interface ScrollRig {
  group: THREE.Group;
}

/**
 * Vieux parchemin cloue sur un petit poteau de bois, pres du sanctuaire de la place :
 * le lire revele le sanctuaire du Grand Renard sur la vue (zone connue sans y etre alle).
 */
export function buildScroll(x: number, z: number): ScrollRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "grand-fox-scroll";
  const b = new EngravingBatch();
  // Socle de pierre et poteau
  b.add(new THREE.CylinderGeometry(0.17, 0.23, 0.14, 10), xform(0, 0.07, 0), STONE_DARK);
  b.add(new THREE.CylinderGeometry(0.07, 0.095, 1.22, 8), xform(0, 0.72, 0), WOOD_DARK);
  // Planche et parchemin legerement inclines vers le lecteur
  const tilt = -0.3;
  b.add(new THREE.BoxGeometry(0.8, 0.62, 0.055), xform(0, 1.44, 0.06, tilt, 0, 0), WOOD);
  b.add(new THREE.BoxGeometry(0.66, 0.48, 0.03), xform(0, 1.44, 0.105, tilt, 0, 0), PAPER);
  // Lignes d'encre et sceau vermillon du Grand Renard
  const lines: [number, number][] = [
    [0.125, 0.46],
    [0.05, 0.52],
    [-0.025, 0.42],
    [-0.1, 0.34],
  ];
  for (const [dy, w] of lines) {
    b.add(new THREE.BoxGeometry(w, 0.024, 0.012), xform(-(0.66 - w) * 0.45, 1.44 + dy, 0.128 + dy * 0.31, tilt, 0, 0), INK);
  }
  b.add(new THREE.BoxGeometry(0.1, 0.1, 0.02), xform(0.2, 1.335, 0.075, tilt, 0, 0), TORII_RED);
  // Petit auvent de bois pour proteger le parchemin
  b.add(new THREE.BoxGeometry(0.94, 0.07, 0.36), xform(0, 1.82, 0.07, 0.14, 0, 0), WOOD_DARK);
  group.add(b.build({ paperAmount: 0.64, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.026 }));
  return { group };
}

// --- Cristal de givre de Yukimura (Souffle de givre, q11) ------------------------------

export function buildFrostCrystal(x: number, z: number): LitRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "frost-crystal";

  const base = new EngravingBatch();
  base.add(new THREE.CylinderGeometry(0.34, 0.46, 0.2, 9), xform(0, 0.1, 0), FROST_BASE);
  base.add(new THREE.IcosahedronGeometry(0.2, 0), xform(0.24, 0.2, 0.12, 0, 0.4, 0, 1, 0.7, 1), FROST_BASE);
  base.add(new THREE.IcosahedronGeometry(0.16, 0), xform(-0.22, 0.16, -0.14, 0, 0.2, 0, 1, 0.6, 1), FROST_BASE);
  group.add(base.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const shards = new EngravingBatch();
  shards.add(new THREE.ConeGeometry(0.17, 1.15, 5), xform(0, 0.74, 0, 0, 0.2, 0), FROST_EDGE, { toneShift: 0.15 });
  shards.add(new THREE.ConeGeometry(0.12, 0.78, 5), xform(0.3, 0.54, 0.12, 0.2, 0.9, 0.28), FROST_CORE, { toneShift: 0.12 });
  shards.add(new THREE.ConeGeometry(0.11, 0.66, 5), xform(-0.28, 0.48, -0.1, -0.15, 0.4, -0.3), FROST_EDGE, { toneShift: 0.08 });
  shards.add(new THREE.ConeGeometry(0.09, 0.5, 5), xform(0.02, 0.4, -0.3, 0.3, 0.1, 0.22), FROST_CORE, { toneShift: 0.1 });
  const shardGroup = shards.build({ paperAmount: 0.4, groundNoise: 0, lineStrength: 0.9, rim: 0.6, outlineThickness: 0.028, emissive: 0.08 });
  group.add(shardGroup);
  const mesh = surfaceMesh(shardGroup);

  const glow = createGlowSprite(1.9);
  glow.position.set(0, 0.9, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    const u = mesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = lit ? 0.82 : 0.08;
    u.uniforms.uTone.value = lit ? 0.42 : 0;
    u.uniforms.uShade.value = lit ? 0.25 : 1;
    glow.visible = lit;
  };
  setLit(false);
  return { group, setLit, glow };
}

// --- Miroir d'aurore d'Akatsuki (Eclat de miroir, q12) ---------------------------------

export function buildMirrorStone(x: number, z: number): LitRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "mirror-stone";

  const frame = new EngravingBatch();
  frame.add(new THREE.CylinderGeometry(0.4, 0.5, 0.18, 10), xform(0, 0.09, 0), MIRROR_STONE);
  frame.add(new THREE.BoxGeometry(0.18, 0.62, 0.16), xform(0, 0.48, 0), MIRROR_STONE);
  frame.add(new THREE.TorusGeometry(0.4, 0.075, 8, 18), xform(0, 1.24, 0), MIRROR_STONE);
  frame.add(new THREE.SphereGeometry(0.09, 8, 6), xform(0, 1.76, 0), MIRROR_STONE);
  group.add(frame.build({ paperAmount: 0.64, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const face = new EngravingBatch();
  face.add(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20), xform(0, 1.24, 0, Math.PI / 2, 0, 0), MIRROR_FACE, { toneShift: 0.18 });
  face.add(new THREE.TorusGeometry(0.14, 0.025, 6, 12), xform(0, 1.24, 0.04), MIRROR_GLOW, { toneShift: 0.2 });
  const faceGroup = face.build({ paperAmount: 0.34, groundNoise: 0, lineStrength: 0.8, rim: 0.5, outlineThickness: 0.024, emissive: 0.04 });
  group.add(faceGroup);
  const mesh = surfaceMesh(faceGroup);

  const glow = createGlowSprite(2.0);
  glow.position.set(0, 1.24, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    const u = mesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = lit ? 0.88 : 0.04;
    u.uniforms.uTone.value = lit ? 0.46 : 0;
    u.uniforms.uShade.value = lit ? 0.2 : 1;
    glow.visible = lit;
  };
  setLit(false);
  return { group, setLit, glow };
}

// --- Lanterne celeste (Lueur d'aurore, q13) --------------------------------------------

export function buildSkyLantern(x: number, z: number): LitRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "sky-lantern";

  const post = new EngravingBatch();
  post.add(new THREE.CylinderGeometry(0.07, 0.1, 0.16, 8), xform(0, 0.08, 0), STONE_DARK);
  post.add(new THREE.CylinderGeometry(0.045, 0.065, 1.95, 7), xform(0, 1.05, 0), WOOD_DARK);
  post.add(new THREE.BoxGeometry(0.56, 0.06, 0.06), xform(0.24, 1.98, 0), WOOD_DARK);
  group.add(post.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const lantern = new EngravingBatch();
  lantern.add(new THREE.CylinderGeometry(0.2, 0.16, 0.44, 12), xform(0.46, 1.68, 0), SKY_LANTERN_PAPER, { toneShift: 0.16 });
  lantern.add(new THREE.TorusGeometry(0.2, 0.03, 6, 14), xform(0.46, 1.9, 0, Math.PI / 2, 0, 0), SKY_LANTERN_TRIM);
  lantern.add(new THREE.TorusGeometry(0.16, 0.03, 6, 14), xform(0.46, 1.46, 0, Math.PI / 2, 0, 0), SKY_LANTERN_TRIM);
  lantern.add(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 5), xform(0.46, 1.92, 0), SKY_LANTERN_TRIM);
  const lanternGroup = lantern.build({ paperAmount: 0.34, groundNoise: 0, lineStrength: 0.8, rim: 0.4, outlineThickness: 0.024, emissive: 0.04 });
  group.add(lanternGroup);
  const mesh = surfaceMesh(lanternGroup);

  const glow = createGlowSprite(2.1);
  glow.position.set(0.46, 1.68, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    const u = mesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = lit ? 0.9 : 0.04;
    u.uniforms.uTone.value = lit ? 0.48 : -0.05;
    u.uniforms.uShade.value = lit ? 0.15 : 1;
    glow.visible = lit;
  };
  setLit(false);
  return { group, setLit, glow };
}

// --- Tambour de fete (Melodie du tambour, q15/q16) --------------------------------------

export function buildFestivalDrum(x: number, z: number): LitRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "festival-drum";

  const stand = new EngravingBatch();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      stand.add(new THREE.BoxGeometry(0.1, 0.62, 0.1), xform(sx * 0.42, 0.31, sz * 0.24, sz * 0.09, 0, -sx * 0.09), WOOD_DARK);
    }
  }
  stand.add(new THREE.BoxGeometry(1.02, 0.09, 0.56), xform(0, 0.62, 0), WOOD);
  group.add(stand.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const drum = new EngravingBatch();
  drum.add(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), xform(0, 1.02, 0, Math.PI / 2, 0, 0), DRUM_BODY, { toneShift: 0.1 });
  drum.add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16), xform(0, 1.02, 0.26, Math.PI / 2, 0, 0), DRUM_SKIN, { toneShift: 0.14 });
  drum.add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16), xform(0, 1.02, -0.26, Math.PI / 2, 0, 0), DRUM_SKIN, { toneShift: 0.14 });
  drum.add(new THREE.TorusGeometry(0.4, 0.035, 6, 16), xform(0, 1.02, 0.29), DRUM_RIM);
  drum.add(new THREE.TorusGeometry(0.4, 0.035, 6, 16), xform(0, 1.02, -0.29), DRUM_RIM);
  drum.add(new THREE.TorusGeometry(0.43, 0.025, 6, 16), xform(0, 1.02, 0), DRUM_RIB);
  const drumGroup = drum.build({ paperAmount: 0.46, groundNoise: 0, lineStrength: 0.9, rim: 0.6, outlineThickness: 0.028, emissive: 0.05 });
  group.add(drumGroup);
  const mesh = surfaceMesh(drumGroup);

  const glow = createGlowSprite(2.0);
  glow.position.set(0, 1.02, 0);
  glow.visible = false;
  group.add(glow);

  const setLit = (lit: boolean) => {
    const u = mesh.material as THREE.ShaderMaterial;
    u.uniforms.uEmissive.value = lit ? 0.78 : 0.05;
    u.uniforms.uTone.value = lit ? 0.42 : 0;
    u.uniforms.uShade.value = lit ? 0.25 : 1;
    glow.visible = lit;
  };
  setLit(false);
  return { group, setLit, glow };
}

// --- Cachette secrete (Flair du familier, q12/q14) ---------------------------------------

export interface CacheRig {
  group: THREE.Group;
  setDug(dug: boolean): void;
  glow: THREE.Sprite;
}

export function buildCache(x: number, z: number): CacheRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.name = "cache";

  const mound = new EngravingBatch();
  const blob = new THREE.IcosahedronGeometry(1, 1);
  mound.add(blob, xform(0, 0.32, 0, 0, 0.2, 0, 0.62, 0.4, 0.58), BUSH_1);
  mound.add(blob, xform(0.34, 0.26, 0.16, 0.3, 0.7, 0, 0.4, 0.3, 0.38), BUSH_2);
  mound.add(blob, xform(-0.32, 0.28, -0.12, 0, 0.3, 0, 0.38, 0.28, 0.36), BUSH_3);
  // Ruban colore qui depasse du feuillage : repere discret a flairer
  mound.add(new THREE.BoxGeometry(0.1, 0.3, 0.04), xform(0.08, 0.62, 0.16, 0.24, 0.2, 0.28), CACHE_RIBBON);
  group.add(mound.build({ paperAmount: 0.68, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.03 }));

  const open = new EngravingBatch();
  open.add(new THREE.CylinderGeometry(0.24, 0.18, 0.2, 10), xform(0, 0.1, 0), WOOD_DARK);
  open.add(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 10), xform(0, 0.23, 0, 0.16, 0, 0), WOOD);
  open.add(new THREE.BoxGeometry(0.46, 0.05, 0.46), xform(-0.2, 0.2, 0, 0, 0.5, 0.9), WOOD);
  const openGroup = open.build({ paperAmount: 0.66, groundNoise: 0, lineStrength: 1, rim: 1, outlineThickness: 0.028 });
  openGroup.visible = false;
  group.add(openGroup);

  const glow = createGlowSprite(1.5);
  glow.position.set(0, 0.55, 0);
  glow.visible = false;
  group.add(glow);

  return {
    group,
    glow,
    setDug(dug: boolean) {
      openGroup.visible = dug;
      glow.visible = dug;
    },
  };
}
