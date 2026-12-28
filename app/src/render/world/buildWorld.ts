import * as THREE from "three";
import { EngravingBatch, xform } from "../engraving/batch";
import { createEngravingMaterial } from "../engraving/engraving";
import { pagodaRoofGeometry, prismRoofGeometry, ribbonGeometry, riverRibbonGeometry, seededRandom } from "./shapes";
import * as W from "../../simulation/worldData";

/**
 * Decor statique du monde : Vicus Kitsune + le Bois du Grand Renard.
 * Tout est fusionne en deux lots graves (sol + objets) et un ruban d'eau animes.
 */

import {
  INK, STONE, STONE_DARK, WOOD, WOOD_DARK, WALL, WALL_WARM, WINDOW, DOOR, ROOF_CORAL, ROOF_PEACH,
  ROOF_ROSE, ROOF_MINT, TORII_RED, TORII_DARK, TRIM_ROSE, GOLD, GOLD_DEEP, CRATE, CRATE_LIGHT, CLAY, CLAY_DARK, SIGN,
  ROPE, PLATFORM, DEN_MOUND, BRIDGE_DECK, BRIDGE_DECK_ALT, BRIDGE_BEAM, LEAF, LEAF_LIGHT, BLOSSOM,
  BAMBOO_1, BAMBOO_2, BAMBOO_3, TRUNK, TRUNK_DARK, GRASS_1, GRASS_2, SNOW, MOUNTAIN_1,
  WATER, GROUND, GROUND_PLAZA, GROUND_RING, GROUND_PATH, GROUND_PATH_EDGE, GROUND_SAFE, GROUND_CLEARING, GROUND_BANK,
  LANTERN_GLOW, FLOWER_ROSE, FLOWER_GOLD, FLOWER_PINK, STEM, POND_RIM,
} from "../../palette";

type Opts = { toneShift?: number; outline?: boolean };

function part(
  batch: EngravingBatch,
  base: THREE.Matrix4,
  geo: THREE.BufferGeometry,
  local: THREE.Matrix4,
  tint: string,
  opts?: Opts,
): void {
  batch.add(geo, new THREE.Matrix4().multiplyMatrices(base, local), tint, opts);
}

// --- Batiments -----------------------------------------------------------------------

function addHouse(batch: EngravingBatch, b: W.BuildingDef): void {
  const w = b.hw * 2;
  const d = b.hd * 2;
  const base = xform(b.x, 0, b.z);
  const wallH = 1.55;
  const floor = 0.28;
  part(batch, base, new THREE.BoxGeometry(w + 0.2, floor, d + 0.2), xform(0, floor / 2, 0), STONE);
  part(batch, base, new THREE.BoxGeometry(w - 0.3, wallH, d - 0.3), xform(0, floor + wallH / 2, 0), b.tint ?? WALL);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      part(
        batch,
        base,
        new THREE.BoxGeometry(0.16, wallH, 0.16),
        xform(sx * (w / 2 - 0.12), floor + wallH / 2, sz * (d / 2 - 0.12)),
        WOOD_DARK,
      );
    }
  }
  // poutre horizontale de facade
  part(batch, base, new THREE.BoxGeometry(w - 0.1, 0.14, 0.12), xform(0, floor + wallH - 0.14, d / 2 - 0.12), WOOD_DARK);
  // toit
  part(batch, base, prismRoofGeometry(w + 0.9, d + 0.9, 1.0), xform(0, floor + wallH, 0), b.roof ?? ROOF_PEACH);
  part(batch, base, new THREE.BoxGeometry(w + 1.0, 0.16, 0.24), xform(0, floor + wallH + 1.02, 0), WOOD_DARK);
  // porte
  part(batch, base, new THREE.BoxGeometry(0.85, 1.15, 0.1), xform(0, floor + 0.58, d / 2 - 0.12), DOOR);
  // fenetres (cote +Z)
  for (const sx of [-1, 1]) {
    part(batch, base, new THREE.BoxGeometry(0.55, 0.5, 0.08), xform(sx * w * 0.3, floor + 0.92, d / 2 - 0.12), WINDOW, { toneShift: -0.08 });
  }
}

