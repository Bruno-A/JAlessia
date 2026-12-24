import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Rendu « encre et pastel » :
 *  - surfaces : teintes pastel en deux tons doux, éclairées par la lumière directionnelle ;
 *    hachures fines et espacées, présentes uniquement dans les ombres des volumes (et sur le
 *    sol en lignes espacées) pour retrouver la lecture du relief et de la profondeur ;
 *  - contours : enveloppe inversée (back faces gonflées le long des normales) à l'encre ;
 *  - eau : dégradé pastel animé de reflets doux, sans traits.
 *
 * Les uniformes partagés (encre, papier, lumière, temps) sont communs à tous les matériaux.
 */

export const INK_HEX = "#241a12";
export const PAPER_HEX = "#efe5cf";

export interface EngravingShared {
  uInk: { value: THREE.Color };
  uPaper: { value: THREE.Color };
  uLightDir: { value: THREE.Vector3 };
  uTime: { value: number };
  uPixelRatio: { value: number };
  uOutline: { value: number };
}

export const engravingShared: EngravingShared = {
  uInk: { value: new THREE.Color(INK_HEX) },
  uPaper: { value: new THREE.Color(PAPER_HEX) },
  // Lumière directionnelle cohérente avec la caméra isométrique (vient de la gauche/haut).
  uLightDir: { value: new THREE.Vector3(-0.35, 0.82, 0.45).normalize() },
  uTime: { value: 0 },
  uPixelRatio: { value: 1 },
  uOutline: { value: 1 },
};

