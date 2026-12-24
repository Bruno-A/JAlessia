import * as THREE from "three";
import { EngravingBatch, xform } from "../engraving/batch";
import { createBlobShadow, type CharacterRig } from "./kitsune";
import { INK, PALE, BELL, OWL_PLUMAGE, OWL_BELLY, OWL_DISC, OWL_BEAK } from "../../palette";

/** Familiers du MVP : Renardeau (renard a 4 pattes) et Hibou-lanterne (chouette ronde). */

const FAMILIAR_MATERIAL = {
  paperAmount: 0.68,
  lineStrength: 1,
  rim: 1,
  groundNoise: 0,
  outlineThickness: 0.03,
} as const;

function buildFoxBody(fur: string): EngravingBatch {
  const b = new EngravingBatch();
  const s = new THREE.SphereGeometry(1, 14, 10);
  const put = (tint: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, toneShift = 0) => {
    b.add(s, xform(x, y, z, rx, ry, rz, sx, sy, sz), tint, { toneShift });
  };
  // Corps
  put(fur, 0, 0.34, -0.02, 0.22, 0.2, 0.31);
  put(PALE, 0, 0.3, 0.14, 0.14, 0.14, 0.12);
  // Tete
  put(fur, 0, 0.56, 0.26, 0.21, 0.19, 0.2);
  put(PALE, 0, 0.51, 0.42, 0.1, 0.075, 0.1);
  put(INK, 0, 0.525, 0.51, 0.028, 0.028, 0.028, 0, 0, 0, -3);
  put(INK, -0.085, 0.61, 0.42, 0.03, 0.036, 0.025, 0, 0, 0, -3);
  put(INK, 0.085, 0.61, 0.42, 0.03, 0.036, 0.025, 0, 0, 0, -3);
  // Oreilles
  b.add(new THREE.ConeGeometry(0.085, 0.25, 10), xform(-0.11, 0.78, 0.24, 0, 0, 0.22), fur);
  b.add(new THREE.ConeGeometry(0.085, 0.25, 10), xform(0.11, 0.78, 0.24, 0, 0, -0.22), fur);
  b.add(new THREE.ConeGeometry(0.045, 0.14, 8), xform(-0.115, 0.77, 0.285, 0, 0, 0.22), PALE);
  b.add(new THREE.ConeGeometry(0.045, 0.14, 8), xform(0.115, 0.77, 0.285, 0, 0, -0.22), PALE);
  // Pattes
  const leg = new THREE.CylinderGeometry(0.045, 0.05, 0.22, 8);
  b.add(leg, xform(-0.12, 0.11, 0.14), fur);
  b.add(leg, xform(0.12, 0.11, 0.14), fur);
  b.add(leg, xform(-0.12, 0.11, -0.18), fur);
  b.add(leg, xform(0.12, 0.11, -0.18), fur);
  put(fur, -0.12, 0.03, 0.18, 0.055, 0.04, 0.075);
  put(fur, 0.12, 0.03, 0.18, 0.055, 0.04, 0.075);
  put(fur, -0.12, 0.03, -0.14, 0.055, 0.04, 0.075);
  put(fur, 0.12, 0.03, -0.14, 0.055, 0.04, 0.075);
  return b;
}

function buildFoxTail(fur: string, bell: boolean): EngravingBatch {
  const b = new EngravingBatch();
  const s = new THREE.SphereGeometry(1, 12, 9);
  b.add(s, xform(0, 0.02, -0.08, 0, 0, 0, 0.09, 0.09, 0.12), fur);
  b.add(s, xform(0, 0.16, -0.24, 0, 0, 0, 0.135, 0.135, 0.16), fur);
  b.add(s, xform(0, 0.36, -0.32, 0, 0, 0, 0.15, 0.15, 0.14), fur);
  b.add(s, xform(0, 0.54, -0.32, 0, 0, 0, 0.11, 0.11, 0.1), PALE);
  if (bell) {
    b.add(new THREE.SphereGeometry(0.06, 10, 8), xform(0, 0.48, 0.24), BELL);
  }
  return b;
}

export interface FoxCubRig extends CharacterRig {
  setFur(fur: string): void;
  setBell(bell: boolean): void;
}