function addPagoda(batch: EngravingBatch, b: W.BuildingDef): void {
  const base = xform(b.x, 0, b.z);
  const roof = b.roof ?? ROOF_CORAL;
  const wall = b.tint ?? WALL_WARM;
  // soubassement
  part(batch, base, new THREE.BoxGeometry(b.hw * 2 + 1.3, 0.32, b.hd * 2 + 1.3), xform(0, 0.16, 0), STONE);
  part(batch, base, new THREE.BoxGeometry(1.6, 0.16, 0.9), xform(0, 0.08, b.hd + 0.75), STONE, { toneShift: -0.06 });
  // niveau 1
  part(batch, base, new THREE.BoxGeometry(4.0, 1.6, 4.0), xform(0, 0.32 + 0.8, 0), wall);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      part(batch, base, new THREE.BoxGeometry(0.2, 1.6, 0.2), xform(sx * 1.9, 0.32 + 0.8, sz * 1.9), TRIM_ROSE);
    }
  }
  part(batch, base, new THREE.BoxGeometry(1.2, 1.3, 0.12), xform(0, 0.32 + 0.65, 2.0), DOOR);
  part(batch, base, new THREE.BoxGeometry(0.55, 0.5, 0.1), xform(-1.35, 0.32 + 1.0, 2.0), WINDOW, { toneShift: -0.08 });
  part(batch, base, new THREE.BoxGeometry(0.55, 0.5, 0.1), xform(1.35, 0.32 + 1.0, 2.0), WINDOW, { toneShift: -0.08 });
  // toit 1
  part(batch, base, pagodaRoofGeometry(3.35, 1.15), xform(0, 0.32 + 1.6, 0), roof);
  // niveau 2
  part(batch, base, new THREE.BoxGeometry(2.7, 1.3, 2.7), xform(0, 2.7 + 0.55, 0), wall);
  part(batch, base, new THREE.BoxGeometry(0.9, 0.45, 0.08), xform(0, 3.1, 1.36), DOOR);
  part(batch, base, pagodaRoofGeometry(2.65, 0.95), xform(0, 3.95, 0), roof);
  // niveau 3
  part(batch, base, new THREE.BoxGeometry(1.8, 1.1, 1.8), xform(0, 4.75 + 0.5, 0), wall);
  part(batch, base, pagodaRoofGeometry(2.1, 1.0), xform(0, 5.8, 0), roof);
  // fleche
  part(batch, base, new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8), xform(0, 7.25, 0), GOLD_DEEP);
  for (let i = 0; i < 3; i += 1) {
    part(batch, base, new THREE.TorusGeometry(0.16 - i * 0.03, 0.04, 6, 12), xform(0, 6.9 + i * 0.26, 0, Math.PI / 2, 0, 0), GOLD);
  }
}

function addStall(batch: EngravingBatch, b: W.BuildingDef): void {
  const base = xform(b.x, 0, b.z);
  const w = b.hw * 2;
  const d = b.hd * 2;
  // poteaux
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      part(batch, base, new THREE.CylinderGeometry(0.08, 0.09, 2.45, 8), xform(sx * (b.hw - 0.15), 1.225, sz * (b.hd - 0.12)), WOOD_DARK);
    }
  }
  // auvent incline
  part(batch, base, new THREE.BoxGeometry(w + 0.5, 0.1, d + 0.7), xform(0, 2.5, 0.05, 0.16, 0, 0), b.roof ?? ROOF_ROSE);
  part(batch, base, new THREE.BoxGeometry(w + 0.55, 0.14, 0.12), xform(0, 2.33, d / 2 + 0.34), WOOD_DARK);
  // comptoir
  part(batch, base, new THREE.BoxGeometry(w - 0.4, 0.85, 0.7), xform(0, 0.425, b.hd - 0.45), WOOD);
  part(batch, base, new THREE.BoxGeometry(w - 0.2, 0.1, 0.85), xform(0, 0.9, b.hd - 0.45), WOOD_DARK);
  // caisses et jarres sur le comptoir
  part(batch, base, new THREE.BoxGeometry(0.5, 0.4, 0.42), xform(-0.85, 1.15, b.hd - 0.45, 0, 0.2, 0), CRATE);
  part(batch, base, new THREE.BoxGeometry(0.45, 0.35, 0.4), xform(-0.3, 1.125, b.hd - 0.5, 0, -0.15, 0), CRATE_LIGHT);
  part(batch, base, new THREE.SphereGeometry(0.24, 12, 10), xform(0.55, 1.12, b.hd - 0.45, 0, 0, 0, 1, 1.05, 1), CLAY);
  part(batch, base, new THREE.CylinderGeometry(0.13, 0.16, 0.08, 10), xform(0.55, 1.36, b.hd - 0.45), CLAY_DARK);
  part(batch, base, new THREE.BoxGeometry(0.5, 0.4, 0.42), xform(1.0, 1.15, b.hd - 0.42, 0, -0.1, 0), CRATE);
}

