import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { MASK_SIZE_X, MASK_SIZE_Z, MASK_X0, MASK_Z0 } from "../../simulation/exploration";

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
  /** Masque d'exploration (R = explore, G = connu) ; lu seulement quand uReveal vaut 1. */
  uMask: { value: THREE.Texture };
  /** Rectangle monde du masque : x0, z0, largeur, hauteur. */
  uMaskRect: { value: THREE.Vector4 };
  /** 1 pendant le rendu de la scene de jeu, 0 pour l'apercu de creation et le portrait du Sac. */
  uReveal: { value: number };
}

/** Texture 1x1 de repli (entierement exploree) : evite une texture nulle hors du jeu. */
function createDummyMask(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([255, 0]), 1, 1, THREE.RGFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const engravingShared: EngravingShared = {
  uInk: { value: new THREE.Color(INK_HEX) },
  uPaper: { value: new THREE.Color(PAPER_HEX) },
  // Lumière directionnelle cohérente avec la caméra isométrique (vient de la gauche/haut).
  uLightDir: { value: new THREE.Vector3(-0.35, 0.82, 0.45).normalize() },
  uTime: { value: 0 },
  uPixelRatio: { value: 1 },
  uOutline: { value: 1 },
  uMask: { value: createDummyMask() },
  uMaskRect: { value: new THREE.Vector4(MASK_X0, MASK_Z0, MASK_SIZE_X, MASK_SIZE_Z) },
  uReveal: { value: 0 },
};

// --- Brume de papier (portee de vue et memoire de l'exploration) ----------------------
// Fragment commun aux surfaces gravees et a leurs contours : melange la couleur vers une
// brume de papier (lavis clair, hachures de carte) selon le masque d'exploration.
const REVEAL_UNIFORMS = /* glsl */ `
uniform sampler2D uMask;
uniform vec4 uMaskRect;
uniform float uReveal;
`;

const HASH_GLSL = /* glsl */ `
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
`;

const FOG_GLSL = /* glsl */ `
// Applique la brume de papier : 0 = terrain explore (inchange), 0.38 = zone connue
// mais non visitee (voile leger + hachures de carte), 1 = terrain jamais vu (masque).
vec3 fogPaper(vec3 col, vec2 xz) {
  if (uReveal < 0.5) return col;
  vec2 uv = (xz - uMaskRect.xy) / uMaskRect.zw;
  float inb = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  vec2 m = texture2D(uMask, clamp(uv, 0.0, 1.0)).rg * inb;
  float explored = m.r;
  float known = m.g;
  float clarity = max(explored, known * 0.60);
  if (clarity > 0.999) return col;
  float fog = 1.0 - clarity;

  // Brume de papier : nappes nuageuses lilas tres claires, comme un lavis.
  float n1 = noise2(xz * 0.09 + vec2(3.1, 7.4));
  float n2 = noise2(xz * 0.28 + vec2(9.2, 2.3));
  float n3 = noise2(xz * 0.7 + vec2(1.7, 5.9));
  float n = n1 * 0.58 + n2 * 0.3 + n3 * 0.12;
  vec3 mistLight = mix(uPaper, vec3(0.97, 0.96, 1.0), 0.70);
  vec3 mistShade = mix(uPaper, vec3(0.54, 0.54, 0.84), 0.55);
  vec3 mist = mix(mistShade, mistLight, smoothstep(0.22, 0.74, n));
  // Hachures de carte dans la brume dense.
  float fogLine = 1.0 - smoothstep(0.035, 0.09, abs(fract((xz.x + xz.y) * 0.55) - 0.5));
  mist = mix(mist, uInk, fogLine * 0.09 * smoothstep(0.35, 0.75, fog));

  vec3 outCol = mix(col, mist, fog);

  // Zones connues non visitees : terrain lisible sous un voile clair + hachures de carte.
  float knownOnly = clamp(known * (1.0 - explored), 0.0, 1.0);
  float kLine = 1.0 - smoothstep(0.045, 0.1, abs(fract((xz.x - xz.y) * 0.62) - 0.5));
  outCol = mix(outCol, mix(uPaper, vec3(0.74, 0.77, 0.93), 0.5), knownOnly * 0.25);
  outCol = mix(outCol, uInk, kLine * knownOnly * 0.12);

  // Frontieres a l'encre : trait fin autour de l'explore, pointilles autour du connu.
  float edgeE = 1.0 - smoothstep(0.0, 0.075, abs(explored - 0.5));
  float edgeK = (1.0 - smoothstep(0.0, 0.075, abs(known - 0.5))) * (1.0 - smoothstep(0.2, 0.45, explored));
  float dash = step(0.42, fract((xz.x + xz.y) * 0.55));
  float ink = edgeE * (0.55 + 0.35 * n2) + edgeK * dash * 0.8;
  outCol = mix(outCol, uInk, clamp(ink, 0.0, 0.85) * 0.55);
  return outCol;
}
`;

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
${REVEAL_UNIFORMS}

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

${HASH_GLSL}

// Trait fin antialiase : 1 au centre du trait, 0 entre deux traits.
float hatchStroke(float coord, float halfWidth, float aa) {
  float d = abs(fract(coord + 0.5) - 0.5);
  return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, d);
}
${FOG_GLSL}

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

  // Portee de vue : brume de papier sur le terrain jamais vu, voile leger sur le connu.
  col = fogPaper(col, vWorldPos.xz);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const OUTLINE_VERTEX = /* glsl */ `
uniform float uThickness;
varying vec3 vWorldPos;
void main() {
  vec3 p = position + normalize(normal) * uThickness;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const OUTLINE_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uPaper;
${REVEAL_UNIFORMS}
varying vec3 vWorldPos;
${HASH_GLSL}
${FOG_GLSL}
void main() {
  // Les contours a l'encre disparaissent sous la meme brume de papier que les surfaces.
  vec3 c = fogPaper(uInk * 0.35, vWorldPos.xz);
  gl_FragColor = vec4(c, 1.0);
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
        uPaper: engravingShared.uPaper,
        uOutline: engravingShared.uOutline,
        uMask: engravingShared.uMask,
        uMaskRect: engravingShared.uMaskRect,
        uReveal: engravingShared.uReveal,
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