export function buildFoxCubRig(options: { fur: string; bell?: boolean; scale?: number; shadow?: boolean }): FoxCubRig {
  const group = new THREE.Group();
  group.name = "renardeau";
  group.scale.setScalar(options.scale ?? 0.66);
  if (options.shadow !== false) group.add(createBlobShadow(0.42));

  const holder = new THREE.Group();
  group.add(holder);

  let fur = options.fur;
  let bell = options.bell ?? false;
  let bodyGroup = new THREE.Group();
  let tailsGroup = new THREE.Group();

  const rebuild = () => {
    holder.remove(bodyGroup, tailsGroup);
    bodyGroup = buildFoxBody(fur).build(FAMILIAR_MATERIAL);
    tailsGroup = buildFoxTail(fur, bell).build(FAMILIAR_MATERIAL);
    tailsGroup.position.set(0, 0.38, -0.24);
    bodyGroup.add(tailsGroup);
    holder.add(bodyGroup);
  };
  rebuild();

  let phase = Math.random() * 6;
  return {
    group,
    update(dt: number, moving: boolean, speedFactor = 1) {
      phase += dt * (moving ? 11 * speedFactor : 2.8);
      if (moving) {
        holder.position.y = Math.abs(Math.sin(phase)) * 0.1;
        holder.rotation.x = Math.sin(phase * 2) * 0.04;
      } else {
        holder.position.y = Math.abs(Math.sin(phase * 0.8)) * 0.02;
        holder.rotation.x = 0;
      }
      tailsGroup.rotation.y = Math.sin(phase * 0.9) * (moving ? 0.4 : 0.28);
      tailsGroup.rotation.x = Math.sin(phase * 1.8) * 0.1;
    },
    setFur(next: string) {
      fur = next;
      rebuild();
    },
    setBell(next: boolean) {
      if (bell === next) return;
      bell = next;
      rebuild();
    },
  };
}

export interface OwlRig extends CharacterRig {}

/** Hauteur de vol du hibou-lanterne suiveur au-dessus du sol (unites monde). */
export const OWL_CRUISE_ALTITUDE = 1.15;

/** Corps, tete, yeux, bec, aigrettes et pattes du hibou (commun au hibou perche et au hibou volant). */
function addOwlBody(b: EngravingBatch): void {
  const s = new THREE.SphereGeometry(1, 16, 12);
  const put = (tint: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, toneShift = 0) => {
    b.add(s, xform(x, y, z, 0, 0, 0, sx, sy, sz), tint, { toneShift });
  };
  const plumage = OWL_PLUMAGE;
  // Corps + tete
  put(plumage, 0, 0.34, 0, 0.26, 0.3, 0.24);
  put(OWL_BELLY, 0, 0.3, 0.13, 0.19, 0.22, 0.14);
  put(plumage, 0, 0.62, 0.02, 0.21, 0.19, 0.19);
  // Disques faciaux + yeux
  put(OWL_DISC, -0.09, 0.64, 0.17, 0.085, 0.085, 0.04);
  put(OWL_DISC, 0.09, 0.64, 0.17, 0.085, 0.085, 0.04);
  put(INK, -0.09, 0.64, 0.205, 0.04, 0.04, 0.03, -3);
  put(INK, 0.09, 0.64, 0.205, 0.04, 0.04, 0.03, -3);
  // Bec
  b.add(new THREE.ConeGeometry(0.045, 0.13, 8), xform(0, 0.58, 0.24, Math.PI / 2, 0, 0), OWL_BEAK);
  // Aigrettes
  b.add(new THREE.ConeGeometry(0.05, 0.16, 8), xform(-0.14, 0.83, 0.02, 0, 0, 0.3), plumage);
  b.add(new THREE.ConeGeometry(0.05, 0.16, 8), xform(0.14, 0.83, 0.02, 0, 0, -0.3), plumage);
  // Pattes
  put(OWL_BEAK, -0.08, 0.03, 0.08, 0.05, 0.04, 0.07);
  put(OWL_BEAK, 0.08, 0.03, 0.08, 0.05, 0.04, 0.07);
}

/** Ailes repliees du hibou perche (modele d'origine, inchange). */
function addOwlWingsFolded(b: EngravingBatch): void {
  const s = new THREE.SphereGeometry(1, 16, 12);
  b.add(s, xform(-0.25, 0.35, -0.02, 0, 0, 0, 0.09, 0.24, 0.17), OWL_PLUMAGE);
  b.add(s, xform(0.25, 0.35, -0.02, 0, 0, 0, 0.09, 0.24, 0.17), OWL_PLUMAGE);
}

/** Hibou perche (sauvage du sanctuaire) : modele d'origine, ailes fixes. */
export function buildOwlRig(options: { scale?: number; shadow?: boolean } = {}): OwlRig {
  const group = new THREE.Group();
  group.name = "hibou-lanterne";
  group.scale.setScalar(options.scale ?? 0.86);
  if (options.shadow !== false) group.add(createBlobShadow(0.38));

  const b = new EngravingBatch();
  addOwlBody(b);
  addOwlWingsFolded(b);

  const bodyGroup = b.build(FAMILIAR_MATERIAL);
  group.add(bodyGroup);

  let phase = Math.random() * 6;
  return {
    group,
    update(dt: number, moving: boolean, speedFactor = 1) {
      phase += dt * (moving ? 12 * speedFactor : 2.2);
      if (moving) {
        bodyGroup.position.y = Math.abs(Math.sin(phase)) * 0.16;
        bodyGroup.rotation.z = Math.sin(phase) * 0.09;
      } else {
        bodyGroup.position.y = Math.sin(phase * 0.7) * 0.015;
        bodyGroup.rotation.z = Math.sin(phase * 0.5) * 0.03;
      }
      bodyGroup.rotation.x = Math.sin(phase * 0.9) * 0.03;
    },
  };
}