function addKiosk(batch: EngravingBatch, b: W.BuildingDef): void {
  const base = xform(b.x, 0, b.z);
  const w = b.hw * 2;
  const d = b.hd * 2;
  part(batch, base, new THREE.BoxGeometry(w + 0.2, 0.22, d + 0.2), xform(0, 0.11, 0), STONE);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      part(batch, base, new THREE.CylinderGeometry(0.085, 0.1, 2.3, 8), xform(sx * (b.hw - 0.15), 0.22 + 1.15, sz * (b.hd - 0.12)), WOOD_DARK);
    }
  }
  // toit en croupe (prisme)
  part(batch, base, prismRoofGeometry(w + 0.9, d + 0.9, 1.05), xform(0, 2.5, 0), b.roof ?? ROOF_MINT);
  part(batch, base, new THREE.BoxGeometry(w + 1.0, 0.14, 0.22), xform(0, 3.56, 0), WOOD_DARK);
  // comptoir
  part(batch, base, new THREE.BoxGeometry(w - 0.5, 0.82, 0.62), xform(0, 0.22 + 0.41, b.hd - 0.42), WOOD);
  part(batch, base, new THREE.BoxGeometry(w - 0.3, 0.1, 0.76), xform(0, 1.08, b.hd - 0.42), WOOD_DARK);
  // niches (cages) sur le comptoir
  for (let i = -1; i <= 1; i += 1) {
    part(batch, base, new THREE.BoxGeometry(0.56, 0.05, 0.5), xform(i * 0.75, 1.15, b.hd - 0.42), ROPE);
    part(batch, base, new THREE.BoxGeometry(0.56, 0.05, 0.5), xform(i * 0.75, 1.62, b.hd - 0.42), ROPE);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        part(batch, base, new THREE.BoxGeometry(0.05, 0.47, 0.05), xform(i * 0.75 + sx * 0.26, 1.385, b.hd - 0.42 + sz * 0.23), WOOD_DARK);
      }
    }
  }
  // enseigne
  part(batch, base, new THREE.BoxGeometry(1.3, 0.5, 0.1), xform(0, 2.2, b.hd + 0.02), SIGN);
  part(batch, base, new THREE.ConeGeometry(0.13, 0.24, 8), xform(-0.25, 2.23, b.hd + 0.09, Math.PI / 2, 0, 0), TORII_RED);
  part(batch, base, new THREE.ConeGeometry(0.13, 0.24, 8), xform(0.25, 2.23, b.hd + 0.09, Math.PI / 2, 0, 0), TORII_RED);
}

function addMonument(batch: EngravingBatch, pos: W.Vec2): void {
  const base = xform(pos.x, 0, pos.z);
  part(batch, base, new THREE.BoxGeometry(1.5, 0.3, 1.5), xform(0, 0.15, 0), STONE);
  part(batch, base, new THREE.BoxGeometry(1.1, 0.25, 1.1), xform(0, 0.425, 0), STONE_DARK);
  part(batch, base, new THREE.BoxGeometry(0.85, 0.9, 0.85), xform(0, 0.99, 0), PLATFORM);
  part(batch, base, new THREE.BoxGeometry(0.66, 0.62, 0.62), xform(0, 1.74, 0), GOLD_DEEP);
  part(batch, base, new THREE.BoxGeometry(0.3, 0.42, 0.06), xform(0, 1.7, 0.32), DOOR);
  part(batch, base, prismRoofGeometry(1.3, 1.15, 0.52), xform(0, 2.05, 0), ROOF_CORAL);
  part(batch, base, new THREE.SphereGeometry(0.1, 10, 8), xform(0, 2.62, 0), GOLD);
}

function addTorii(batch: EngravingBatch, t: W.ToriiDef): void {
  const base = xform(t.x, 0, t.z, 0, t.rot ?? 0, 0);
  const half = t.span / 2;
  const tint = t.tint ?? TORII_RED;
  for (const sx of [-1, 1]) {
    part(batch, base, new THREE.CylinderGeometry(0.28, 0.34, 0.22, 10), xform(sx * half, 0.11, 0), STONE_DARK);
    part(batch, base, new THREE.CylinderGeometry(0.15, 0.19, t.height, 10), xform(sx * half, t.height / 2, 0), tint);
  }
  // linteau superieur (kasagi) en deux demi-ailes legerement retroussees
  const topY = t.height + 0.02;
  for (const sx of [-1, 1]) {
    part(batch, base, new THREE.BoxGeometry(t.span / 2 + 0.95, 0.24, 0.46), xform(sx * (t.span / 2 + 0.95) / 2, topY, 0, 0, 0, -sx * 0.05), tint);
  }
  part(batch, base, new THREE.BoxGeometry(1.1, 0.3, 0.5), xform(0, topY + 0.03, 0), TORII_DARK);
  // second linteau (nuki)
  part(batch, base, new THREE.BoxGeometry(t.span + 0.7, 0.2, 0.26), xform(0, t.height - 0.72, 0), tint);
  // strut central
  part(batch, base, new THREE.BoxGeometry(0.26, 0.62, 0.22), xform(0, t.height - 0.38, 0), TORII_DARK);
  // plaquette
  part(batch, base, new THREE.BoxGeometry(0.42, 0.5, 0.1), xform(0, t.height - 0.36, 0.14), SIGN);
}