const SURFACE_VERTEX = /* glsl */ `
attribute vec3 aTint;
attribute float aTone;
attribute float aSeed;

uniform vec3 uTint;
uniform float uTone;
uniform float uSeed;

varying vec3 vNormalW;
varying vec3 vViewNormal;
varying vec3 vWorldPos;
varying vec3 vTint;
varying float vTone;
varying float vSeed;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewNormal = normalize(normalMatrix * normal);
  vTint = length(aTint) > 0.001 ? aTint : uTint;
  // Un attribut absent vaut (0,0,0,1) : on distingue le cas « lots » du cas « objet » via uBatched.
  vTone = aTone + uTone;
  vSeed = aSeed + uSeed;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const SURFACE_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uPaper;
uniform vec3 uLightDir;
uniform float uTime;
uniform float uShade;
uniform float uPaperAmount;
uniform float uRim;
uniform float uGroundNoise;
uniform float uPattern;
uniform float uEmissive;
uniform float uSeed;
uniform float uHatch;
uniform float uGroundHatch;
uniform float uPixelRatio;

// Hachures pastel : ecart entre traits en px CSS, largeur relative du trait.
const float HATCH_SPACING = 10.0;
const float HATCH_CROSS_SPACING = 15.0;
const float HATCH_WIDTH = 0.065;

varying vec3 vNormalW;
varying vec3 vViewNormal;
varying vec3 vWorldPos;
varying vec3 vTint;
varying float vTone;
varying float vSeed;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Trait fin antialiase : 1 au centre du trait, 0 entre deux traits.
float hatchStroke(float coord, float halfWidth, float aa) {
  float d = abs(fract(coord + 0.5) - 0.5);
  return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, d);
}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 L = normalize(uLightDir);
  float ndl = dot(n, L);

  // Lumiere douce : 1 = surface eclairee, 0 = cote ombre.
  float light = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);

  // Leger renfort d'ombre sur les silhouettes vues de biais (volume, sans trait).
  vec3 nv = normalize(vViewNormal);
  float rim = 1.0 - clamp(abs(nv.z), 0.0, 1.0);
  light -= smoothstep(0.62, 0.98, rim) * 0.35 * uRim;

  // Variation douce au sol (taches d'herbe / terre), sans motif.
  light += (noise2(vWorldPos.xz * 0.42 + vSeed) - 0.5) * uGroundNoise * 0.35;

  light = clamp(light + vTone, 0.0, 1.0);

  // Melange papier + teinte : la teinte domine pour rester coloree et lumineuse.
  float colorMix = clamp(uPaperAmount * 0.35 + 0.82, 0.0, 1.0);
  vec3 base = mix(uPaper, vTint, colorMix);

  // Deux tons doux : ombre pastel froide (vers le lilas) et lumiere chaude.
  float contrast = clamp(uShade, 0.0, 1.0);
  vec3 shadeCol = mix(base, base * vec3(0.68, 0.66, 0.88), 0.9 * contrast);
  shadeCol = mix(shadeCol, uPaper * vec3(0.86, 0.83, 0.96), 0.10 * contrast);
  vec3 litCol = mix(base, vec3(1.0, 0.99, 0.95), 0.18 * contrast);
  float cel = smoothstep(0.18, 0.82, light);
  vec3 col = mix(shadeCol, litCol, cel);

  // Grain de papier tres leger.
  col *= 0.99 + 0.02 * noise2(gl_FragCoord.xy * 0.6);

  // Hachures discretes : traits fins et espaces, uniquement dans les ombres des volumes.
  if (uPattern < 0.5) {
    float emitFade = 1.0 - clamp(uEmissive * 1.25, 0.0, 1.0);

    if (uHatch > 0.001 && emitFade > 0.001) {
      float dpr = max(uPixelRatio, 0.5);
      float spMain = HATCH_SPACING * dpr;
      float spCross = HATCH_CROSS_SPACING * dpr;
      float cMain = (gl_FragCoord.x + gl_FragCoord.y) * 0.7071 / spMain;
      float cCross = (gl_FragCoord.x - gl_FragCoord.y) * 0.7071 / spCross;
      // Traits sur les faces ombrees, croises seulement dans les ombres les plus profondes.
      float hMain = hatchStroke(cMain, HATCH_WIDTH, 0.5 / spMain) * smoothstep(0.60, 0.34, light);
      float hCross = hatchStroke(cCross, HATCH_WIDTH * 0.9, 0.5 / spCross) * smoothstep(0.40, 0.22, light);
      float hatch = clamp(hMain + hCross * 0.6, 0.0, 1.0) * uHatch * emitFade;
      // Encre adoucie par la teinte pastel : le trait reste colore, jamais noir.
      vec3 strokeCol = mix(col, uInk, 0.55);
      col = mix(col, strokeCol, hatch * 0.42);
    }

    // Sol : lignes paralleles espacees, qui donnent a lire le plan et la profondeur.
    if (uGroundHatch > 0.001 && emitFade > 0.001) {
      float g = vWorldPos.x / 0.95;
      float fwG = max(fwidth(g), 0.0001);
      float dG = abs(fract(g + 0.5) - 0.5);
      float gLine = 1.0 - smoothstep(fwG * 0.35, fwG * 0.7, dG);
      float gAmt = uGroundHatch * (0.45 + 0.55 * smoothstep(0.86, 0.52, light));
      float breakup = 0.78 + 0.22 * noise2(vWorldPos.xz * 0.35 + 2.7);
      col = mix(col, mix(col, uInk, 0.5), gLine * gAmt * breakup * 0.45 * emitFade);
    }
  }

  // Eau : teinte pastel et reflets doux animes (aucun trait).
  if (uPattern > 0.5 && uPattern < 1.5) {
    float w1 = 0.5 + 0.5 * sin(vWorldPos.x * 0.35 + vWorldPos.z * 0.9 + uTime * 0.9);
    float w2 = 0.5 + 0.5 * sin(vWorldPos.z * 1.6 - uTime * 0.55 + sin(vWorldPos.x * 0.28) * 1.3);
    float wave = smoothstep(0.42, 0.88, w1 * 0.62 + w2 * 0.38);
    vec3 deep = mix(vTint, vTint * vec3(0.82, 0.88, 0.98), 0.6);
    vec3 crest = mix(vTint, vec3(0.92, 0.98, 1.0), 0.62);
    col = mix(deep, crest, wave * 0.85);
  }

  // Mode « lumiere » : lanterne / flamme, lueur chaude pastel.
  col = mix(col, vec3(1.0, 0.92, 0.66), clamp(uEmissive, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const OUTLINE_VERTEX = /* glsl */ `