/**
 * Aile du hibou volant, dans le repere de l'epaule (pivot a l'origine) : elle pend le long
 * du corps au repos et se deploie par rotation autour de l'axe avant-arriere (z).
 */
function buildOwlWing(side: -1 | 1): EngravingBatch {
  const b = new EngravingBatch();
  const s = new THREE.SphereGeometry(1, 14, 10);
  b.add(s, xform(0, -0.19, -0.02, 0, 0, 0, 0.075, 0.235, 0.165), OWL_PLUMAGE);
  // Pointe de l'aile, plus claire.
  b.add(s, xform(side * 0.012, -0.375, -0.03, 0, 0, 0, 0.052, 0.085, 0.11), OWL_BELLY, { toneShift: -1 });
  return b;
}

export interface OwlFlightRig extends CharacterRig {
  /** Altitude courante au-dessus du sol (0 = pose) : l'ombre portee reste au sol et s'estompe. */
  setAltitude(altitude: number): void;
  /** Niveau de vol lisse : 0 = pose (ailes repliees, immobile), 1 = en vol (ailes deployees). */
  flightLevel(): number;
  /** Etat des ailes et du corps (verification : battement en vol, repos a l'arret). */
  wingPose(): { left: number; right: number; bodyY: number; bodyTilt: number };
}

/**
 * Variante volante du hibou-lanterne (familier suiveur) : les ailes sont des sous-groupes
 * animes autour de l'epaule, le corps et l'ombre portee restent au sol sous l'oiseau.
 * En vol, les ailes battent ; a l'arret, elles se replient et le hibou ne bouge plus.
 */
export function buildOwlFlightRig(options: { scale?: number } = {}): OwlFlightRig {
  const scale = options.scale ?? 0.86;
  const group = new THREE.Group();
  group.name = "hibou-lanterne-vol";
  group.scale.setScalar(scale);

  const shadow = createBlobShadow(0.38);
  const shadowMat = shadow.material as THREE.MeshBasicMaterial;
  const shadowY = shadow.position.y;
  const shadowOpacity = shadowMat.opacity;
  group.add(shadow);

  const bodyGroup = new THREE.Group();
  const bodyBatch = new EngravingBatch();
  addOwlBody(bodyBatch);
  bodyGroup.add(bodyBatch.build(FAMILIAR_MATERIAL));
  group.add(bodyGroup);

  // Ailes : pivot a l'epaule (haut du flanc, a la jonction du cou et du corps).
  const shoulderX = 0.225;
  const shoulderY = 0.54;
  const shoulderZ = -0.02;
  const wingLeft = buildOwlWing(-1).build(FAMILIAR_MATERIAL);
  wingLeft.position.set(-shoulderX, shoulderY, shoulderZ);
  const wingRight = buildOwlWing(1).build(FAMILIAR_MATERIAL);
  wingRight.position.set(shoulderX, shoulderY, shoulderZ);
  bodyGroup.add(wingLeft, wingRight);

  let phase = 0;
  let flight = 0; // 0 = pose, 1 = en vol (lisse)
  const restPose = () => {
    wingLeft.rotation.z = 0;
    wingRight.rotation.z = 0;
    bodyGroup.rotation.x = 0;
    bodyGroup.rotation.z = 0;
    bodyGroup.position.y = 0;
  };
  restPose();
  return {
    group,
    update(dt: number, moving: boolean) {
      flight += ((moving ? 1 : 0) - flight) * (1 - Math.exp(-8.5 * dt));
      if (flight < 0.001) flight = 0;
      else if (flight > 0.999) flight = 1;
      if (flight > 0) {
        // Battement ample : les ailes montent au-dessus de l'horizontale et redescendent.
        phase += dt * 17;
        const beat = (1.7 + Math.sin(phase) * 0.55) * flight;
        wingLeft.rotation.z = -beat;
        wingRight.rotation.z = beat;
        bodyGroup.rotation.x = 0.14 * flight;
        bodyGroup.rotation.z = 0;
        bodyGroup.position.y = 0.03 * flight * Math.sin(phase + Math.PI / 2);
      } else {
        restPose();
      }
    },
    setAltitude(altitude: number) {
      const a = Math.max(0, altitude);
      const t = Math.min(1, a / OWL_CRUISE_ALTITUDE);
      // L'ombre reste plaquee au sol : le groupe monte de `a`, l'ombre redescend d'autant.
      shadow.position.y = shadowY - a / scale;
      const s = 1 - 0.34 * t;
      shadow.scale.set(s, s, 1);
      shadowMat.opacity = shadowOpacity * (1 - 0.5 * t);
    },
    flightLevel: () => flight,
    wingPose: () => ({
      left: wingLeft.rotation.z,
      right: wingRight.rotation.z,
      bodyY: bodyGroup.position.y,
      bodyTilt: bodyGroup.rotation.x,
    }),
  };
}