// --- Vegetation et mineraux ------------------------------------------------------------

function addTree(batch: EngravingBatch, t: W.TreeDef): void {
  const base = xform(t.x, 0, t.z, 0, (t.x * 13.7 + t.z * 7.1) % Math.PI, 0, t.scale, t.scale, t.scale);
  const foliage = t.tint ?? LEAF;
  const blob = new THREE.IcosahedronGeometry(1, 1);
  if (t.kind === "sacred") {
    part(batch, base, new THREE.CylinderGeometry(0.42, 0.72, 3.4, 12), xform(0, 1.7, 0), TRUNK);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      part(batch, base, new THREE.CylinderGeometry(0.12, 0.2, 1.2, 8), xform(Math.cos(a) * 0.55, 0.28, Math.sin(a) * 0.55, Math.PI / 2 - 0.4, a, 0), TRUNK);
    }
    // corde sacree (shimenawa)
    part(batch, base, new THREE.TorusGeometry(0.72, 0.09, 8, 20), xform(0, 1.9, 0, Math.PI / 2, 0, 0), ROPE);
    for (const [dx, dy, dz, r] of [
      [0, 3.9, 0, 1.55],
      [-1.3, 3.3, 0.5, 1.05],
      [1.3, 3.4, -0.3, 1.1],
      [0.3, 3.2, -1.3, 1.0],
      [-0.4, 4.9, 0.2, 1.15],
      [0.7, 4.6, 0.9, 0.95],
    ] as [number, number, number, number][]) {
      part(batch, base, blob, xform(dx, dy, dz, 0, 0, 0, r, r * 0.85, r), foliage);
    }
    return;
  }
  if (t.kind === "pine") {
    part(batch, base, new THREE.CylinderGeometry(0.14, 0.2, 1.5, 9), xform(0, 0.75, 0), TRUNK_DARK);
    for (let i = 0; i < 3; i += 1) {
      part(batch, base, new THREE.ConeGeometry(1.05 - i * 0.24, 0.95, 11), xform(0, 1.65 + i * 0.55, 0), foliage);
    }
    return;
  }
  const blossom = t.kind === "blossom";
  part(batch, base, new THREE.CylinderGeometry(0.13, 0.22, 1.6, 9), xform(0, 0.8, 0), TRUNK_DARK);
  part(batch, base, blob, xform(0, 2.25, 0, 0, 0, 0, 1.05, 0.9, 1.05), foliage);
  part(batch, base, blob, xform(0.62, 1.95, 0.25, 0.4, 0, 0, 0.68, 0.6, 0.68), foliage);
  part(batch, base, blob, xform(-0.55, 2.05, -0.3, 0, 0.6, 0, 0.62, 0.55, 0.62), foliage);
  if (blossom) {
    part(batch, base, blob, xform(0.1, 2.6, -0.35, 0, 0, 0, 0.52, 0.46, 0.52), BLOSSOM);
  } else {
    part(batch, base, blob, xform(-0.1, 2.0, 0.62, 0, 0, 0, 0.6, 0.52, 0.6), foliage);
  }
}

function addBamboo(batch: EngravingBatch, c: W.BambooClusterDef, rand: () => number): void {
  const base = xform(c.x, 0, c.z);
  const leaf = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < c.count; i += 1) {
    const a = i * 2.399 + rand() * 0.5;
    const r = c.radius * Math.sqrt(i / c.count) * (0.55 + rand() * 0.45);
    const h = c.height * (0.78 + rand() * 0.3);
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const tiltX = (rand() - 0.5) * 0.14;
    const tiltZ = (rand() - 0.5) * 0.14;
    const tint = i % 3 === 0 ? BAMBOO_1 : i % 3 === 1 ? BAMBOO_2 : BAMBOO_3;
    part(batch, base, new THREE.CylinderGeometry(0.045, 0.065, h, 6), xform(px, h / 2, pz, tiltX, 0, tiltZ), tint);
    part(batch, base, leaf, xform(px + tiltZ * h * 0.5, h * 0.9, pz - tiltX * h * 0.5, 0, a, 0, 0.42, 0.2, 0.34), LEAF);
    part(batch, base, leaf, xform(px + tiltZ * h * 0.62, h * 1.0, pz - tiltX * h * 0.62, 0, a + 1.2, 0, 0.34, 0.16, 0.28), LEAF_LIGHT);
  }
}

function addRock(batch: EngravingBatch, r: W.RockDef, seed: number): void {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  batch.add(geo, xform(r.x, r.ry * 0.55, r.z, 0, seed, 0, r.rx, r.ry, r.rz), r.tint ?? STONE_DARK);
  batch.add(
    new THREE.IcosahedronGeometry(1, 0),
    xform(r.x + r.rx * 0.75, r.ry * 0.3, r.z + r.rz * 0.35, 0, seed * 2, 0, r.rx * 0.42, r.ry * 0.55, r.rz * 0.4),
    r.tint ?? STONE_DARK,
    { toneShift: -0.05 },
  );
}