uniform float uThickness;
void main() {
  vec3 p = position + normalize(normal) * uThickness;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const OUTLINE_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
void main() {
  gl_FragColor = vec4(uInk * 0.35, 1.0);
  #include <colorspace_fragment>
}
`;

export interface EngravingMaterialOptions {
  tint?: THREE.ColorRepresentation;
  toneShift?: number;
  /** Profondeur de l'ombre douce (0 = aplat, 1 = contraste normal). */
  lineStrength?: number;
  paperAmount?: number;
  rim?: number;
  groundNoise?: number;
  pattern?: "surface" | "water";
  emissive?: number;
  seed?: number;
  /** Densité/force des hachures d'ombre sur les volumes (0 = aucune, 1 = réglage par défaut). */
  hatch?: number;
  /** Force des lignes de sol espacées qui aident à lire le plan (0 = aucune). */
  groundHatch?: number;
  side?: THREE.Side;
}

/** Materiau pastel pour un objet individuel (couleur unie, surcharge d'uniforme). */
export function createEngravingMaterial(options: EngravingMaterialOptions = {}): THREE.ShaderMaterial {
  const tint = new THREE.Color(options.tint ?? "#ffffff");
  return new THREE.ShaderMaterial({
    uniforms: {
      ...engravingShared,
      uTint: { value: tint },
      uTone: { value: options.toneShift ?? 0 },
      uSeed: { value: options.seed ?? 0 },
      uShade: { value: options.lineStrength ?? 1 },
      uPaperAmount: { value: options.paperAmount ?? 0.62 },
      uRim: { value: options.rim ?? 1 },
      uGroundNoise: { value: options.groundNoise ?? 0 },
      uPattern: { value: options.pattern === "water" ? 1 : 0 },
      uEmissive: { value: options.emissive ?? 0 },
      uHatch: { value: options.hatch ?? 1 },
      uGroundHatch: { value: options.groundHatch ?? 0 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    side: options.side ?? THREE.FrontSide,
  });
}

const outlineMaterialCache = new Map<number, THREE.ShaderMaterial>();

/** Materiau de contour (enveloppe inversee). Epaisseur en unites monde. */
export function getOutlineMaterial(thickness: number): THREE.ShaderMaterial {
  const key = Math.round(thickness * 1000);
  let mat = outlineMaterialCache.get(key);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uInk: engravingShared.uInk,
        uOutline: engravingShared.uOutline,
        uThickness: { value: thickness },
      },
      vertexShader: OUTLINE_VERTEX,
      fragmentShader: OUTLINE_FRAGMENT,
      side: THREE.BackSide,
    });
    outlineMaterialCache.set(key, mat);
  }
  return mat;
}

/** Geometrie d'enveloppe : positions seules, sommets confondus pour des normales lissees. */
export function makeHullGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos = source.getAttribute("position");
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos.array as ArrayLike<number>), 3));
  if (source.index) g.setIndex(source.index.clone());
  const merged = mergeVertices(g, 0.0015);
  merged.computeVertexNormals();
  return merged;
}

export interface EngraveMeshOptions extends EngravingMaterialOptions {
  outline?: number;
}

/**
 * Applique le rendu grave a un mesh : remplace son materiau et ajoute un enfant « enveloppe » pour le contour.
 * Le mesh ne doit pas avoir d'enfants geometriques avant l'appel.
 */
export function engraveMesh(mesh: THREE.Mesh, options: EngraveMeshOptions = {}): THREE.Mesh {
  mesh.material = createEngravingMaterial(options);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const thickness = options.outline ?? 0.03;
  if (thickness > 0) {
    const hull = new THREE.Mesh(makeHullGeometry(mesh.geometry), getOutlineMaterial(thickness));
    hull.name = "ink-outline";
    hull.userData.isOutline = true;
    mesh.add(hull);
  }
  return mesh;
}

/** Applique le rendu grave a tous les meshes d'un groupe (couleur/tone par defaut). */
export function engraveGroup(
  root: THREE.Object3D,
  options: EngraveMeshOptions = {},
): THREE.Object3D {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData.isOutline) {
      engraveMesh(obj as THREE.Mesh, options);
    }
  });
  return root;
}