function addStatue(batch: EngravingBatch, pos: W.Vec2, ry: number): void {
  const base = xform(pos.x, 0, pos.z, 0, ry, 0);
  part(batch, base, new THREE.BoxGeometry(0.78, 0.5, 0.78), xform(0, 0.25, 0), STONE);
  part(batch, base, new THREE.BoxGeometry(0.66, 0.12, 0.66), xform(0, 0.56, 0), STONE_DARK);
  // renard assis
  part(batch, base, new THREE.SphereGeometry(1, 12, 10), xform(0, 0.88, -0.04, 0, 0, 0, 0.23, 0.34, 0.22), STONE);
  part(batch, base, new THREE.SphereGeometry(1, 12, 10), xform(0, 1.3, 0.03, 0, 0, 0, 0.19, 0.17, 0.18), STONE);
  part(batch, base, new THREE.ConeGeometry(0.07, 0.12, 8), xform(0, 1.28, 0.2, Math.PI / 2, 0, 0), STONE);
  part(batch, base, new THREE.ConeGeometry(0.065, 0.2, 8), xform(-0.09, 1.5, 0.02, 0, 0, 0.2), STONE);
  part(batch, base, new THREE.ConeGeometry(0.065, 0.2, 8), xform(0.09, 1.5, 0.02, 0, 0, -0.2), STONE);
  part(batch, base, new THREE.SphereGeometry(0.03, 8, 6), xform(-0.07, 1.33, 0.17), INK, { toneShift: -3 });
  part(batch, base, new THREE.SphereGeometry(0.03, 8, 6), xform(0.07, 1.33, 0.17), INK, { toneShift: -3 });
  // queue relevee
  part(batch, base, new THREE.SphereGeometry(1, 10, 8), xform(0, 0.82, -0.3, 0.5, 0, 0, 0.12, 0.26, 0.14), STONE);
  part(batch, base, new THREE.SphereGeometry(1, 10, 8), xform(0, 1.12, -0.36, 0.3, 0, 0, 0.1, 0.18, 0.11), STONE);
  // pattes avant
  part(batch, base, new THREE.CylinderGeometry(0.055, 0.06, 0.36, 8), xform(-0.09, 0.74, 0.16), STONE);
  part(batch, base, new THREE.CylinderGeometry(0.055, 0.06, 0.36, 8), xform(0.09, 0.74, 0.16), STONE);
}

export function addLanternToBatch(batch: EngravingBatch, x: number, z: number, lit: boolean, scale = 1): void {
  const base = xform(x, 0, z, 0, 0, 0, scale, scale, scale);
  part(batch, base, new THREE.CylinderGeometry(0.26, 0.36, 0.24, 10), xform(0, 0.12, 0), STONE_DARK);
  part(batch, base, new THREE.CylinderGeometry(0.1, 0.14, 0.85, 9), xform(0, 0.66, 0), STONE);
  part(batch, base, new THREE.CylinderGeometry(0.28, 0.22, 0.1, 8), xform(0, 1.12, 0), STONE_DARK);
  part(batch, base, new THREE.BoxGeometry(0.38, 0.4, 0.38), xform(0, 1.37, 0), lit ? LANTERN_GLOW : STONE, {
    toneShift: lit ? 0.22 : -0.08,
  });
  part(batch, base, new THREE.ConeGeometry(0.52, 0.3, 4), xform(0, 1.72, 0, 0, Math.PI / 4, 0), STONE_DARK);
  part(batch, base, new THREE.SphereGeometry(0.075, 8, 6), xform(0, 1.92, 0), STONE);
}

function addBridge(batch: EngravingBatch): void {
  const bx = W.BRIDGE.x;
  const zc = W.riverZ(bx);
  const arch = W.BRIDGE.archHeight;
  const hl = W.BRIDGE.halfLength + 0.1;
  const deckHalf = 3.4;
  const h = (z: number) => arch * Math.max(0, 1 - ((z - zc) / hl) ** 2);
  const N = 12;
  for (let i = 0; i < N; i += 1) {
    const z0 = zc - deckHalf + (i / N) * deckHalf * 2;
    const z1 = zc - deckHalf + ((i + 1) / N) * deckHalf * 2;
    const zm = (z0 + z1) / 2;
    const slope = Math.atan(slopeAt(h, zm));
    batch.add(new THREE.BoxGeometry(2.5, 0.14, (z1 - z0) * 1.03), xform(bx, h(zm) - 0.05, zm, -slope, 0, 0), i % 2 === 0 ? BRIDGE_DECK : BRIDGE_DECK_ALT);
  }
  // poutres laterales
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const z0 = zc - deckHalf + (i / 6) * deckHalf * 2;
      const z1 = zc - deckHalf + ((i + 1) / 6) * deckHalf * 2;
      const zm = (z0 + z1) / 2;
      const ym = (h(z0) + h(z1)) / 2 - 0.16;
      const slope = Math.atan(slopeAt(h, zm));
      batch.add(new THREE.BoxGeometry(0.16, 0.24, (z1 - z0) * 1.04), xform(bx + sx * 1.08, ym, zm, -slope, 0, 0), BRIDGE_BEAM);
    }
  }
  // garde-corps vermillon
  for (const sx of [-1, 1]) {
    const px = bx + sx * 1.14;
    let prev: { z: number; y: number } | null = null;
    const posts = 5;
    for (let i = 0; i < posts; i += 1) {
      const t = i / (posts - 1);
      const z = zc - deckHalf + 0.2 + t * (deckHalf * 2 - 0.4);
      const y = h(z);
      batch.add(new THREE.BoxGeometry(0.13, 0.86, 0.13), xform(px, y + 0.42, z), ROOF_CORAL);
      batch.add(new THREE.SphereGeometry(0.1, 8, 6), xform(px, y + 0.9, z), GOLD);
      if (prev) {
        const zm = (prev.z + z) / 2;
        const ym = (prev.y + y) / 2 + 0.78;
        const len = Math.hypot(z - prev.z, y - prev.y);
        const slope = Math.atan2(y - prev.y, z - prev.z);
        batch.add(new THREE.BoxGeometry(0.1, 0.11, len + 0.04), xform(px, ym, zm, -slope, 0, 0), ROOF_CORAL);
      }
      prev = { z, y };
    }
  }
}

function slopeAt(h: (z: number) => number, z: number): number {
  const e = 0.05;
  return (h(z + e) - h(z - e)) / (2 * e);
}

function distToPaths(x: number, z: number): number {
  let best = Infinity;
  for (const path of W.PATHS) {
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = path[i];
      const b = path[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      best = Math.min(best, Math.hypot(x - px, z - pz));
    }
  }
  return best;
}

// --- Construction complete ------------------------------------------------------------

export interface WorldRender {
  group: THREE.Group;
  water: THREE.Mesh;
}

export function buildStaticWorld(): WorldRender {
  const group = new THREE.Group();
  group.name = "world-static";
  const rand = seededRandom(20261223);

  // ---------- Sol ----------
  const ground = new EngravingBatch();
  // Sol agrandi pour couvrir Yukimura (nord) et Akatsuki (est) jusqu'aux montagnes.
  ground.add(new THREE.PlaneGeometry(300, 300), xform(16, 0, -38, -Math.PI / 2, 0, 0), GROUND, { toneShift: -0.04, outline: false });

  // Place du village
  ground.add(new THREE.CircleGeometry(4.6, 40), xform(0, 0.018, 1.5, -Math.PI / 2, 0, 0), GROUND_PLAZA, { toneShift: -0.1, outline: false });
  // Anneau de la place
  ground.add(new THREE.RingGeometry(3.7, 4.55, 40), xform(0, 0.02, 1.5, -Math.PI / 2, 0, 0), GROUND_RING, { toneShift: -0.2, outline: false });
  // Parvis du sanctuaire
  ground.add(new THREE.CircleGeometry(4.4, 32), xform(6, 0.018, -27.4, -Math.PI / 2, 0, 0), GROUND_SAFE, { toneShift: -0.14, outline: false });
  // Clairiere du renardeau
  ground.add(new THREE.CircleGeometry(4.2, 28), xform(-12.4, 0.018, -26.6, -Math.PI / 2, 0, 0), GROUND_CLEARING, { toneShift: -0.13, outline: false });
  // Clairiere des sources : etang, bergeloue et eau
  ground.add(new THREE.CircleGeometry(4.0, 32), xform(W.SOURCE_POND.x, 0.018, W.SOURCE_POND.z, -Math.PI / 2, 0, 0), GROUND_SAFE, { toneShift: -0.12, outline: false });
  ground.add(new THREE.CircleGeometry(W.SOURCE_POND.r + 0.1, 32), xform(W.SOURCE_POND.x, 0.03, W.SOURCE_POND.z, -Math.PI / 2, 0, 0), WATER, { toneShift: -0.02, outline: false });
  ground.add(new THREE.RingGeometry(W.SOURCE_POND.r + 0.1, W.SOURCE_POND.r + 0.32, 32), xform(W.SOURCE_POND.x, 0.035, W.SOURCE_POND.z, -Math.PI / 2, 0, 0), POND_RIM, { toneShift: -0.2, outline: false });

  // Sentiers
  for (const path of W.PATHS) {
    const geo = ribbonGeometry(path, 0.95, 0.028);
    ground.add(geo, new THREE.Matrix4(), GROUND_PATH, { toneShift: -0.19, outline: false });
    // bordure plus sombre
    const edge = ribbonGeometry(path, 1.12, 0.024);
    ground.add(edge, new THREE.Matrix4(), GROUND_PATH_EDGE, { toneShift: -0.26, outline: false });
  }

  // Berges de la riviere (le ruban couvre tout le sol, de -134 a 166 en x)
  ground.add(riverRibbonGeometry(W.riverZ, -134, 166, W.RIVER_HALF_WIDTH + 0.55, 0.014, 2), new THREE.Matrix4(), GROUND_BANK, {
    toneShift: -0.13,
    outline: false,
  });

  const groundMesh = ground.build({
    paperAmount: 0.5,
    groundNoise: 0.17,
    lineStrength: 0.9,
    rim: 0.15,
    seed: 4.2,
    groundHatch: 0.55,
    outlineThickness: 0.02,
  });
  group.add(groundMesh);

  // ---------- Eau ----------
  const waterMat = createEngravingMaterial({
    tint: WATER,
    pattern: "water",
    paperAmount: 0.62,
    rim: 0,
    toneShift: -0.02,
    seed: 2.1,
  });
  const water = new THREE.Mesh(riverRibbonGeometry(W.riverZ, -134, 166, W.RIVER_HALF_WIDTH + 0.05, 0.045, 1.5), waterMat);
  water.name = "water";
  water.frustumCulled = false;
  group.add(water);

  // ---------- Objets ----------
  const props = new EngravingBatch();

  // Batiments
  for (const b of W.BUILDINGS) {
    if (b.kind === "pagoda") addPagoda(props, b);
    else if (b.kind === "house") addHouse(props, b);
    else if (b.kind === "stall") addStall(props, b);
    else if (b.kind === "kiosk") addKiosk(props, b);
    else addMonument(props, { x: b.x, z: b.z });
    // Cheminee de la forge et enseigne de l'auberge (bocage de l'est)
    if (b.id === "forge") {
      const base = xform(b.x, 0, b.z);
      part(props, base, new THREE.BoxGeometry(0.56, 1.5, 0.56), xform(b.hw - 0.75, 2.95, -0.45), STONE_DARK);
      part(props, base, new THREE.BoxGeometry(0.7, 0.14, 0.7), xform(b.hw - 0.75, 3.76, -0.45), STONE);
      part(props, base, new THREE.BoxGeometry(0.34, 0.3, 0.34), xform(b.hw - 0.75, 3.98, -0.45), CLAY);
    }
    if (b.id === "auberge") {
      const base = xform(b.x, 0, b.z);
      part(props, base, new THREE.BoxGeometry(1.72, 0.5, 0.09), xform(0, 1.62, b.hd - 0.08), SIGN);
      part(props, base, new THREE.BoxGeometry(1.9, 0.12, 0.13), xform(0, 1.92, b.hd - 0.08), WOOD_DARK);
      part(props, base, new THREE.BoxGeometry(0.16, 0.3, 0.07), xform(0, 1.62, b.hd - 0.02), TORII_RED);
      for (const sx of [-1, 1]) {
        part(props, base, new THREE.BoxGeometry(0.16, 0.22, 0.12), xform(sx * 1.22, 1.16, b.hd - 0.08), LANTERN_GLOW, { toneShift: 0.2 });
      }
    }
  }
  addMonument(props, W.MONUMENT);

  // Torii
  for (const t of W.TORII) addTorii(props, t);

  // Statues
  for (const s of W.STATUES) addStatue(props, s, 0);

  // Arbres, bambous, rochers
  for (const t of W.TREES) addTree(props, t);
  for (const b of W.BAMBOO) addBamboo(props, b, rand);
  for (let i = 0; i < W.ROCKS.length; i += 1) addRock(props, W.ROCKS[i], i * 1.7 + 0.3);

  // Pont
  addBridge(props);

  // Lanternes decoratives
  for (const l of W.DECOR_LANTERNS) addLanternToBatch(props, l.x, l.z, l.lit, l.scale ?? 1);

  // Plateau du sanctuaire (dalle de pierre)
  const sp = W.SANCTUARY_PLATFORM;
  props.add(new THREE.BoxGeometry(sp.hw * 2, sp.height, sp.hd * 2), xform(sp.x, sp.height / 2, sp.z), PLATFORM);
  props.add(new THREE.BoxGeometry(sp.hw * 2 + 0.5, 0.1, sp.hd * 2 + 0.5), xform(sp.x, 0.05, sp.z), STONE_DARK);
  // petite margelle devant le plateau
  props.add(new THREE.BoxGeometry(2.0, 0.12, 0.7), xform(sp.x, 0.06, sp.z + sp.hd + 0.3), STONE_DARK);

  // Terrier du renardeau (butte + entree sombre)
  props.add(new THREE.SphereGeometry(1.5, 16, 12), xform(W.DEN.x, 0.25, W.DEN.z, 0, 0, 0, 1.15, 0.75, 1.0), DEN_MOUND);
  props.add(new THREE.SphereGeometry(0.55, 12, 10), xform(W.DEN.x + 0.9, 0.5, W.DEN.z + 0.72, 0, 0, 0, 1, 1.05, 0.45), INK, { toneShift: -3 });
  props.add(new THREE.IcosahedronGeometry(0.55, 0), xform(W.DEN.x - 1.0, 0.25, W.DEN.z + 0.5, 0, 0.6, 0, 1, 0.7, 0.8), STONE_DARK);

  // Souche-portoir du hibou-lanterne
  props.add(new THREE.CylinderGeometry(0.24, 0.3, 1.55, 9), xform(W.HIBOU_SPOT.x, 0.775, W.HIBOU_SPOT.z), TRUNK_DARK);
  props.add(new THREE.CylinderGeometry(0.36, 0.3, 0.14, 9), xform(W.HIBOU_SPOT.x, 1.58, W.HIBOU_SPOT.z), WOOD);

  // Montagnes (decor lointain)
  for (let i = 0; i < W.MOUNTAINS.length; i += 1) {
    const m = W.MOUNTAINS[i];
    const geo = new THREE.ConeGeometry(m.radius, m.height, 6, 1);
    props.add(geo, xform(m.x, m.height / 2, m.z, 0, i * 0.9, 0, 1, 1, 0.85), m.tint ?? MOUNTAIN_1, { toneShift: -0.03 });
    props.add(new THREE.ConeGeometry(m.radius * 0.4, m.height * 0.32, 6, 1), xform(m.x, m.height * 0.86, m.z, 0, i * 0.9, 0, 1, 1, 0.85), SNOW);
  }

  // Touffes d'herbe et fleurs eparpillees (hors sentiers et hors eau)
  const tuft = new THREE.ConeGeometry(0.035, 0.26, 5);
  let placed = 0;
  let attempts = 0;
  while (placed < 760 && attempts < 13000) {
    attempts += 1;
    const x = -47 + rand() * 125;
    const z = -93 + rand() * 110;
    if (!W.canStand(x, z, 0.05)) continue;
    if (distToPaths(x, z) < 1.25) continue;
    if (Math.hypot(x - 0, z - 1.5) < 4.9) continue;
    if (W.inSanctuaryPlatform(x, z) || Math.hypot(x - 6, z + 27.4) < 4.6 || Math.hypot(x + 12.4, z + 26.6) < 4.4) continue;
    if (Math.hypot(x - W.SOURCE_POND.x, z - W.SOURCE_POND.z) < W.SOURCE_POND.r + 1.3) continue;
    if (Math.abs(z - W.riverZ(x)) < 2.9) continue;
    const g = 0.8 + rand() * 0.5;
    const tint = rand() > 0.5 ? GRASS_1 : GRASS_2;
    for (let k = 0; k < 3; k += 1) {
      props.add(tuft, xform(x + (k - 1) * 0.08, 0.13 * g, z + (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.5, 0, (k - 1) * 0.35), tint, {
        outline: false,
        toneShift: -0.12,
      });
    }
    placed += 1;
  }
  // Fleurs (points d'encre colores)
  const flower = new THREE.SphereGeometry(0.055, 6, 5);
  let flowers = 0;
  attempts = 0;
  while (flowers < 280 && attempts < 9000) {
    attempts += 1;
    const x = -47 + rand() * 125;
    const z = -93 + rand() * 110;
    if (!W.canStand(x, z, 0.05)) continue;
    if (distToPaths(x, z) < 1.15) continue;
    if (Math.hypot(x - 0, z - 1.5) < 4.9) continue;
    if (Math.hypot(x - W.SOURCE_POND.x, z - W.SOURCE_POND.z) < W.SOURCE_POND.r + 1.1) continue;
    if (Math.abs(z - W.riverZ(x)) < 2.8) continue;
    const tint = rand() > 0.55 ? FLOWER_ROSE : rand() > 0.4 ? FLOWER_GOLD : FLOWER_PINK;
    props.add(flower, xform(x, 0.2, z), tint, { outline: false });
    props.add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4), xform(x, 0.1, z), STEM, { outline: false });
    flowers += 1;
  }

  const propsMesh = props.build({
    paperAmount: 0.68,
    groundNoise: 0.05,
    lineStrength: 1,
    rim: 1,
    seed: 1.3,
    outlineThickness: 0.032,
  });
  group.add(propsMesh);

  return { group, water };
}
