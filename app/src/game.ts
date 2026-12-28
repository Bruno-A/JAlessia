import * as THREE from "three";
import { createRenderer } from "./render/app/createRenderer";
import { createLoop } from "./render/app/createLoop";
import { createPreviewStage } from "./render/app/previewStage";
import { createBagPortrait } from "./render/app/bagPortrait";
import { createViewMask } from "./render/app/viewMask";
import { engravingShared, PAPER_HEX } from "./render/engraving/engraving";
import { GOLD } from "./palette";
import { buildStaticWorld } from "./render/world/buildWorld";
import {
  buildBrazier,
  buildBush,
  buildCache,
  buildChime,
  buildFestivalDrum,
  buildFrostCrystal,
  buildHerb,
  buildMirrorStone,
  buildMist,
  buildMoonFlower,
  buildQuestLantern,
  buildScroll,
  buildSkyLantern,
  buildTeaBush,
  createGlowSprite,
  createMarker,
  type BushRig,
  type CacheRig,
  type ChimeRig,
  type HerbRig,
  type LitRig,
  type MarkerSprite,
  type MistRig,
  type MoonFlowerRig,
  type TeaRig,
} from "./render/world/dynamic";
import { buildKitsuneRig, type CharacterRig } from "./render/characters/kitsune";
import { buildFoxCubRig, buildOwlFlightRig, buildOwlRig, OWL_CRUISE_ALTITUDE } from "./render/characters/familiers";
import { createCameraRig, mapBlendAt, MAP_ZOOM_START } from "./input/cameraRig";
import { attachControls } from "./input/controls";
import { createUI, type PanelKind, type UI } from "./ui/ui";
import { createMapView, type MapDynamicState, type MapNpcInfo, type MapObjectiveInfo } from "./ui/mapView";
import { buildDialog, npcHasQuestMarker, type DialogNode } from "./simulation/dialogs";
import { findPath } from "./simulation/pathfind";
import { REVEAL_ZONES, VIEW_RADIUS, encodeExplored, exploredGridFrom, type RevealZoneId } from "./simulation/exploration";
import * as W from "./simulation/worldData";
import {
  BRAZIERS_TOTAL,
  CLOTHING,
  CHIMES_TOTAL,
  FAMILIAR_SELL_PRICE,
  FAMILIAR_SPECIES,
  FESTIVAL_DRUMS_TOTAL,
  FLOWERS_TOTAL,
  FROST_TOTAL,
  ITEMS,
  LANTERNS_TOTAL,
  MAX_WARDROBE,
  MIRROR_TOTAL,
  MISTS_TOTAL,
  PRESETS,
  QUESTS,
  QUEST_ORDER,
  SHOP_BAIE_PRICE,
  SKY_LANTERNS_TOTAL,
  SOURCE_LANTERNS_TOTAL,
  SPELL_IDS,
  SPELL_INFO,
  SPELL_UNLOCK,
  TEA_TOTAL,
  SHOP_BELL_PRICE,
  acceptQuest,
  activeFamiliars,
  addFamiliar,
  addItem,
  addWardrobeEntry,
  applyLookToCharacter,
  buyClothing as buyClothingState,
  characterFromPreset,
  clearSave,
  createInitialState,
  currentQuestStep,
  cyclePelage,
  equipClothing as equipClothingState,
  finishQuest,
  hasSave,
  hasSpell,
  hasTalent,
  itemCount,
  loadGame,
  loadWardrobe,
  lookOfCharacter,
  ownsClothing,
  ownedClothingLook,
  refreshQuests,
  removeItem,
  removeWardrobeEntry,
  restoreOriginLook as restoreOriginLookState,
  saveGame,
  savedAtOf,
  setFamiliarActive,
  sellFamiliar as sellFamiliarState,
  storyAdvance,
  withClothing,
  type CharacterInfo,
  type ClothingId,
  type Familiar,
  type GameState,
  type OutfitLook,
  type QuestId,
  type ShopId,
  type SpellId,
} from "./simulation/state";

// --- Types internes ---------------------------------------------------------------------

interface Interactable {
  id: string;
  x: number;
  z: number;
  range: number;
  root: THREE.Object3D | null;
  active(): boolean;
  label(): string;
  act(): void;
}

interface NpcRuntime {
  def: W.NpcDef;
  rig: CharacterRig;
  marker: MarkerSprite;
  interactable: Interactable;
}

interface FamiliarRuntime {
  uid: string;
  species: Familiar["species"];
  rig: CharacterRig;
  /** Halo dore du familier (Benediction du Grand Renard, niveau 10). */
  halo: THREE.Sprite;
  fox?: ReturnType<typeof buildFoxCubRig>;
  /** Variante volante du hibou (familiers suiveurs) : null pour les familiers au sol. */
  owlFlight?: ReturnType<typeof buildOwlFlightRig>;
  x: number;
  z: number;
  facing: number;
  hop: number;
  /** Distance au point de suite vise a la derniere image (0 = a sa place). */
  targetDist: number;
  /** Debug : point vise et pas effectue a la derniere image. */
  targetX: number;
  targetZ: number;
  stepped: boolean;
}

interface Orb {
  mesh: THREE.Mesh;
  glow: THREE.Sprite;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  delay: number;
  glowBase: number;
  onArrive: () => void;
}

/** Cible d'un sort : lanterne, lanterne des sources, carillon, brume ou fleur de lune. */
interface SpellTarget {
  id: string;
  spell: SpellId;
  x: number;
  z: number;
  y: number;
  active(): boolean;
  apply(): void;
}

const PLAYER_SPEED = 5.4;
const SPELL_COOLDOWN = 0.8;
const SPELL_RANGE = 5.6;
/** Couleur de l'orbe de chaque sort (pastel, coherente avec la palette). */
const SPELL_ORB_COLOR: Record<SpellId, string> = {
  feu: "#ffe9a8",
  souffle: "#d9f3e6",
  lueur: "#d6e4ff",
  givre: "#d6ecff",
  eclat: "#ffe4b8",
  aurore: "#ffe1f0",
  melodie: "#e6d6ff",
};
/** Aide affichee seulement quand la quete du sort est en cours et qu'aucune cible n'est a portee. */
const SPELL_HINT: Record<SpellId, string> = {
  feu: "Approchez-vous d'une lanterne éteinte (F).",
  souffle: "Approchez-vous d'un carillon ou d'une nappe de brume (G).",
  lueur: "Approchez-vous d'une fleur de lune (H).",
  givre: "Approchez-vous d'un cristal de givre de Yukimura (T).",
  eclat: "Approchez-vous d'un miroir d'aurore d'Akatsuki (Y).",
  aurore: "Approchez-vous d'une lanterne céleste ou de fête (U).",
  melodie: "Approchez-vous d'un tambour de fête (B).",
};
const FAMILIAR_COOLDOWN = 2.4;
const FAMILIAR_COOLDOWN_BELL = 1.0;
const FAMILIAR_RANGE = 5.2;
/** Portee du Flair pour renifler une cachette, et bonus du Grand flair. */
const FAMILIAR_CACHE_RANGE = 5.0;
const FAMILIAR_CACHE_RANGE_BONUS = 1.5;
/** Reduction de recharge apportee par la Benediction (niveau 10). */
const BENEDICTION_RECHARGE = 0.75;
/** Gain de vitesse de l'Elan kitsune (niveau 7). */
const ELAN_SPEED = 1.1;
/** Recharge du familier reduite par l'Elan kitsune (niveau 7). */
const ELAN_RECHARGE = 0.7;
/** Le hibou en vol ne s'approche jamais a moins de cette distance du personnage (il ne le traverse pas). */
const OWL_PLAYER_CLEARANCE = 1.0;
/** Longueur maximale d'un sous-pas du hibou : il ne saute jamais par-dessus la zone interdite. */
const OWL_SUBSTEP = 0.22;

/** Le hibou volant peut survoler la riviere et ses deux berges : un oiseau passe au-dessus de l'eau. */
function owlOverWater(x: number, z: number): boolean {
  return Math.abs(z - W.riverZ(x)) <= W.RIVER_HALF_WIDTH + 1.1;
}

function shortAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export interface GameHandle {
  /** Acces de test (lecture / pilotage scripte). */
  debug: Record<string, unknown>;
}

export async function startGameApp(container: HTMLElement): Promise<GameHandle> {
  const ui: UI = createUI();
  ui.boot("Chargement du village…");

  const renderer = createRenderer(container);
  engravingShared.uPixelRatio.value = renderer.getPixelRatio();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);

  const cameraRig = createCameraRig(new THREE.Vector3(0, 0, 5));

  // --- Carte illustree (dezoom extreme) : canvas 2D pose sur la scene 3D ---
  const mapCanvas = document.getElementById("map-canvas");
  if (!(mapCanvas instanceof HTMLCanvasElement)) throw new Error("Element #map-canvas introuvable");
  const mapView = createMapView(mapCanvas);
  // Dernier facteur de zoom en vue de jeu : on y revient quand la carte renvoie vers le terrain.
  let lastGameZoom = 1;
  let recenterShown = false;

  // --- Apercu de l'ecran de creation (scene dediee, rendu a la demande) ---
  const previewStage = createPreviewStage();
  const creationPanel = document.querySelector<HTMLElement>("#creation .creation-panel");
  let previewRenders = 0;

  // --- Monde statique ---
  const world = buildStaticWorld();
  scene.add(world.group);

  // --- Portee de vue : masque d'exploration (texture partagee par les materiaux graves) ---
  const viewMask = createViewMask();

  // --- Etat ---
  let state: GameState | null = null;
  let mode: "creation" | "playing" = "creation";
  let resetting = false;
  let previewRig: CharacterRig | null = null;
  let playerRig: CharacterRig | null = null;
  let playerFacing = Math.PI;
  let moveTarget: { x: number; z: number } | null = null;
  // Chemin de points de passage pour un deplacement lance depuis la carte (sinon ligne droite).
  let movePath: { x: number; z: number }[] | null = null;
  let pathIndex = 0;
  let pendingInteract: string | null = null;
  let currentPrompt: string | null = null;
  let nearestInteractable: Interactable | null = null;
  let dialogNode: DialogNode | null = null;
  let dialogNpcId: string | null = null;
  const spellCooldowns: Record<SpellId, number> = {
    feu: 0, souffle: 0, lueur: 0, givre: 0, eclat: 0, aurore: 0, melodie: 0,
  };
  let familiarCooldown = 0;
  /** Boutique ouverte dans le panneau (Kenta, Tsuru ou Sumire). */
  let currentShop: ShopId = "kenta";
  /** Vetement en cours d'essai dans la boutique (null = tenue reelle du personnage). */
  let trialId: ClothingId | null = null;
  let famCooldownMax = FAMILIAR_COOLDOWN;
  let saveTimer = 0;
  // Sauvegarde : empreinte de l'etat deja ecrit (hors temps de jeu), horodatage et compteur d'ecritures.
  let lastSavedSnapshot: string | null = null;
  let lastSavedAt: number | null = null;
  let lastSaveKind: "auto" | "manual" | null = null;
  let saveWrites = 0;
  let elapsed = 0;
  // Dernier pas de deplacement (lecture de debogage : arrivee, orientation, marche/repos).
  let lastStepMoving = false;
  let lastStepSpeed = 0;
  let lastStepDt = 0;
  const interactables: Interactable[] = [];
  const interactableById = new Map<string, Interactable>();

  const registerInteractable = (it: Interactable): Interactable => {
    interactables.push(it);
    interactableById.set(it.id, it);
    if (it.root) it.root.userData.interactId = it.id;
    return it;
  };

  // --- Cibles dynamiques ---
  const spellTargets: SpellTarget[] = [];
  const lanternRigs: LitRig[] = [];
  const lanternMarkers: MarkerSprite[] = [];
  const lanternTargets: SpellTarget[] = [];
  W.QUEST_LANTERNS.forEach((pos, i) => {
    const rig = buildQuestLantern(pos.x, pos.z);
    scene.add(rig.group);
    lanternRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.75, 0);
    rig.group.add(marker.sprite);
    lanternMarkers.push(marker);
    const target: SpellTarget = {
      id: `lantern_${i}`,
      spell: "feu",
      x: pos.x,
      z: pos.z,
      y: 1.4,
      active: () => state !== null && !state.flags[`lantern_${i}`],
      apply: () => lightLanternNow(i),
    };
    lanternTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `lantern_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.7,
      root: rig.group,
      active: () => state !== null && !state.flags[`lantern_${i}`],
      label: () => "Allumer la lanterne (Feu-follet)",
      act: () => castSpellOnTarget(lanternTargets[i]),
    });
  });

  const herbRigs: HerbRig[] = [];
  const herbMarkers: MarkerSprite[] = [];
  W.HERB_SPOTS.forEach((pos, i) => {
    const rig = buildHerb(pos.x, pos.z);
    scene.add(rig.group);
    herbRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 1.15, 0);
    rig.group.add(marker.sprite);
    herbMarkers.push(marker);
    registerInteractable({
      id: `herb_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.0,
      root: rig.group,
      active: () => state !== null && !state.flags[`herb_${i}`],
      label: () => "Cueillir l'herbe-lune",
      act: () => gatherHerb(i),
    });
  });

  const bushRigs: BushRig[] = [];
  W.BERRY_BUSHES.forEach((pos, i) => {
    const rig = buildBush(pos.x, pos.z);
    scene.add(rig.group);
    bushRigs.push(rig);
    registerInteractable({
      id: `bush_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.3,
      root: rig.group,
      active: () => state !== null && (state.flags[`bush_${i}`] ?? 0) > 0,
      label: () => `Cueillir des baies (${state?.flags[`bush_${i}`] ?? 0} restantes)`,
      act: () => gatherBerries(i),
    });
  });

  const brazierRigs: LitRig[] = [];
  const brazierMarkers: MarkerSprite[] = [];
  W.BRAZIERS.forEach((pos, i) => {
    const rig = buildBrazier(pos.x, pos.z, W.SANCTUARY_PLATFORM.height);
    scene.add(rig.group);
    brazierRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.35, 0);
    rig.group.add(marker.sprite);
    brazierMarkers.push(marker);
    registerInteractable({
      id: `brazier_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.7,
      root: rig.group,
      active: () => state !== null && !state.flags[`brazier_${i}`],
      label: () => (activeFamiliars(state!).length > 0 ? "Éveiller le brasero avec le familier (R)" : "Brasero éteint (familier requis)"),
      act: () => castFamiliarAtBrazier(i),
    });
  });

  // --- Vergers : theiers (quete q5) ---
  const teaRigs: TeaRig[] = [];
  const teaMarkers: MarkerSprite[] = [];
  W.TEA_SPOTS.forEach((pos, i) => {
    const rig = buildTeaBush(pos.x, pos.z);
    scene.add(rig.group);
    teaRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 1.25, 0);
    rig.group.add(marker.sprite);
    teaMarkers.push(marker);
    registerInteractable({
      id: `tea_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.0,
      root: rig.group,
      active: () => state !== null && !state.flags[`the_${i}`],
      label: () => "Cueillir une feuille de thé",
      act: () => gatherTea(i),
    });
  });

  // --- Sources : lanternes (quete q10) ---
  const slanternRigs: LitRig[] = [];
  const slanternMarkers: MarkerSprite[] = [];
  const slanternTargets: SpellTarget[] = [];
  W.SOURCE_LANTERNS.forEach((pos, i) => {
    const rig = buildQuestLantern(pos.x, pos.z);
    scene.add(rig.group);
    slanternRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.75, 0);
    rig.group.add(marker.sprite);
    slanternMarkers.push(marker);
    const target: SpellTarget = {
      id: `slantern_${i}`,
      spell: "feu",
      x: pos.x,
      z: pos.z,
      y: 1.4,
      active: () => state !== null && !state.flags[`slantern_${i}`],
      apply: () => lightSourceLanternNow(i),
    };
    slanternTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `slantern_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.7,
      root: rig.group,
      active: () => state !== null && !state.flags[`slantern_${i}`],
      label: () => "Allumer la lanterne des sources (Feu-follet)",
      act: () => castSpellOnTarget(slanternTargets[i]),
    });
  });

  // --- Colline : carillons (quete q6) ---
  const chimeRigs: ChimeRig[] = [];
  const chimeMarkers: MarkerSprite[] = [];
  const chimeTargets: SpellTarget[] = [];
  W.WIND_CHIMES.forEach((pos, i) => {
    const rig = buildChime(pos.x, pos.z);
    scene.add(rig.group);
    chimeRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.65, 0);
    rig.group.add(marker.sprite);
    chimeMarkers.push(marker);
    const target: SpellTarget = {
      id: `chime_${i}`,
      spell: "souffle",
      x: pos.x,
      z: pos.z,
      y: 1.4,
      active: () => state !== null && !state.flags[`chime_${i}`],
      apply: () => ringChimeNow(i),
    };
    chimeTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `chime_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.7,
      root: rig.group,
      active: () => state !== null && !state.flags[`chime_${i}`],
      label: () => "Faire chanter le carillon (Souffle)",
      act: () => castSpellOnTarget(chimeTargets[i]),
    });
  });

  // --- Sources : fleurs de lune (quete q7) ---
  const flowerRigs: MoonFlowerRig[] = [];
  const flowerMarkers: MarkerSprite[] = [];
  const flowerTargets: SpellTarget[] = [];
  W.MOON_FLOWERS.forEach((pos, i) => {
    const rig = buildMoonFlower(pos.x, pos.z);
    scene.add(rig.group);
    flowerRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 1.15, 0);
    rig.group.add(marker.sprite);
    flowerMarkers.push(marker);
    const target: SpellTarget = {
      id: `flower_${i}`,
      spell: "lueur",
      x: pos.x,
      z: pos.z,
      y: 0.7,
      active: () => state !== null && !state.flags[`flower_${i}`],
      apply: () => bloomFlowerNow(i),
    };
    flowerTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `flower_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.2,
      root: rig.group,
      active: () => state !== null && !state.flags[`flower_${i}`],
      label: () => "Faire éclore la fleur de lune (Lueur)",
      act: () => castSpellOnTarget(flowerTargets[i]),
    });
  });

  // --- Nappes de brume (quete q8) ---
  const mistRigs: MistRig[] = [];
  const mistMarkers: MarkerSprite[] = [];
  const mistTargets: SpellTarget[] = [];
  W.MISTS.forEach((pos, i) => {
    const rig = buildMist(pos.x, pos.z);
    scene.add(rig.group);
    mistRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.1, 0);
    rig.group.add(marker.sprite);
    mistMarkers.push(marker);
    const target: SpellTarget = {
      id: `mist_${i}`,
      spell: "souffle",
      x: pos.x,
      z: pos.z,
      y: 1.0,
      active: () => state !== null && !state.flags[`mist_${i}`],
      apply: () => clearMistNow(i),
    };
    mistTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `mist_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.8,
      root: rig.group,
      active: () => state !== null && !state.flags[`mist_${i}`],
      label: () => "Dissiper la nappe de brume (Souffle)",
      act: () => castSpellOnTarget(mistTargets[i]),
    });
  });

  // --- Yukimura : cristaux de givre (Souffle de givre, quete q11) ---
  const frostRigs: LitRig[] = [];
  const frostMarkers: MarkerSprite[] = [];
  const frostTargets: SpellTarget[] = [];
  W.FROST_CRYSTALS.forEach((pos, i) => {
    const rig = buildFrostCrystal(pos.x, pos.z);
    scene.add(rig.group);
    frostRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.0, 0);
    rig.group.add(marker.sprite);
    frostMarkers.push(marker);
    const target: SpellTarget = {
      id: `frost_${i}`,
      spell: "givre",
      x: pos.x,
      z: pos.z,
      y: 0.9,
      active: () => state !== null && !state.flags[`frost_${i}`],
      apply: () => bloomFrostNow(i),
    };
    frostTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `frost_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.5,
      root: rig.group,
      active: () => state !== null && !state.flags[`frost_${i}`],
      label: () => "Glacer le cristal de givre (Souffle de givre)",
      act: () => castSpellOnTarget(frostTargets[i]),
    });
  });

  // --- Akatsuki : miroirs d'aurore (Eclat de miroir, quete q12) ---
  const mirrorRigs: LitRig[] = [];
  const mirrorMarkers: MarkerSprite[] = [];
  const mirrorTargets: SpellTarget[] = [];
  W.MIRROR_STONES.forEach((pos, i) => {
    const rig = buildMirrorStone(pos.x, pos.z);
    scene.add(rig.group);
    mirrorRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.15, 0);
    rig.group.add(marker.sprite);
    mirrorMarkers.push(marker);
    const target: SpellTarget = {
      id: `mirror_${i}`,
      spell: "eclat",
      x: pos.x,
      z: pos.z,
      y: 1.24,
      active: () => state !== null && !state.flags[`mirror_${i}`],
      apply: () => awakeMirrorNow(i),
    };
    mirrorTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `mirror_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.5,
      root: rig.group,
      active: () => state !== null && !state.flags[`mirror_${i}`],
      label: () => "Réveiller le miroir d'aurore (Éclat de miroir)",
      act: () => castSpellOnTarget(mirrorTargets[i]),
    });
  });

  // --- Lanternes celestes (Lueur d'aurore, quete q13) : 0-1 Yukimura, 2-4 Akatsuki ---
  const skyRigs: LitRig[] = [];
  const skyMarkers: MarkerSprite[] = [];
  const skyTargets: SpellTarget[] = [];
  W.SKY_LANTERNS.forEach((pos, i) => {
    const rig = buildSkyLantern(pos.x, pos.z);
    scene.add(rig.group);
    skyRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0.46, 2.45, 0);
    rig.group.add(marker.sprite);
    skyMarkers.push(marker);
    const target: SpellTarget = {
      id: `skylantern_${i}`,
      spell: "aurore",
      x: pos.x,
      z: pos.z,
      y: 1.68,
      active: () => state !== null && !state.flags[`skylantern_${i}`],
      apply: () => lightSkyLanternNow(i),
    };
    skyTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `skylantern_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.6,
      root: rig.group,
      active: () => state !== null && !state.flags[`skylantern_${i}`],
      label: () => "Allumer la lanterne céleste (Lueur d'aurore)",
      act: () => castSpellOnTarget(skyTargets[i]),
    });
  });

  // --- Tambours de fete (Melodie du tambour, q15 et q16) : 0-1 Yukimura, 2-3 Akatsuki, 4-5 sanctuaire ---
  const drumRigs: LitRig[] = [];
  const drumMarkers: MarkerSprite[] = [];
  const drumTargets: SpellTarget[] = [];
  W.FESTIVAL_DRUMS.forEach((pos, i) => {
    const rig = buildFestivalDrum(pos.x, pos.z);
    scene.add(rig.group);
    drumRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.05, 0);
    rig.group.add(marker.sprite);
    drumMarkers.push(marker);
    const target: SpellTarget = {
      id: `drum_${i}`,
      spell: "melodie",
      x: pos.x,
      z: pos.z,
      y: 1.02,
      active: () => state !== null && !state.flags[`drum_${i}`],
      apply: () => beatDrumNow(i),
    };
    drumTargets.push(target);
    spellTargets.push(target);
    registerInteractable({
      id: `drum_${i}`,
      x: pos.x,
      z: pos.z,
      range: 2.6,
      root: rig.group,
      active: () => state !== null && !state.flags[`drum_${i}`],
      label: () => "Faire vibrer le tambour (Mélodie du tambour)",
      act: () => castSpellOnTarget(drumTargets[i]),
    });
  });

  // --- Grande lanterne de la fete (place de Vicus Kitsune, q15) et lanterne du voeu (sanctuaire, q16) ---
  const festivalLanternRig = buildQuestLantern(W.FESTIVAL_LANTERN.x, W.FESTIVAL_LANTERN.z);
  scene.add(festivalLanternRig.group);
  const festivalLanternMarker = createMarker();
  festivalLanternMarker.sprite.position.set(0, 2.75, 0);
  festivalLanternRig.group.add(festivalLanternMarker.sprite);
  const festivalLanternTarget: SpellTarget = {
    id: "festival_lantern",
    spell: "aurore",
    x: W.FESTIVAL_LANTERN.x,
    z: W.FESTIVAL_LANTERN.z,
    y: 1.4,
    active: () => state !== null && !state.flags.festival_lantern && itemCount(state, "lanterne_fete") > 0,
    apply: () => lightFestivalLanternNow(),
  };
  spellTargets.push(festivalLanternTarget);
  registerInteractable({
    id: "festival_lantern",
    x: W.FESTIVAL_LANTERN.x,
    z: W.FESTIVAL_LANTERN.z,
    range: 2.7,
    root: festivalLanternRig.group,
    active: () => state !== null && !state.flags.festival_lantern,
    label: () =>
      itemCount(state!, "lanterne_fete") > 0
        ? "Allumer la grande lanterne (Lueur d'aurore)"
        : "Grande lanterne (lanterne de la fête requise)",
    act: () => {
      if (!state) return;
      if (itemCount(state, "lanterne_fete") <= 0) {
        ui.toast("Il vous faut la lanterne de la fête : l'Ancienne Sayuri vous la confie pour la quête « La fête des lanternes ».");
        return;
      }
      castSpellOnTarget(festivalLanternTarget);
    },
  });

  const wishLanternRig = buildQuestLantern(W.WISH_LANTERN.x, W.WISH_LANTERN.z);
  scene.add(wishLanternRig.group);
  const wishLanternMarker = createMarker();
  wishLanternMarker.sprite.position.set(0, 2.75, 0);
  wishLanternRig.group.add(wishLanternMarker.sprite);
  const wishLanternTarget: SpellTarget = {
    id: "wish_lantern",
    spell: "aurore",
    x: W.WISH_LANTERN.x,
    z: W.WISH_LANTERN.z,
    y: 1.4,
    active: () => state !== null && !state.flags.wish_lantern,
    apply: () => lightWishLanternNow(),
  };
  spellTargets.push(wishLanternTarget);
  registerInteractable({
    id: "wish_lantern",
    x: W.WISH_LANTERN.x,
    z: W.WISH_LANTERN.z,
    range: 2.7,
    root: wishLanternRig.group,
    active: () => state !== null && !state.flags.wish_lantern,
    label: () => "Allumer la lanterne du vœu (Lueur d'aurore)",
    act: () => castSpellOnTarget(wishLanternTarget),
  });

  // --- Cachettes secretes (Flair du familier, q12 et q14) ---
  const cacheRigs: CacheRig[] = [];
  const cacheMarkers: MarkerSprite[] = [];
  W.CACHES.forEach((def, i) => {
    const rig = buildCache(def.x, def.z);
    scene.add(rig.group);
    cacheRigs.push(rig);
    const marker = createMarker();
    marker.sprite.position.set(0, 1.2, 0);
    rig.group.add(marker.sprite);
    cacheMarkers.push(marker);
    registerInteractable({
      id: `cache_${i}`,
      x: def.x,
      z: def.z,
      range: 2.2,
      root: rig.group,
      active: () => state !== null && !state.flags[`cache_${i}`],
      label: () =>
        state && hasTalent(state, "flair") ? "Fouiller la cachette (Flair du familier)" : "Cachette secrète (Flair du familier, niveau 3)",
      act: () => digCache(i),
    });
  });

  // --- PNJ ---
  const npcs: NpcRuntime[] = [];
  for (const def of W.NPCS) {
    const rig = buildKitsuneRig({ fur: def.fur, robe: def.robe, sash: def.sash, tails: def.tails, hat: def.hat, scale: def.scale ?? 0.96 });
    rig.group.position.set(def.x, 0, def.z);
    rig.group.rotation.y = def.facing;
    scene.add(rig.group);
    const marker = createMarker();
    marker.sprite.position.set(0, 2.55 * (def.scale ?? 0.96), 0);
    rig.group.add(marker.sprite);
    const interactable = registerInteractable({
      id: `npc:${def.id}`,
      x: def.x,
      z: def.z,
      range: 2.5,
      root: rig.group,
      active: () => state !== null && mode === "playing",
      label: () => `Parler à ${def.name}`,
      act: () => openDialogForNpc(def.id),
    });
    npcs.push({ def, rig, marker, interactable });
  }

  // --- Familiers sauvages ---
  const renardeauRig = buildFoxCubRig({ fur: FAMILIAR_SPECIES.renardeau.pelages[0].color, scale: 0.66 });
  renardeauRig.group.position.set(W.RENARDEAU_SPOT.x, 0, W.RENARDEAU_SPOT.z);
  renardeauRig.group.rotation.y = 0.7;
  scene.add(renardeauRig.group);
  const renardeauMarker = createMarker();
  renardeauMarker.sprite.position.set(0, 1.75, 0);
  renardeauRig.group.add(renardeauMarker.sprite);
  registerInteractable({
    id: "wild:renardeau",
    x: W.RENARDEAU_SPOT.x,
    z: W.RENARDEAU_SPOT.z,
    range: 2.5,
    root: renardeauRig.group,
    active: () => state !== null && !state.flags.renardeau_tamed,
    label: () =>
      itemCount(state!, "baie") > 0
        ? `Offrir une baie au renardeau (${state!.flags.baies_renardeau ?? 0}/3)`
        : "Le renardeau renifle votre sac vide",
    act: () => offerBerry("renardeau"),
  });

  const hibouRig = buildOwlRig({ scale: 0.8, shadow: false });
  hibouRig.group.position.set(W.HIBOU_SPOT.x, 1.62, W.HIBOU_SPOT.z);
  hibouRig.group.rotation.y = -0.6;
  scene.add(hibouRig.group);
  const hibouMarker = createMarker();
  hibouMarker.sprite.position.set(0, 1.2, 0);
  hibouRig.group.add(hibouMarker.sprite);
  registerInteractable({
    id: "wild:hibou",
    x: W.HIBOU_SPOT.x,
    z: W.HIBOU_SPOT.z,
    range: 2.7,
    root: hibouRig.group,
    active: () => state !== null && !state.flags.hibou_tamed,
    label: () =>
      itemCount(state!, "baie") > 0
        ? `Offrir une baie au hibou (${state!.flags.baies_hibou ?? 0}/2)`
        : "Le hibou vous observe en silence",
    act: () => offerBerry("hibou"),
  });

  // --- Parchemin du Grand Renard (pres du petit sanctuaire de la place) ---
  const PARCHMENT = { x: 1.35, z: 2.35 };
  const parchmentRig = buildScroll(PARCHMENT.x, PARCHMENT.z);
  scene.add(parchmentRig.group);
  registerInteractable({
    id: "parchment_grand_renard",
    x: PARCHMENT.x,
    z: PARCHMENT.z,
    range: 2.5,
    root: parchmentRig.group,
    active: () => state !== null && mode === "playing",
    label: () => (state?.flags.parchemin_lu ? "Relire le parchemin du Grand Renard" : "Lire le parchemin du Grand Renard"),
    act: () => readParchment(),
  });

  // --- Marqueur de destination ---
  const destMarker = createMarker();
  destMarker.sprite.visible = false;
  scene.add(destMarker.sprite);

  /** Abandonne la destination en cours (et son chemin eventuel). */
  const clearMoveTarget = (): void => {
    moveTarget = null;
    movePath = null;
    pathIndex = 0;
    destMarker.set(null);
  };

  // --- Familiers actifs (suiveurs) ---
  const familiarRuntimes = new Map<string, FamiliarRuntime>();

  // --- Saisie ---
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmpPoint = new THREE.Vector3();
  let tapGestures = 0;
  let panGestures = 0;

  /** Opacite de la carte au zoom courant : 0 = vue de jeu, 1 = carte pleine. */
  const mapBlend = (): number => mapBlendAt(cameraRig.zoom());
  /** Vrai quand le dezoom a bascule le terrain en carte illustree. */
  const inMapMode = (): boolean => cameraRig.zoom() > MAP_ZOOM_START;

  /** Recentre la vue sur le personnage (et la carte si elle est affichee). */
  const recenterView = () => {
    cameraRig.resetPan();
    mapView.resetPan();
  };

  /** Vrai quand l'ecran est decale par rapport au personnage (vue de jeu ou carte). */
  const viewOffsetActive = (): boolean => {
    if (cameraRig.panned()) return true;
    if (!inMapMode()) return false;
    const pan = mapView.pan();
    return Math.abs(pan.x) > 0.5 || Math.abs(pan.y) > 0.5;
  };

  const controls = attachControls(renderer.domElement, {
    onTap: (x, y) => {
      if (mode === "playing" && !ui.anyOverlayOpen()) tapGestures += 1;
      handleTap(x, y);
    },
    onPinch: (scale) => cameraRig.zoomBy(scale),
    onWheel: (deltaY) => cameraRig.zoomBy(deltaY > 0 ? 1.1 : 0.91),
    // Glisser le fond : le personnage reste ou il est ; au relachement, la vue reste decalee
    // (bouton / touche V pour recentrer, ou deplacement du personnage).
    onPanStart: () => {
      if (mode !== "playing" || !state || ui.anyOverlayOpen()) return;
      panGestures += 1;
      // Glisser sur la carte deplace la carte, pas la destination du personnage.
      if (inMapMode()) return;
      clearMoveTarget();
      pendingInteract = null;
    },
    onPanMove: (dx, dy) => {
      if (mode !== "playing" || !state || ui.anyOverlayOpen()) return;
      if (inMapMode()) mapView.panByPixels(dx, dy);
      else cameraRig.panByPixels(dx, dy);
    },
    onPanEnd: () => {
      cameraRig.endPan();
    },
  });

  // --- Construction de l'avatar ---
  const buildPlayerRig = (char: CharacterInfo): CharacterRig => {
    const rig = buildKitsuneRig({
      fur: char.fur,
      robe: char.robe,
      sash: char.sash,
      eye: char.eye,
      hat: char.hat,
      outfit: char.outfit,
      accessory: char.accessory,
      body: char.body,
      tail: char.tail,
      ears: char.ears,
      scale: 1,
      hero: true,
    });
    return rig;
  };

  const setPreview = (char: CharacterInfo) => {
    previewRig = buildPlayerRig(char);
    previewStage.setCharacter(previewRig.group);
    renderCreation();
  };

  // --- Portrait du personnage dans l'ecran Sac (rendu a l'ouverture, sans boucle) ---
  const bagPortrait = createBagPortrait(buildPlayerRig);

  // --- Utilitaires de monde ---
  const setLanternLit = (i: number, lit: boolean) => {
    const rig = lanternRigs[i];
    if (rig) rig.setLit(lit);
  };

  const applyWorldFromState = () => {
    if (!state) return;
    for (let i = 0; i < lanternRigs.length; i += 1) setLanternLit(i, Boolean(state.flags[`lantern_${i}`]));
    for (let i = 0; i < herbRigs.length; i += 1) herbRigs[i].setAvailable(!state.flags[`herb_${i}`]);
    for (let i = 0; i < bushRigs.length; i += 1) bushRigs[i].setBerries(state.flags[`bush_${i}`] ?? 0);
    for (let i = 0; i < brazierRigs.length; i += 1) brazierRigs[i].setLit(Boolean(state.flags[`brazier_${i}`]));
    for (let i = 0; i < teaRigs.length; i += 1) teaRigs[i].setAvailable(!state.flags[`the_${i}`]);
    for (let i = 0; i < slanternRigs.length; i += 1) slanternRigs[i].setLit(Boolean(state.flags[`slantern_${i}`]));
    for (let i = 0; i < chimeRigs.length; i += 1) chimeRigs[i].setRung(Boolean(state.flags[`chime_${i}`]));
    for (let i = 0; i < flowerRigs.length; i += 1) flowerRigs[i].setBloomed(Boolean(state.flags[`flower_${i}`]));
    for (let i = 0; i < mistRigs.length; i += 1) mistRigs[i].setCleared(Boolean(state.flags[`mist_${i}`]));
    for (let i = 0; i < frostRigs.length; i += 1) frostRigs[i].setLit(Boolean(state.flags[`frost_${i}`]));
    for (let i = 0; i < mirrorRigs.length; i += 1) mirrorRigs[i].setLit(Boolean(state.flags[`mirror_${i}`]));
    for (let i = 0; i < skyRigs.length; i += 1) skyRigs[i].setLit(Boolean(state.flags[`skylantern_${i}`]));
    for (let i = 0; i < drumRigs.length; i += 1) drumRigs[i].setLit(Boolean(state.flags[`drum_${i}`]));
    festivalLanternRig.setLit(Boolean(state.flags.festival_lantern));
    wishLanternRig.setLit(Boolean(state.flags.wish_lantern));
    for (let i = 0; i < cacheRigs.length; i += 1) cacheRigs[i].setDug(Boolean(state.flags[`cache_${i}`]));
    renardeauRig.group.visible = !state.flags.renardeau_tamed;
    hibouRig.group.visible = !state.flags.hibou_tamed;
  };

  /** Index de l'etape de dialogue courante d'une quete a etapes (-1 si aucune). */
  const activeStepIndex = (id: QuestId): number => {
    if (!state) return -1;
    return currentQuestStep(state, id)?.index ?? -1;
  };

  const syncMarkers = () => {
    if (!state) return;
    for (const npc of npcs) {
      npc.marker.set(npcHasQuestMarker(npc.def.id, state));
    }
    const q1Active = state.quests.q1 === "active";
    for (let i = 0; i < lanternMarkers.length; i += 1) {
      const show = q1Active && !state.flags[`lantern_${i}`];
      lanternMarkers[i].set(show ? "target" : null);
    }
    const q2Active = state.quests.q2 === "active";
    for (let i = 0; i < herbMarkers.length; i += 1) {
      const show = q2Active && !state.flags[`herb_${i}`];
      herbMarkers[i].set(show ? "target" : null);
    }
    const q4Active = state.quests.q4 === "active";
    for (let i = 0; i < brazierMarkers.length; i += 1) {
      const show = q4Active && !state.flags[`brazier_${i}`];
      brazierMarkers[i].set(show ? "target" : null);
    }
    const q5Active = state.quests.q5 === "active";
    for (let i = 0; i < teaMarkers.length; i += 1) {
      teaMarkers[i].set(q5Active && !state.flags[`the_${i}`] ? "target" : null);
    }
    const q6Active = state.quests.q6 === "active";
    for (let i = 0; i < chimeMarkers.length; i += 1) {
      chimeMarkers[i].set(q6Active && !state.flags[`chime_${i}`] ? "target" : null);
    }
    const q7Active = state.quests.q7 === "active";
    for (let i = 0; i < flowerMarkers.length; i += 1) {
      flowerMarkers[i].set(q7Active && !state.flags[`flower_${i}`] ? "target" : null);
    }
    const q8Active = state.quests.q8 === "active";
    for (let i = 0; i < mistMarkers.length; i += 1) {
      mistMarkers[i].set(q8Active && !state.flags[`mist_${i}`] ? "target" : null);
    }
    const q10Active = state.quests.q10 === "active";
    for (let i = 0; i < slanternMarkers.length; i += 1) {
      slanternMarkers[i].set(q10Active && !state.flags[`slantern_${i}`] ? "target" : null);
    }
    if (!state.flags.renardeau_tamed) {
      renardeauMarker.set(state.quests.q3 === "active" ? "target" : "familiar");
    } else {
      renardeauMarker.set(null);
    }
    hibouMarker.set(state.flags.hibou_tamed ? null : state.quests.q9 === "active" ? "target" : "familiar");
    // --- Nouvelle chaine (q11 a q16) : cibles de l'etape en cours ---
    const frostStep = state.quests.q11 === "active" && activeStepIndex("q11") === 1;
    for (let i = 0; i < frostMarkers.length; i += 1) {
      frostMarkers[i].set(frostStep && !state.flags[`frost_${i}`] ? "target" : null);
    }
    const mirrorStep = state.quests.q12 === "active" && activeStepIndex("q12") === 1;
    for (let i = 0; i < mirrorMarkers.length; i += 1) {
      mirrorMarkers[i].set(mirrorStep && !state.flags[`mirror_${i}`] ? "target" : null);
    }
    const skyAkatsuki = state.quests.q13 === "active" && activeStepIndex("q13") === 2;
    const skyYukimura = state.quests.q13 === "active" && activeStepIndex("q13") === 3;
    for (let i = 0; i < skyMarkers.length; i += 1) {
      const inAkatsuki = i >= 2 && i <= 4;
      const show = !state.flags[`skylantern_${i}`] && ((skyAkatsuki && inAkatsuki) || (skyYukimura && !inAkatsuki));
      skyMarkers[i].set(show ? "target" : null);
    }
    const drumYukimura = state.quests.q15 === "active" && activeStepIndex("q15") === 0;
    const drumAkatsuki = state.quests.q15 === "active" && activeStepIndex("q15") === 1;
    const drumSanctuaire = state.quests.q16 === "active" && activeStepIndex("q16") === 2;
    for (let i = 0; i < drumMarkers.length; i += 1) {
      const show =
        !state.flags[`drum_${i}`] &&
        ((drumYukimura && i <= 1) || (drumAkatsuki && i >= 2 && i <= 3) || (drumSanctuaire && i >= 4));
      drumMarkers[i].set(show ? "target" : null);
    }
    festivalLanternMarker.set(
      state.quests.q15 === "active" && activeStepIndex("q15") === 2 && !state.flags.festival_lantern ? "target" : null,
    );
    wishLanternMarker.set(
      state.quests.q16 === "active" && activeStepIndex("q16") === 3 && !state.flags.wish_lantern ? "target" : null,
    );
    const cacheGraine = state.quests.q12 === "active" && activeStepIndex("q12") === 3;
    const cacheTambour = state.quests.q14 === "active" && activeStepIndex("q14") === 3;
    for (let i = 0; i < cacheMarkers.length; i += 1) {
      const show = !state.flags[`cache_${i}`] && ((cacheGraine && i === 3) || (cacheTambour && i === 1));
      cacheMarkers[i].set(show ? "target" : null);
    }
  };

  const familiarPelageColor = (f: Familiar): string => {
    const def = FAMILIAR_SPECIES[f.species];
    return def.pelages[f.pelage % def.pelages.length].color;
  };

  const createFamiliarRuntime = (f: Familiar): FamiliarRuntime => {
    const color = familiarPelageColor(f);
    const anchorX = state ? state.player.x : 0;
    const anchorZ = state ? state.player.z : 6.5;
    let rig: CharacterRig;
    let fox: ReturnType<typeof buildFoxCubRig> | undefined;
    let owlFlight: ReturnType<typeof buildOwlFlightRig> | undefined;
    if (f.species === "renardeau") {
      fox = buildFoxCubRig({ fur: color, bell: state?.bellEquipped ?? false, scale: 0.72 });
      rig = fox;
    } else {
      // Le hibou suiveur vole (variante a ailes animees) ; le hibou sauvage perche garde son modele.
      owlFlight = buildOwlFlightRig({ scale: 0.82 });
      rig = owlFlight;
    }
    // Halo dore de la Benediction du Grand Renard (visible a partir du niveau 10).
    const halo = createGlowSprite(1.9);
    halo.material.color.set(GOLD);
    halo.position.set(0, 0.85, 0);
    halo.visible = false;
    rig.group.add(halo);
    // Apparition a cote du joueur, decalee pour ne pas superposer les familiers.
    const idx = familiarRuntimes.size;
    const angle = idx * 2.1 + 0.6;
    let sx = anchorX + Math.cos(angle) * 1.15;
    let sz = anchorZ + Math.sin(angle) * 0.95;
    if (!W.canStand(sx, sz, 0.26)) {
      sx = anchorX;
      sz = anchorZ;
    }
    const rt: FamiliarRuntime = {
      uid: f.uid,
      species: f.species,
      rig,
      halo,
      fox,
      owlFlight,
      x: sx,
      z: sz,
      facing: 0,
      hop: 0,
      targetDist: 0,
      targetX: sx,
      targetZ: sz,
      stepped: false,
    };
    scene.add(rig.group);
    rig.group.position.set(sx, W.groundHeight(sx, sz), sz);
    familiarRuntimes.set(f.uid, rt);
    return rt;
  };

  const syncFamiliars = () => {
    if (!state) return;
    const active = activeFamiliars(state);
    const activeUids = new Set(active.map((f) => f.uid));
    for (const [uid, rt] of [...familiarRuntimes]) {
      if (!activeUids.has(uid)) {
        scene.remove(rt.rig.group);
        familiarRuntimes.delete(uid);
      }
    }
    for (const f of active) {
      let rt = familiarRuntimes.get(f.uid);
      if (!rt) rt = createFamiliarRuntime(f);
      rt.halo.visible = hasTalent(state, "benediction");
      if (rt.fox) {
        rt.fox.setFur(familiarPelageColor(f));
        rt.fox.setBell(state.bellEquipped && state.bellOwned);
      }
    }
  };

  const refreshAll = () => {
    ui.refresh();
    syncMarkers();
    syncFamiliars();
  };

  /** Empreinte de l'etat a sauvegarder : tout sauf le temps de jeu, qui s'incremente a chaque image. */
  const snapshotOfState = (s: GameState): string => {
    const copy: Record<string, unknown> = { ...s };
    delete copy.playtime;
    return JSON.stringify(copy);
  };

  /**
   * Sauvegarde conditionnelle : rien n'est ecrit si l'etat n'a pas change depuis
   * la derniere sauvegarde (position, inventaire, quetes, familiers, kobans, XP...).
   * `force` n'est utilise que par le bouton « Sauvegarder » du menu Parametres.
   */
  const save = (force = false): boolean => {
    if (!state || resetting) return false;
    const snapshot = snapshotOfState(state);
    if (!force && snapshot === lastSavedSnapshot) return false;
    if (!saveGame(state)) return false;
    lastSavedSnapshot = snapshot;
    lastSavedAt = Date.now();
    lastSaveKind = force ? "manual" : "auto";
    saveWrites += 1;
    ui.saveStatusChanged();
    return true;
  };

  // --- Portee de vue : exploration et zones revelees ---
  /** Vrai si (x, z) est a portee de vue du personnage (ce qui s'y trouve est affiche en direct). */
  const isInView = (x: number, z: number): boolean => {
    if (!state) return false;
    const dx = x - state.player.x;
    const dz = z - state.player.z;
    return dx * dx + dz * dz <= VIEW_RADIUS * VIEW_RADIUS;
  };

  /** Revele une zone connue (parchemin, replique de PNJ) et la memorise dans la sauvegarde. */
  const revealZone = (id: RevealZoneId): boolean => {
    if (!state) return false;
    const zone = REVEAL_ZONES[id];
    if (state.flags[zone.flag]) return false;
    state.flags[zone.flag] = 1;
    viewMask.reveal(id);
    mapView.invalidate();
    return true;
  };

  const readParchment = () => {
    if (!state) return;
    if (!state.flags.parchemin_lu) {
      state.flags.parchemin_lu = 1;
      const revealed = revealZone("clairiere");
      ui.banner(
        "Parchemin du Grand Renard",
        revealed
          ? "Le croquis révèle la clairière du renardeau, au fond du bois, à gauche après le carrefour."
          : "Ce croquis indique la clairière du renardeau, au fond du bois.",
        5200,
      );
      refreshAll();
      save();
    } else {
      ui.toast("Le croquis indique la clairière du renardeau, au fond du bois, à gauche après le carrefour.");
    }
  };

  const notifyReadyQuests = (ready: QuestId[]) => {
    for (const id of ready) {
      const def = QUESTS[id];
      ui.toast(`Objectif terminé : « ${def.title} » — retournez voir ${def.giverName}.`);
    }
  };

  // --- Actions de jeu ---
  const gatherHerb = (i: number) => {
    if (!state || state.flags[`herb_${i}`]) return;
    state.flags[`herb_${i}`] = 1;
    const bonus = hasTalent(state, "recolte") ? 1 : 0;
    addItem(state, "herbe", 1 + bonus);
    herbRigs[i].setAvailable(false);
    ui.toast(`+${1 + bonus} Herbe-lune`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const gatherBerries = (i: number) => {
    if (!state) return;
    const left = state.flags[`bush_${i}`] ?? 0;
    if (left <= 0) return;
    const taken = Math.min(2, left);
    state.flags[`bush_${i}`] = left - taken;
    addItem(state, "baie", taken);
    bushRigs[i].setBerries(left - taken);
    ui.toast(`+${taken} Baie(s) de renard`);
    refreshAll();
    save();
  };

  const offerBerry = (species: "renardeau" | "hibou") => {
    if (!state) return;
    const def = FAMILIAR_SPECIES[species];
    if (state.flags[`${species}_tamed`]) return;
    const key = `baies_${species}`;
    const offered = state.flags[key] ?? 0;
    if (offered >= def.foodNeeded) return;
    if (itemCount(state, def.food) <= 0) {
      ui.toast("Il vous faut une Baie de renard : cueillez-en sur les buissons du bois ou achetez-en chez Kenta.");
      return;
    }
    removeItem(state, def.food, 1);
    state.flags[key] = offered + 1;
    const now = state.flags[key];
    const wildRig = species === "renardeau" ? renardeauRig : hibouRig;
    wildRig.update(0.01, true, 1.6);
    if (now >= def.foodNeeded) {
      addFamiliar(state, species);
      wildRig.group.visible = false;
      if (species === "renardeau") {
        ui.banner("Nouveau familier !", "Le Renardeau des brumes vous suit désormais. Utilisez le bouton Familier (R).");
      } else {
        ui.banner("Nouveau familier !", "Le Hibou-lanterne vous accompagne à son tour.");
      }
      notifyReadyQuests(refreshQuests(state));
    } else {
      ui.toast(`Le ${def.shortName} grignote la baie… (${now}/${def.foodNeeded})`);
    }
    refreshAll();
    save();
  };

  const lightLanternNow = (i: number) => {
    if (!state || state.flags[`lantern_${i}`]) return;
    state.flags[`lantern_${i}`] = 1;
    setLanternLit(i, true);
    ui.toast(`Lanternes rallumées : ${Math.min(LANTERNS_TOTAL, countFlagLocal("lantern", LANTERNS_TOTAL))}/${LANTERNS_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const countFlagLocal = (prefix: string, total: number): number => {
    if (!state) return 0;
    let n = 0;
    for (let i = 0; i < total; i += 1) if (state.flags[`${prefix}_${i}`]) n += 1;
    return n;
  };

  const lightBrazierNow = (i: number) => {
    if (!state || state.flags[`brazier_${i}`]) return;
    state.flags[`brazier_${i}`] = 1;
    brazierRigs[i].setLit(true);
    ui.toast(`Braseros éveillés : ${Math.min(BRAZIERS_TOTAL, countFlagLocal("brazier", BRAZIERS_TOTAL))}/${BRAZIERS_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const gatherTea = (i: number) => {
    if (!state || state.flags[`the_${i}`]) return;
    state.flags[`the_${i}`] = 1;
    const bonus = hasTalent(state, "recolte") ? 1 : 0;
    addItem(state, "the", 1 + bonus);
    teaRigs[i].setAvailable(false);
    ui.toast(`+${1 + bonus} Feuille de thé (${Math.min(TEA_TOTAL, countFlagLocal("the", TEA_TOTAL))}/${TEA_TOTAL})`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const lightSourceLanternNow = (i: number) => {
    if (!state || state.flags[`slantern_${i}`]) return;
    state.flags[`slantern_${i}`] = 1;
    slanternRigs[i].setLit(true);
    ui.toast(
      `Lanternes des sources rallumées : ${Math.min(SOURCE_LANTERNS_TOTAL, countFlagLocal("slantern", SOURCE_LANTERNS_TOTAL))}/${SOURCE_LANTERNS_TOTAL}`,
    );
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const ringChimeNow = (i: number) => {
    if (!state || state.flags[`chime_${i}`]) return;
    state.flags[`chime_${i}`] = 1;
    chimeRigs[i].setRung(true);
    ui.toast(`Carillons chantants : ${Math.min(CHIMES_TOTAL, countFlagLocal("chime", CHIMES_TOTAL))}/${CHIMES_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const bloomFlowerNow = (i: number) => {
    if (!state || state.flags[`flower_${i}`]) return;
    state.flags[`flower_${i}`] = 1;
    flowerRigs[i].setBloomed(true);
    ui.toast(`Fleurs de lune écloses : ${Math.min(FLOWERS_TOTAL, countFlagLocal("flower", FLOWERS_TOTAL))}/${FLOWERS_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const clearMistNow = (i: number) => {
    if (!state || state.flags[`mist_${i}`]) return;
    state.flags[`mist_${i}`] = 1;
    mistRigs[i].setCleared(true);
    ui.toast(`Nappes de brume dissipées : ${Math.min(MISTS_TOTAL, countFlagLocal("mist", MISTS_TOTAL))}/${MISTS_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  // --- Nouvelle chaine : cristaux de givre, miroirs d'aurore, lanternes celestes, tambours, cachettes ---

  const bloomFrostNow = (i: number) => {
    if (!state || state.flags[`frost_${i}`]) return;
    state.flags[`frost_${i}`] = 1;
    frostRigs[i].setLit(true);
    const bonus = hasTalent(state, "recolte") ? 1 : 0;
    addItem(state, "cristal", 1 + bonus);
    ui.toast(
      `Cristaux de givre glacés : ${Math.min(FROST_TOTAL, countFlagLocal("frost", FROST_TOTAL))}/${FROST_TOTAL} · +${1 + bonus} Cristal de givre`,
    );
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const awakeMirrorNow = (i: number) => {
    if (!state || state.flags[`mirror_${i}`]) return;
    state.flags[`mirror_${i}`] = 1;
    mirrorRigs[i].setLit(true);
    ui.toast(`Miroirs d'aurore réveillés : ${Math.min(MIRROR_TOTAL, countFlagLocal("mirror", MIRROR_TOTAL))}/${MIRROR_TOTAL}`);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const lightSkyLanternNow = (i: number) => {
    if (!state || state.flags[`skylantern_${i}`]) return;
    state.flags[`skylantern_${i}`] = 1;
    skyRigs[i].setLit(true);
    ui.toast(
      `Lanternes célestes allumées : ${Math.min(SKY_LANTERNS_TOTAL, countFlagLocal("skylantern", SKY_LANTERNS_TOTAL))}/${SKY_LANTERNS_TOTAL}`,
    );
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const beatDrumNow = (i: number) => {
    if (!state || state.flags[`drum_${i}`]) return;
    state.flags[`drum_${i}`] = 1;
    drumRigs[i].setLit(true);
    ui.toast(
      `Tambours en fête : ${Math.min(FESTIVAL_DRUMS_TOTAL, countFlagLocal("drum", FESTIVAL_DRUMS_TOTAL))}/${FESTIVAL_DRUMS_TOTAL}`,
    );
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const lightFestivalLanternNow = () => {
    if (!state || state.flags.festival_lantern) return;
    if (!removeItem(state, "lanterne_fete", 1)) return;
    state.flags.festival_lantern = 1;
    festivalLanternRig.setLit(true);
    ui.toast("La grande lanterne de la fête brille sur la place !");
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  const lightWishLanternNow = () => {
    if (!state || state.flags.wish_lantern) return;
    state.flags.wish_lantern = 1;
    wishLanternRig.setLit(true);
    ui.toast("La lanterne du vœu s'allume près du sanctuaire.");
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  /** Fouille une cachette (Flair du familier, niveau 3) : recompense propre a chaque cachette. */
  const digCache = (i: number) => {
    if (!state) return;
    const def = W.CACHES[i];
    if (!def || state.flags[`cache_${i}`]) return;
    if (!hasTalent(state, "flair")) {
      ui.toast("Le Flair du familier s'éveille au niveau 3 : votre familier pourra alors renifler les cachettes.");
      return;
    }
    if (activeFamiliars(state).length === 0) {
      ui.toast("Il vous faut un familier actif pour fouiller une cachette.");
      return;
    }
    state.flags[`cache_${i}`] = 1;
    cacheRigs[i].setDug(true);
    const bonus = hasTalent(state, "grand_flair") ? 1 : 0;
    let msg = "Cachette fouillée : ";
    if (def.reward === "tambour") {
      addItem(state, "tambour", 1);
      msg += "le Tambour d'or !";
    } else if (def.reward === "cristal") {
      addItem(state, "cristal", 1 + bonus);
      msg += `+${1 + bonus} Cristal de givre`;
    } else if (def.reward === "graine") {
      addItem(state, "graine", 1);
      msg += "une Graine d'aurore !";
    } else {
      addItem(state, "baie", 2 + bonus);
      msg += `+${2 + bonus} Baies de renard`;
    }
    ui.toast(msg);
    notifyReadyQuests(refreshQuests(state));
    refreshAll();
    save();
  };

  // --- Orbes des sorts (Feu-follet, Souffle, Lueur) ---
  const orbs: Orb[] = [];
  const orbGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const orbMats = new Map<string, THREE.MeshBasicMaterial>();
  const orbMatFor = (color: string): THREE.MeshBasicMaterial => {
    let mat = orbMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      orbMats.set(color, mat);
    }
    return mat;
  };
  const spawnOrb = (
    from: THREE.Vector3,
    to: THREE.Vector3,
    dur: number,
    color: string,
    glowScale: number,
    delay: number,
    onArrive: () => void,
  ) => {
    const mesh = new THREE.Mesh(orbGeo, orbMatFor(color));
    mesh.position.copy(from);
    mesh.visible = delay <= 0;
    const glow = createGlowSprite(glowScale);
    glow.material.color.set(color);
    mesh.add(glow);
    scene.add(mesh);
    orbs.push({ mesh, glow, from: from.clone(), to: to.clone(), t: 0, dur, delay, glowBase: glowScale, onArrive });
  };

  const spellTargetFor = (spell: SpellId, range: number): SpellTarget | null => {
    if (!state) return null;
    const px = state.player.x;
    const pz = state.player.z;
    let best: SpellTarget | null = null;
    let bestDist = range;
    for (const t of spellTargets) {
      if (t.spell !== spell || !t.active()) continue;
      const d = Math.hypot(t.x - px, t.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  };

  const spellQuestActive = (spell: SpellId): boolean => {
    if (!state) return false;
    if (spell === "feu") return state.quests.q1 === "active" || state.quests.q10 === "active";
    if (spell === "souffle") return state.quests.q6 === "active" || state.quests.q8 === "active";
    if (spell === "lueur") return state.quests.q7 === "active";
    if (spell === "givre") return state.quests.q11 === "active" && activeStepIndex("q11") === 1;
    if (spell === "eclat") return state.quests.q12 === "active" && activeStepIndex("q12") === 1;
    if (spell === "aurore") {
      return (
        (state.quests.q13 === "active" && (activeStepIndex("q13") === 2 || activeStepIndex("q13") === 3)) ||
        (state.quests.q15 === "active" && activeStepIndex("q15") === 2) ||
        (state.quests.q16 === "active" && activeStepIndex("q16") === 3)
      );
    }
    return (
      (state.quests.q15 === "active" && (activeStepIndex("q15") === 0 || activeStepIndex("q15") === 1)) ||
      (state.quests.q16 === "active" && activeStepIndex("q16") === 2)
    );
  };

  /** Recharge d'un sort : reduite d'un quart par la Benediction du Grand Renard (niveau 10). */
  const spellCooldownDuration = (): number =>
    SPELL_COOLDOWN * (state && hasTalent(state, "benediction") ? BENEDICTION_RECHARGE : 1);

  const lockedSpellToast = (spell: SpellId) => {
    const info = SPELL_INFO[spell];
    ui.toast(`Sort « ${info.name} » verrouillé : il se débloque au niveau ${SPELL_UNLOCK[spell]}.`);
  };

  const castSpellOnTarget = (target: SpellTarget | undefined) => {
    if (!state || !playerRig || !target) return;
    if (mode !== "playing" || ui.anyOverlayOpen()) return;
    if (!hasSpell(state, target.spell)) {
      lockedSpellToast(target.spell);
      return;
    }
    if (spellCooldowns[target.spell] > 0 || !target.active()) return;
    spellCooldowns[target.spell] = spellCooldownDuration();
    const from = new THREE.Vector3(state.player.x, W.groundHeight(state.player.x, state.player.z) + 1.3, state.player.z);
    const to = new THREE.Vector3(target.x, target.y, target.z);
    const dur = Math.max(0.18, Math.hypot(to.x - from.x, to.z - from.z) / 13);
    const color = SPELL_ORB_COLOR[target.spell];
    if (target.spell === "souffle" || target.spell === "melodie") {
      // Trois orbes rapprochees : le souffle ou la melodie arrivent par vagues.
      spawnOrb(from, to, dur, color, 1.55, 0, () => undefined);
      spawnOrb(from, to, dur, color, 1.55, 0.08, () => undefined);
      spawnOrb(from, to, dur, color, 1.55, 0.16, () => target.apply());
    } else {
      spawnOrb(from, to, dur, color, 1.35, 0, () => target.apply());
    }
    refreshAll();
  };

  const castSpell = (spell: SpellId = "feu") => {
    if (!state || mode !== "playing" || ui.anyOverlayOpen()) return;
    if (!hasSpell(state, spell)) {
      lockedSpellToast(spell);
      return;
    }
    if (spellCooldowns[spell] > 0) return;
    const target = spellTargetFor(spell, SPELL_RANGE);
    if (target) {
      castSpellOnTarget(target);
      return;
    }
    // Effet libre pour le plaisir (aucune cible a portee) : pas de message sauf quete en cours.
    spellCooldowns[spell] = spellCooldownDuration();
    const from = new THREE.Vector3(state.player.x, W.groundHeight(state.player.x, state.player.z) + 1.2, state.player.z);
    const dirX = Math.sin(playerFacing);
    const dirZ = Math.cos(playerFacing);
    const to = new THREE.Vector3(from.x + dirX * 3.2, 1.1, from.z + dirZ * 3.2);
    const color = SPELL_ORB_COLOR[spell];
    if (spell === "souffle" || spell === "melodie") {
      spawnOrb(from, to, 0.42, color, 1.45, 0, () => undefined);
      spawnOrb(from, to, 0.42, color, 1.45, 0.08, () => undefined);
      spawnOrb(from, to, 0.42, color, 1.45, 0.16, () => undefined);
    } else {
      spawnOrb(from, to, 0.42, color, 1.35, 0, () => undefined);
    }
    if (spellQuestActive(spell)) ui.toast(SPELL_HINT[spell]);
    refreshAll();
  };

  /** Etat des boutons de sorts : disponible et cible a portee. */
  const spellStates = (): Record<SpellId, { ready: boolean; target: boolean }> => {
    const out = {} as Record<SpellId, { ready: boolean; target: boolean }>;
    for (const id of SPELL_IDS) {
      const unlocked = state !== null && hasSpell(state, id);
      out[id] = { ready: unlocked && spellCooldowns[id] <= 0, target: unlocked && spellTargetFor(id, SPELL_RANGE) !== null };
    }
    return out;
  };

  const nearestUnlitBrazier = (range: number): number => {
    if (!state) return -1;
    const px = state.player.x;
    const pz = state.player.z;
    let best = -1;
    let bestDist = range;
    W.BRAZIERS.forEach((pos, i) => {
      if (state!.flags[`brazier_${i}`]) return;
      const d = Math.hypot(pos.x - px, pos.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  };

  const familiarCooldownDuration = (): number => {
    if (!state) return FAMILIAR_COOLDOWN;
    let cd = state.bellEquipped && state.bellOwned ? FAMILIAR_COOLDOWN_BELL : FAMILIAR_COOLDOWN;
    if (hasTalent(state, "elan")) cd *= ELAN_RECHARGE;
    if (hasTalent(state, "benediction")) cd *= BENEDICTION_RECHARGE;
    return cd;
  };

  /** Cachette non fouillee la plus proche a portee du Flair (ou -1). */
  const nearestDiggableCache = (range: number): number => {
    if (!state) return -1;
    const px = state.player.x;
    const pz = state.player.z;
    let best = -1;
    let bestDist = range;
    for (let i = 0; i < W.CACHES.length; i += 1) {
      if (state.flags[`cache_${i}`]) continue;
      const d = Math.hypot(W.CACHES[i].x - px, W.CACHES[i].z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  const familiarCacheRange = (): number =>
    FAMILIAR_CACHE_RANGE + (state && hasTalent(state, "grand_flair") ? FAMILIAR_CACHE_RANGE_BONUS : 0);

  const castFamiliarAtBrazier = (i: number) => {
    if (!state || !playerRig) return;
    if (state.flags[`brazier_${i}`]) return;
    const active = activeFamiliars(state);
    if (active.length === 0) {
      ui.toast("Il vous faut un familier actif pour éveiller ce brasero.");
      return;
    }
    if (familiarCooldown > 0) return;
    const rt = familiarRuntimes.get(active[0].uid);
    if (!rt) return;
    famCooldownMax = familiarCooldownDuration();
    familiarCooldown = famCooldownMax;
    const pos = W.BRAZIERS[i];
    // Le feu-follet part du familier : au-dessus de sa tete si c'est le hibou (en vol ou pose).
    const from = new THREE.Vector3(rt.x, rt.rig.group.position.y + (rt.owlFlight ? 0.45 : 0.7), rt.z);
    const to = new THREE.Vector3(pos.x, W.SANCTUARY_PLATFORM.height + 1.4, pos.z);
    const dur = Math.max(0.22, Math.hypot(to.x - from.x, to.z - from.z) / 12);
    rt.hop = 0.5;
    spawnOrb(from, to, dur, SPELL_ORB_COLOR.feu, 1.35, 0, () => lightBrazierNow(i));
    refreshAll();
  };

  const familiarAbility = () => {
    if (!state || mode !== "playing" || ui.anyOverlayOpen()) return;
    const active = activeFamiliars(state);
    if (active.length === 0) {
      ui.toast("Aucun familier actif : apprivoisez le renardeau dans le Bois du Grand Renard.");
      return;
    }
    if (familiarCooldown > 0) return;
    const target = nearestUnlitBrazier(FAMILIAR_RANGE);
    if (target >= 0) {
      castFamiliarAtBrazier(target);
      return;
    }
    // Flair du familier (niveau 3) : renifle et fouille la cachette la plus proche.
    if (hasTalent(state, "flair")) {
      const cache = nearestDiggableCache(familiarCacheRange());
      if (cache >= 0) {
        const rt = familiarRuntimes.get(active[0].uid);
        if (rt) {
          famCooldownMax = familiarCooldownDuration();
          familiarCooldown = famCooldownMax;
          const pos = W.CACHES[cache];
          const from = new THREE.Vector3(rt.x, rt.rig.group.position.y + (rt.owlFlight ? 0.45 : 0.7), rt.z);
          const to = new THREE.Vector3(pos.x, 0.5, pos.z);
          const dur = Math.max(0.22, Math.hypot(to.x - from.x, to.z - from.z) / 12);
          rt.hop = 0.5;
          spawnOrb(from, to, dur, SPELL_ORB_COLOR.feu, 1.2, 0, () => digCache(cache));
          refreshAll();
          return;
        }
      }
    }
    const rt = familiarRuntimes.get(active[0].uid);
    if (rt) rt.hop = 0.5;
    if (state.quests.q4 === "active") {
      ui.toast("Approchez-vous d'un brasero éteint du sanctuaire.");
    } else if (hasTalent(state, "flair") && nearestDiggableCache(familiarCacheRange() + 4) >= 0) {
      ui.toast("Une piste ? Approchez-vous encore de la cachette pour que le familier la renifle.");
    } else {
      ui.toast("Votre familier pétille de joie !");
    }
  };

  // --- Interactions ---
  const findApproach = (t: { x: number; z: number }, range: number): { x: number; z: number } | null => {
    if (!state) return null;
    const baseAng = Math.atan2(state.player.z - t.z, state.player.x - t.x);
    for (let d = range * 0.55; d <= range + 1.4; d += 0.35) {
      for (let k = 0; k < 16; k += 1) {
        const ang = baseAng + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
        const px = t.x + Math.cos(ang) * d;
        const pz = t.z + Math.sin(ang) * d;
        if (W.canStand(px, pz, 0.36)) return { x: px, z: pz };
      }
    }
    return null;
  };

  const interactWith = (it: Interactable) => {
    if (!state || !it.active()) return;
    pendingInteract = null;
    clearMoveTarget();
    it.act();
  };

  const nearestWithinRange = (): Interactable | null => {
    if (!state) return null;
    let best: Interactable | null = null;
    let bestDist = Infinity;
    for (const it of interactables) {
      if (!it.active()) continue;
      const d = Math.hypot(it.x - state.player.x, it.z - state.player.z);
      if (d <= it.range && d < bestDist) {
        bestDist = d;
        best = it;
      }
    }
    return best;
  };

  const doInteract = () => {
    if (!state || mode !== "playing" || ui.anyOverlayOpen()) return;
    const it = nearestWithinRange();
    if (it) interactWith(it);
    else if (pendingInteract) {
      const target = interactableById.get(pendingInteract);
      if (target) interactWith(target);
    }
  };

  const handleTap = (clientX: number, clientY: number) => {
    if (mode !== "playing" || !state || ui.anyOverlayOpen()) return;

    // 0. Carte illustree : un appui court (sans glisse) envoie le personnage a cet endroit.
    //    La vue revient en jeu et la camera le suit pendant la marche.
    if (inMapMode()) {
      const world = mapView.screenToWorld(clientX, clientY);
      const spot = W.nearestWalkable(world.x, world.z, 0.36, 3.2);
      if (!spot) return;
      mapView.resetPan();
      cameraRig.resetPan();
      cameraRig.setZoom(lastGameZoom);
      pendingInteract = null;
      if (Math.hypot(spot.x - state.player.x, spot.z - state.player.z) < 0.2) {
        clearMoveTarget();
        return;
      }
      // Trajet lointain : chemin calcule qui contourne batiments, rochers et berges et
      // passe par le pont. Sans chemin, le personnage va au point atteignable le plus proche.
      const route = findPath(state.player.x, state.player.z, spot.x, spot.z);
      const points = route ? route.points : [{ x: spot.x, z: spot.z }];
      const goal = points[points.length - 1];
      moveTarget = { x: goal.x, z: goal.z };
      movePath = points.length > 1 ? points : null;
      pathIndex = 0;
      destMarker.set("target");
      destMarker.sprite.position.set(goal.x, 1.1, goal.z);
      return;
    }

    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, cameraRig.camera);

    // 1. Objet interactif ? (seulement ce qui est a portee de vue)
    const roots: THREE.Object3D[] = [];
    for (const it of interactables) {
      if (it.active() && it.root && isInView(it.x, it.z)) roots.push(it.root);
    }
    const hits = raycaster.intersectObjects(roots, true);
    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node && !node.userData.interactId) node = node.parent;
      if (node) {
        const it = interactableById.get(node.userData.interactId as string);
        if (!it || !it.active()) continue;
        const dist = Math.hypot(it.x - state.player.x, it.z - state.player.z);
        if (dist <= it.range) {
          interactWith(it);
          return;
        }
        const spot = findApproach(it, it.range);
        if (spot) {
          moveTarget = spot;
          movePath = null;
          pathIndex = 0;
          pendingInteract = it.id;
          destMarker.set("target");
          destMarker.sprite.position.set(spot.x, 1.2, spot.z);
          // Le personnage part marcher : la vue se recentre sur lui et le suit.
          recenterView();
        }
        return;
      }
    }

    // 2. Deplacement au sol (destination bornee a la portee de vue du personnage)
    raycaster.ray.intersectPlane(groundPlane, tmpPoint);
    if (!tmpPoint) return;
    let tx = tmpPoint.x;
    let tz = tmpPoint.z;
    const tapDx = tx - state.player.x;
    const tapDz = tz - state.player.z;
    const tapDist = Math.hypot(tapDx, tapDz);
    const maxTap = VIEW_RADIUS - 1.5;
    if (tapDist > maxTap) {
      tx = state.player.x + (tapDx / tapDist) * maxTap;
      tz = state.player.z + (tapDz / tapDist) * maxTap;
    }
    const spot = W.nearestWalkable(tx, tz, 0.36, 3.2);
    pendingInteract = null;
    if (!spot) {
      destMarker.set(null);
      return;
    }
    moveTarget = spot;
    // Deplacement dans la vue de jeu : ligne droite, comme avant (pas de chemin calcule).
    movePath = null;
    pathIndex = 0;
    destMarker.set("target");
    destMarker.sprite.position.set(spot.x, 1.1, spot.z);
    if (Math.hypot(spot.x - state.player.x, spot.z - state.player.z) < 0.2) {
      moveTarget = null;
    } else {
      // Le personnage part marcher : la vue se recentre sur lui et le suit.
      recenterView();
    }
  };

  // --- Dialogues ---
  const openDialogForNpc = (npcId: string) => {
    if (!state) return;
    dialogNpcId = npcId;
    dialogNode = buildDialog(npcId, state);
    ui.openDialog(dialogNode);
  };

  const showDialogNode = (node: DialogNode) => {
    dialogNode = node;
    ui.openDialog(node);
    refreshAll();
  };

  const closeCurrentDialog = () => {
    ui.closeDialog();
    dialogNode = null;
    refreshAll();
  };

  const handleDialogOption = (index: number) => {
    if (!state || !dialogNode || !dialogNpcId) return;
    const option = dialogNode.options[index];
    if (!option) return;
    const action = option.action;

    if (action) {
      switch (action.type) {
        case "accept": {
          if (acceptQuest(state, action.quest)) {
            const def = QUESTS[action.quest];
            ui.toast(`Quête acceptée : « ${def.title} »`);
            if (def.gives && def.gives.length) {
              const gifts = def.gives.map((g) => `${g.count} ${ITEMS[g.id].name}`).join(", ");
              window.setTimeout(() => ui.toast(`Reçu : ${gifts}.`), 700);
            }
            if (action.quest === "q11" && revealZone("yukimura")) {
              ui.banner(
                "Zone révélée",
                "Yukimura, le village sous la neige, sort de la brume au nord des sources du Grand Renard.",
                4600,
              );
            }
            if (action.quest === "q12" && revealZone("akatsuki")) {
              ui.banner(
                "Zone révélée",
                "Akatsuki, le village des lanternes, sort de la brume à l'est de la colline aux carillons.",
                4600,
              );
            }
            refreshAll();
            save();
          }
          break;
        }
        case "story": {
          if (storyAdvance(state, action.quest, action.step)) {
            const def = QUESTS[action.quest];
            refreshAll();
            save();
            const cur = currentQuestStep(state, action.quest);
            if (cur && !cur.step.npc) {
              // Etape robotique franchie (recolte, retour, etc.) : on dit quoi faire ensuite.
              ui.toast(`Étape accomplie : « ${def.title} »`);
            }
            notifyReadyQuests(refreshQuests(state));
          }
          break;
        }
        case "turnin": {
          const reward = finishQuest(state, action.quest);
          if (reward) {
            const def = QUESTS[action.quest];
            const bonus = reward.items.length ? ` · +${reward.items.map((it) => `${it.count} ${ITEMS[it.id].name}`).join(", ")}` : "";
            ui.banner("Quête terminée !", `« ${def.title} » · +${reward.kobans} kobans · +${reward.xp} XP${bonus}`, 4200);
            if (reward.leveledUp) {
              const lines = reward.newUnlocks.map((p) => `${p.glyph} ${p.name} — ${p.desc}`);
              const detail = lines.length
                ? lines.join(" · ")
                : `Vous atteignez le niveau ${reward.newLevel}.`;
              window.setTimeout(
                () => ui.banner(`Niveau ${reward.newLevel} atteint !`, detail, 6200),
                4600,
              );
            }
            for (const opened of reward.openedQuests) {
              const qdef = QUESTS[opened];
              window.setTimeout(() => ui.toast(`Nouvelle quête disponible : « ${qdef.title} »${qdef.giverName ? ` (${qdef.giverName})` : ""}`), 900);
            }
            if (action.quest === "q4") {
              window.setTimeout(
                () =>
                  ui.banner(
                    "Le sanctuaire est éveillé !",
                    "De nouvelles routes s'ouvrent : le verger à l'ouest, le bocage à l'est, la colline aux carillons et les sources du Grand Renard.",
                    5600,
                  ),
                4600,
              );
            }
            if (action.quest === "q12") {
              window.setTimeout(
                () =>
                  ui.banner(
                    "Le sablier a parlé",
                    "Le sable de givre indique le chemin d'Akatsuki, à l'est de la colline aux carillons.",
                    5200,
                  ),
                4600,
              );
            }
            if (QUEST_ORDER.every((id) => state!.quests[id] === "done")) {
              window.setTimeout(
                () =>
                  ui.banner(
                    "Aventure terminée !",
                    "Toutes les quêtes de Vicus Kitsune, de Yukimura et d'Akatsuki sont accomplies. Vous pouvez continuer à explorer librement.",
                    5600,
                  ),
                4600,
              );
            }
            refreshAll();
            save();
          }
          break;
        }
        case "reveal": {
          if (revealZone(action.zone)) {
            const zone = REVEAL_ZONES[action.zone];
            const name = zone.name.charAt(0).toUpperCase() + zone.name.slice(1);
            ui.banner("Zone révélée", `${name} sort de la brume.`, 4200);
            refreshAll();
            save();
          }
          break;
        }
        case "forge_bell": {
          if (state.bellOwned) {
            ui.toast("Vous avez déjà un collier à grelot.");
          } else if (itemCount(state, "baie") < 2) {
            ui.toast("Il vous faut 2 baies de renard pour forger un collier à grelot.");
          } else {
            removeItem(state, "baie", 2);
            state.bellOwned = true;
            state.bellEquipped = true;
            ui.banner("Collier à grelot forgé !", "Tetsu l'a fixé sur votre familier : son pouvoir se recharge plus vite.", 4200);
            refreshAll();
            save();
          }
          break;
        }
        case "open_shop":
        case "open_animalerie": {
          // Le panneau remplace le dialogue : on ferme proprement (sinon un dialogue
          // reste affiche sous le panneau sans gestionnaire actif).
          const kind = action.type === "open_shop" ? "shop" : "animalerie";
          if (action.type === "open_shop") {
            clearTrial();
            currentShop = action.shop ?? "kenta";
          }
          ui.closeDialog();
          dialogNode = null;
          dialogNpcId = null;
          ui.openPanel(kind);
          refreshAll();
          return;
        }
        case "close":
          closeCurrentDialog();
          return;
      }
    }

    if (option.next) {
      showDialogNode({ ...option.next, speakerId: dialogNpcId });
    } else {
      closeCurrentDialog();
    }
  };

  // --- Boutique / animalerie ---
  const buyItem = (kind: "baie" | "grelot") => {
    if (!state) return;
    if (kind === "baie") {
      if (state.kobans < SHOP_BAIE_PRICE) return;
      state.kobans -= SHOP_BAIE_PRICE;
      addItem(state, "baie", 1);
      ui.toast("+1 Baie de renard");
    } else if (kind === "grelot") {
      if (state.bellOwned || state.kobans < SHOP_BELL_PRICE) return;
      state.kobans -= SHOP_BELL_PRICE;
      state.bellOwned = true;
      state.bellEquipped = true;
      ui.toast("Collier à grelot acheté : équipé sur votre familier.");
    }
    refreshAll();
    save();
  };

  // --- Vetements : essayage avant achat, achat, garde-robe ---
  const getShop = (): ShopId => currentShop;
  const getTrial = (): ClothingId | null => trialId;

  /** Apparence montree en jeu et dans les portraits : tenue portee + essai en cours. */
  const effectiveCharacter = (): CharacterInfo | null => {
    if (!state) return null;
    if (!trialId) return state.character;
    return applyLookToCharacter(state.character, withClothing(lookOfCharacter(state.character), trialId));
  };

  const rebuildPlayerRig = () => {
    if (!state) return;
    const char = effectiveCharacter();
    if (!char) return;
    if (playerRig) scene.remove(playerRig.group);
    playerRig = buildPlayerRig(char);
    playerRig.group.position.set(state.player.x, W.groundHeight(state.player.x, state.player.z), state.player.z);
    playerRig.group.rotation.y = playerFacing;
    scene.add(playerRig.group);
  };

  const clearTrial = () => {
    if (trialId === null) return;
    trialId = null;
    rebuildPlayerRig();
  };

  const tryClothing = (id: ClothingId) => {
    if (!state || ownsClothing(state, id)) return;
    const def = CLOTHING[id];
    if (state.level < def.minLevel) {
      ui.toast(`${def.name} : niveau ${def.minLevel} requis pour l'essayer.`);
      return;
    }
    trialId = trialId === id ? null : id;
    rebuildPlayerRig();
    refreshAll();
  };

  const stopTrial = () => {
    if (trialId === null) return;
    clearTrial();
    refreshAll();
  };

  const buyClothingNow = (id: ClothingId) => {
    if (!state) return;
    const def = CLOTHING[id];
    if (ownsClothing(state, id)) return;
    if (state.level < def.minLevel) {
      ui.toast(`Niveau ${def.minLevel} requis pour acheter « ${def.name} ».`);
      return;
    }
    if (state.kobans < def.price) {
      ui.toast(`Il manque ${def.price - state.kobans} koban(s) pour « ${def.name} ».`);
      return;
    }
    if (buyClothingState(state, id)) {
      // L'essai se termine par le port du vetement achete ; la garde-robe permet d'en changer.
      trialId = null;
      equipClothingState(state, id);
      rebuildPlayerRig();
      ui.toast(`Acheté et porté : ${def.name} (${def.price} kobans).`);
      refreshAll();
      save();
    }
  };

  const equipClothingNow = (id: ClothingId) => {
    if (!state) return;
    if (!equipClothingState(state, id)) return;
    if (trialId === id) trialId = null;
    rebuildPlayerRig();
    ui.toast(`${CLOTHING[id].name} porté.`);
    refreshAll();
    save();
  };

  const restoreOriginLookNow = () => {
    if (!state) return;
    restoreOriginLookState(state);
    trialId = null;
    rebuildPlayerRig();
    ui.toast("Tenue d'origine portée.");
    refreshAll();
    save();
  };

  /** Quitter la boutique (ou changer de panneau) annule l'essai en cours. */
  const panelChanged = (kind: PanelKind | null) => {
    if (kind === "shop" || kind === "bag" || kind === "dressing") {
      if (kind === "shop") clearTrial();
      return;
    }
    if (trialId !== null) clearTrial();
  };

  // --- Demarrage / reprise ---
  const enterPlaying = (immediate: boolean) => {
    if (!state) return;
    mode = "playing";
    previewStage.setCharacter(null);
    previewRig = null;
    if (playerRig) scene.remove(playerRig.group);
    playerRig = buildPlayerRig(state.character);
    playerFacing = state.player.facing;
    playerRig.group.position.set(state.player.x, W.groundHeight(state.player.x, state.player.z), state.player.z);
    playerRig.group.rotation.y = playerFacing;
    scene.add(playerRig.group);
    cameraRig.setAutoRotate(false);
    cameraRig.setAzimuth(Math.PI / 4);
    cameraRig.setZoom(1);
    cameraRig.follow(state.player.x, W.groundHeight(state.player.x, state.player.z), state.player.z, immediate);
    lastGameZoom = 1;
    clearMoveTarget();
    pendingInteract = null;
    mapView.resetPan();
    mapView.setVisible(false, 0);
    recenterShown = false;
    ui.setRecenterVisible(false);
    applyWorldFromState();
    syncFamiliars();
    // Memoire d'exploration : grille de la sauvegarde + zones deja revelees, puis disque du personnage.
    viewMask.load(exploredGridFrom(state.explored, state.player.x, state.player.z), state.flags, state.player.x, state.player.z);
    state.explored = encodeExplored(viewMask.exploredGrid());
    mapView.invalidate();
    updateViewVisibility();
    ui.hideCreation();
    ui.showHud(true);
    refreshAll();
    startLoop();
  };

  const startNewGame = (char: CharacterInfo) => {
    state = createInitialState(char);
    enterPlaying(true);
    save();
    // Message de bienvenue sans minuterie : reste jusqu'a validation explicite du bouton.
    ui.showWelcome(
      "Bienvenue à Vicus Kitsune",
      "Touchez le sol pour marcher ; maintenez et glissez pour regarder autour. L'Ancienne Sayuri vous attend près de la pagode.",
      "Commencer",
    );
  };

  const continueSavedGame = () => {
    const loaded = loadGame();
    if (!loaded) {
      // Sauvegarde disparue ou illisible depuis l'affichage de l'ecran de creation.
      ui.setContinueAvailable(false);
      return;
    }
    state = loaded;
    // L'etat charge fait reference : aucune reecriture tant que rien ne change.
    lastSavedSnapshot = snapshotOfState(state);
    lastSavedAt = savedAtOf() ?? Date.now();
    lastSaveKind = "auto";
    enterPlaying(true);
    ui.toast("Partie restaurée.");
  };

  // --- Boucle de jeu ---
  const handleHotkeys = () => {
    if (mode !== "playing" || !state) {
      controls.flushPresses();
      return;
    }
    if (ui.welcomeOpen()) {
      // Le message de bienvenue attend sa validation : aucune commande de jeu.
      controls.flushPresses();
      return;
    }
    if (ui.dialogOpen()) {
      if (controls.consumePress("Escape")) closeCurrentDialog();
      controls.flushPresses();
      return;
    }
    if (ui.panelOpen()) {
      if (controls.consumePress("Escape")) ui.closePanel();
      controls.flushPresses();
      return;
    }
    if (controls.consumePress("Space") || controls.consumePress("Enter")) doInteract();
    if (controls.consumePress("KeyF")) castSpell("feu");
    if (controls.consumePress("KeyG")) castSpell("souffle");
    if (controls.consumePress("KeyH")) castSpell("lueur");
    if (controls.consumePress("KeyT")) castSpell("givre");
    if (controls.consumePress("KeyY")) castSpell("eclat");
    if (controls.consumePress("KeyU")) castSpell("aurore");
    if (controls.consumePress("KeyB")) castSpell("melodie");
    if (controls.consumePress("KeyR")) familiarAbility();
    if (controls.consumePress("KeyJ")) ui.openPanel("journal");
    if (controls.consumePress("KeyI")) ui.openPanel("bag");
    if (controls.consumePress("KeyC")) ui.openPanel("familiars");
    if (controls.consumePress("KeyO")) ui.openPanel("dressing");
    if (controls.consumePress("KeyP")) ui.openPanel("settings");
    if (controls.consumePress("KeyQ")) cameraRig.rotate(-1);
    if (controls.consumePress("KeyE")) cameraRig.rotate(1);
    if (controls.consumePress("KeyV")) recenterView();
  };

  const stepPlayer = (dt: number) => {
    if (!state || !playerRig) return { moving: false, speed: 0 };
    const px = state.player.x;
    const pz = state.player.z;

    // Clavier (relatif a la camera)
    let kx = 0;
    let kz = 0;
    if (controls.isDown("KeyW") || controls.isDown("ArrowUp")) kz += 1;
    if (controls.isDown("KeyS") || controls.isDown("ArrowDown")) kz -= 1;
    if (controls.isDown("KeyD") || controls.isDown("ArrowRight")) kx += 1;
    if (controls.isDown("KeyA") || controls.isDown("ArrowLeft")) kx -= 1;

    let dirX = 0;
    let dirZ = 0;
    // Avance restante le long de la direction (borne le pas pour ne jamais depasser la cible)
    // et composantes restantes par axe (borne le glissement le long d'un decor).
    let remaining = Infinity;
    let remX = Infinity;
    let remZ = Infinity;
    if (kx !== 0 || kz !== 0) {
      const fwd = cameraRig.groundForward();
      const right = cameraRig.groundRight();
      dirX = fwd.x * kz + right.x * kx;
      dirZ = fwd.z * kz + right.z * kx;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;
      clearMoveTarget();
      pendingInteract = null;
      // Une commande de deplacement recentre la vue sur le personnage et la fait le suivre
      // (et quitte la carte si elle etait affichee).
      const wasMap = inMapMode();
      if (wasMap) cameraRig.setZoom(lastGameZoom);
      if (wasMap || viewOffsetActive()) recenterView();
    } else if (moveTarget) {
      // Chemin venu de la carte : viser le prochain point de passage jusqu'a la destination.
      if (movePath) {
        const lastIndex = movePath.length - 1;
        while (pathIndex < lastIndex && Math.hypot(movePath[pathIndex].x - px, movePath[pathIndex].z - pz) < 0.26) {
          pathIndex += 1;
        }
      }
      const aim = movePath && pathIndex < movePath.length - 1 ? movePath[pathIndex] : moveTarget;
      const dx = aim.x - px;
      const dz = aim.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1) {
        clearMoveTarget();
        // Arrive au point d'approche : on declenche l'interaction en attente si la cible est a portee.
        if (pendingInteract) {
          const id = pendingInteract;
          pendingInteract = null;
          const it = interactableById.get(id);
          if (it && it.active() && Math.hypot(it.x - px, it.z - pz) <= it.range) interactWith(it);
        }
      } else {
        dirX = dx / dist;
        dirZ = dz / dist;
        remaining = dist;
        remX = Math.abs(dx);
        remZ = Math.abs(dz);
      }
    }

    if (dirX === 0 && dirZ === 0) {
      return { moving: false, speed: 0 };
    }

    // Pas borne par la distance restante : sur une image lente (dt eleve), le personnage s'arrete
    // sur sa cible au lieu de la depasser puis de repartir en sens inverse image apres image.
    const step = Math.min(remaining, PLAYER_SPEED * (hasTalent(state, "elan") ? ELAN_SPEED : 1) * dt);
    const sx = dirX * step;
    const sz = dirZ * step;
    const nx = px + sx;
    const nz = pz + sz;
    let movedX = 0;
    let movedZ = 0;
    if (W.canStand(nx, nz, 0.36)) {
      movedX = sx;
      movedZ = sz;
    } else if (Math.abs(dirX) > 1e-4 && Math.abs(sx) <= remX + 1e-9 && W.canStand(nx, pz, 0.36)) {
      movedX = sx;
    } else if (Math.abs(dirZ) > 1e-4 && Math.abs(sz) <= remZ + 1e-9 && W.canStand(px, nz, 0.36)) {
      movedZ = sz;
    }
    if (movedX === 0 && movedZ === 0) {
      // Bloque (aucun axe libre). Sur un chemin calcule (clic sur la carte), on tente le
      // point de passage suivant ; sinon on abandonne la destination et l'interaction en attente.
      if (movePath && pathIndex < movePath.length - 1) {
        pathIndex += 1;
        return { moving: false, speed: 0 };
      }
      if (moveTarget) clearMoveTarget();
      pendingInteract = null;
      return { moving: false, speed: 0 };
    }
    state.player.x = px + movedX;
    state.player.z = pz + movedZ;

    // Orientation prise sur le deplacement reellement effectue (et non sur la direction visee).
    const targetFacing = Math.atan2(movedX, movedZ);
    playerFacing += shortAngle(playerFacing, targetFacing) * Math.min(1, dt * 14);
    state.player.facing = playerFacing;

    // Interaction en attente (deplacement automatique vers une cible)
    if (pendingInteract) {
      const it = interactableById.get(pendingInteract);
      if (!it || !it.active()) {
        pendingInteract = null;
        clearMoveTarget();
      } else {
        const d = Math.hypot(it.x - state.player.x, it.z - state.player.z);
        if (d <= it.range) {
          const id = pendingInteract;
          pendingInteract = null;
          clearMoveTarget();
          const target = interactableById.get(id);
          if (target) interactWith(target);
        }
      }
    }

    return { moving: true, speed: 1 };
  };

  const stepFamiliars = (dt: number, playerMoving: boolean) => {
    if (!state) return;
    const active = activeFamiliars(state);
    const px = state.player.x;
    const pz = state.player.z;
    const fx = Math.sin(playerFacing);
    const fz = Math.cos(playerFacing);
    active.forEach((f, idx) => {
      const rt = familiarRuntimes.get(f.uid);
      if (!rt) return;
      const owl = rt.owlFlight;
      const side = idx % 2 === 0 ? 1 : -1;
      // Le hibou vole sur le cote du personnage (un peu en retrait) pour ne pas le masquer ;
      // les familiers au sol restent dans son dos, decales d'un demi-pas.
      const back = owl ? 0.85 + idx * 0.5 : 1.35 + idx * 0.5;
      const lat = owl ? 1.35 : 0.72;
      let tx = px - fx * back + fz * side * lat;
      let tz = pz - fz * back - fx * side * lat;
      if (owl) {
        // Le hibou vise toujours un point praticable : sur le pont plutot que dans l'eau.
        const walkable = W.nearestWalkable(tx, tz, 0.26, 1.8);
        if (walkable) {
          tx = walkable.x;
          tz = walkable.z;
        }
      }
      const dx = tx - rt.x;
      const dz = tz - rt.z;
      const dist = Math.hypot(dx, dz);
      rt.targetDist = dist;
      rt.targetX = tx;
      rt.targetZ = tz;
      rt.stepped = false;
      let moving = false;
      if (rt.hop > 0) rt.hop = Math.max(0, rt.hop - dt);
      if (dist > 0.45) {
        const speed = owl ? Math.min(13, 6.4 + dist * 2.8) : Math.min(11, 4.2 + dist * 2.6);
        const step = Math.min(dist, speed * dt);
        if (owl) {
          const ux = dx / dist;
          const uz = dz / dist;
          let moved = false;
          // Le hibou avance par sous-pas courts : il ne saute jamais par-dessus la zone a respecter
          // autour du personnage ni par-dessus un obstacle.
          let remaining = step;
          for (let i = 0; i < 12 && remaining > 1e-4; i += 1) {
            const s = Math.min(remaining, OWL_SUBSTEP);
            remaining -= s;
            const cur = Math.hypot(rt.x - px, rt.z - pz);
            // En vol, le hibou ne s'approche jamais du personnage sous OWL_PLAYER_CLEARANCE.
            const clear = (x: number, z: number): boolean => {
              const dNext = Math.hypot(x - px, z - pz);
              return dNext >= OWL_PLAYER_CLEARANCE || dNext >= cur;
            };
            // Le hibou reste sur les chemins praticables et peut en plus survoler la riviere.
            const go = (x: number, z: number): boolean => W.canStand(x, z, 0.26) || owlOverWater(x, z);
            const nx = rt.x + ux * s;
            const nz = rt.z + uz * s;
            if (go(nx, nz) && clear(nx, nz)) {
              rt.x = nx;
              rt.z = nz;
              moved = true;
              continue;
            }
            // Ligne droite genee : le hibou glisse d'abord le long de l'arc autour du personnage,
            // dans le sens qui le rapproche de sa place, sans le traverser.
            if (cur > 0.001) {
              const rx = (rt.x - px) / cur;
              const rz = (rt.z - pz) / cur;
              const radial = ux * rx + uz * rz;
              let tanX = ux - radial * rx;
              let tanZ = uz - radial * rz;
              const tanLen = Math.hypot(tanX, tanZ);
              if (tanLen > 1e-4) {
                tanX /= tanLen;
                tanZ /= tanLen;
                const radius = radial < 0 ? cur + Math.min(0.25, -radial * 0.6) : cur;
                const ax = px + rx * radius + tanX * s;
                const az = pz + rz * radius + tanZ * s;
                if (go(ax, az) && Math.hypot(ax - px, az - pz) >= Math.min(cur, OWL_PLAYER_CLEARANCE + 0.02)) {
                  rt.x = ax;
                  rt.z = az;
                  moved = true;
                  continue;
                }
              }
            }
            // Sinon, glissement sur un axe le long d'un decor (comme les familiers au sol).
            if (Math.abs(ux) > 1e-4 && go(nx, rt.z) && clear(nx, rt.z)) {
              rt.x = nx;
              moved = true;
              continue;
            }
            if (Math.abs(uz) > 1e-4 && go(rt.x, nz) && clear(rt.x, nz)) {
              rt.z = nz;
              moved = true;
              continue;
            }
            break;
          }
          rt.stepped = moved;
        } else {
          const nx = rt.x + (dx / dist) * step;
          const nz = rt.z + (dz / dist) * step;
          if (W.canStand(nx, nz, 0.26)) {
            rt.x = nx;
            rt.z = nz;
          } else if (W.canStand(nx, rt.z, 0.26)) {
            rt.x = nx;
          } else if (W.canStand(rt.x, nz, 0.26)) {
            rt.z = nz;
          }
        }
        const tf = Math.atan2(dx, dz);
        rt.facing += shortAngle(rt.facing, tf) * Math.min(1, dt * 12);
        moving = true;
      } else if (dist > 0.01) {
        const tf = Math.atan2(px - rt.x, pz - rt.z);
        rt.facing += shortAngle(rt.facing, tf) * Math.min(1, dt * 4);
      }
      const hopLift = rt.hop > 0 ? Math.sin((rt.hop / 0.5) * Math.PI) * 0.45 : 0;
      if (owl) {
        // Le hibou reste en vol tant que le personnage se deplace, tant qu'il n'a pas rejoint sa place
        // (ou pendant son pouvoir) ; il se pose des que le personnage s'arrete et qu'il est arrive.
        // Sans ce couplage au deplacement du personnage, il se poserait et redécollerait a chaque rattrapage.
        const wantsFlight = playerMoving || dist > 0.45 || rt.hop > 0;
        rt.rig.update(dt, wantsFlight, 1.1);
        const altitude = OWL_CRUISE_ALTITUDE * owl.flightLevel();
        owl.setAltitude(altitude);
        const y = W.groundHeight(rt.x, rt.z) + altitude + hopLift;
        rt.rig.group.position.set(rt.x, y, rt.z);
        rt.rig.group.rotation.y = rt.facing;
      } else {
        const y = W.groundHeight(rt.x, rt.z) + hopLift;
        rt.rig.group.position.set(rt.x, y, rt.z);
        rt.rig.group.rotation.y = rt.facing;
        rt.rig.update(dt, moving, 1.1);
      }
    });
  };

  const stepOrbs = (dt: number) => {
    for (let i = orbs.length - 1; i >= 0; i -= 1) {
      const orb = orbs[i];
      if (orb.delay > 0) {
        orb.delay -= dt;
        if (orb.delay > 0) continue;
        orb.mesh.visible = true;
      }
      orb.t += dt / orb.dur;
      const t = Math.min(1, orb.t);
      orb.mesh.position.lerpVectors(orb.from, orb.to, t);
      orb.mesh.position.y += Math.sin(Math.PI * t) * 0.5;
      orb.glow.scale.setScalar(orb.glowBase + Math.sin(t * Math.PI * 4) * 0.25);
      if (orb.t >= 1) {
        scene.remove(orb.mesh);
        orbs.splice(i, 1);
        orb.onArrive();
      }
    }
  };

  const stepMarkers = (dt: number) => {
    const bob = Math.sin(elapsed * 2.6) * 0.07;
    for (const npc of npcs) npc.marker.sprite.position.y = 2.55 * (npc.def.scale ?? 0.96) + bob;
    for (const m of lanternMarkers) m.sprite.position.y = 2.75 + bob;
    for (const m of herbMarkers) m.sprite.position.y = 1.15 + bob * 0.6;
    for (const m of brazierMarkers) m.sprite.position.y = 2.35 + bob;
    for (const m of teaMarkers) m.sprite.position.y = 1.25 + bob * 0.6;
    for (const m of slanternMarkers) m.sprite.position.y = 2.75 + bob;
    for (const m of chimeMarkers) m.sprite.position.y = 2.65 + bob;
    for (const m of flowerMarkers) m.sprite.position.y = 1.15 + bob * 0.6;
    for (const m of mistMarkers) m.sprite.position.y = 2.1 + bob;
    for (const m of frostMarkers) m.sprite.position.y = 2.0 + bob;
    for (const m of mirrorMarkers) m.sprite.position.y = 2.15 + bob;
    for (const m of skyMarkers) m.sprite.position.y = 2.45 + bob;
    for (const m of drumMarkers) m.sprite.position.y = 2.05 + bob;
    for (const m of cacheMarkers) m.sprite.position.y = 1.2 + bob * 0.6;
    festivalLanternMarker.sprite.position.y = 2.75 + bob;
    wishLanternMarker.sprite.position.y = 2.75 + bob;
    renardeauMarker.sprite.position.y = 1.75 + bob * 0.6;
    hibouMarker.sprite.position.y = 1.2 + bob * 0.6;
    if (destMarker.sprite.visible) {
      const pulse = 0.62 + Math.sin(elapsed * 6) * 0.08;
      destMarker.sprite.scale.set(pulse, pulse, 1);
    }
    // Halo de lumiere qui pulse
    const glowPulse = 1 + Math.sin(elapsed * 5.2) * 0.08;
    for (let i = 0; i < lanternRigs.length; i += 1) {
      if (lanternRigs[i].glow.visible) lanternRigs[i].glow.scale.setScalar(2.2 * glowPulse);
    }
    for (let i = 0; i < brazierRigs.length; i += 1) {
      if (brazierRigs[i].glow.visible) brazierRigs[i].glow.scale.setScalar(2.8 * glowPulse);
    }
    for (let i = 0; i < slanternRigs.length; i += 1) {
      if (slanternRigs[i].glow.visible) slanternRigs[i].glow.scale.setScalar(2.2 * glowPulse);
    }
    for (let i = 0; i < chimeRigs.length; i += 1) {
      if (chimeRigs[i].glow.visible) chimeRigs[i].glow.scale.setScalar(1.9 * glowPulse);
    }
    for (let i = 0; i < flowerRigs.length; i += 1) {
      if (flowerRigs[i].glow.visible) flowerRigs[i].glow.scale.setScalar(1.8 * glowPulse);
    }
    for (let i = 0; i < frostRigs.length; i += 1) {
      if (frostRigs[i].glow.visible) frostRigs[i].glow.scale.setScalar(1.9 * glowPulse);
    }
    for (let i = 0; i < mirrorRigs.length; i += 1) {
      if (mirrorRigs[i].glow.visible) mirrorRigs[i].glow.scale.setScalar(2.0 * glowPulse);
    }
    for (let i = 0; i < skyRigs.length; i += 1) {
      if (skyRigs[i].glow.visible) skyRigs[i].glow.scale.setScalar(2.1 * glowPulse);
    }
    for (let i = 0; i < drumRigs.length; i += 1) {
      if (drumRigs[i].glow.visible) drumRigs[i].glow.scale.setScalar(2.0 * glowPulse);
    }
    if (festivalLanternRig.glow.visible) festivalLanternRig.glow.scale.setScalar(2.2 * glowPulse);
    if (wishLanternRig.glow.visible) wishLanternRig.glow.scale.setScalar(2.2 * glowPulse);
    for (const rt of familiarRuntimes.values()) {
      if (rt.halo.visible) rt.halo.scale.setScalar(1.9 * glowPulse);
    }
    void dt;
  };

  /**
   * Ce qui est hors de portee de vue n'est pas affiche en direct : PNJ, objets de quete,
   * animaux sauvages et parchemin ne sont visibles que dans le rayon autour du personnage.
   * Le terrain, lui, reste visible partout ou il a ete explore (masque du shader).
   */
  const updateViewVisibility = () => {
    if (!state) return;
    for (const npc of npcs) npc.rig.group.visible = isInView(npc.def.x, npc.def.z);
    for (let i = 0; i < lanternRigs.length; i += 1) {
      lanternRigs[i].group.visible = isInView(W.QUEST_LANTERNS[i].x, W.QUEST_LANTERNS[i].z);
    }
    for (let i = 0; i < herbRigs.length; i += 1) {
      herbRigs[i].group.visible = isInView(W.HERB_SPOTS[i].x, W.HERB_SPOTS[i].z) && !state.flags[`herb_${i}`];
    }
    for (let i = 0; i < bushRigs.length; i += 1) {
      bushRigs[i].group.visible = isInView(W.BERRY_BUSHES[i].x, W.BERRY_BUSHES[i].z);
    }
    for (let i = 0; i < brazierRigs.length; i += 1) {
      brazierRigs[i].group.visible = isInView(W.BRAZIERS[i].x, W.BRAZIERS[i].z);
    }
    for (let i = 0; i < teaRigs.length; i += 1) {
      teaRigs[i].group.visible = isInView(W.TEA_SPOTS[i].x, W.TEA_SPOTS[i].z) && !state.flags[`the_${i}`];
    }
    for (let i = 0; i < slanternRigs.length; i += 1) {
      slanternRigs[i].group.visible = isInView(W.SOURCE_LANTERNS[i].x, W.SOURCE_LANTERNS[i].z);
    }
    for (let i = 0; i < chimeRigs.length; i += 1) {
      chimeRigs[i].group.visible = isInView(W.WIND_CHIMES[i].x, W.WIND_CHIMES[i].z);
    }
    for (let i = 0; i < flowerRigs.length; i += 1) {
      flowerRigs[i].group.visible = isInView(W.MOON_FLOWERS[i].x, W.MOON_FLOWERS[i].z);
    }
    for (let i = 0; i < mistRigs.length; i += 1) {
      mistRigs[i].group.visible = isInView(W.MISTS[i].x, W.MISTS[i].z) && !state.flags[`mist_${i}`];
    }
    for (let i = 0; i < frostRigs.length; i += 1) {
      frostRigs[i].group.visible = isInView(W.FROST_CRYSTALS[i].x, W.FROST_CRYSTALS[i].z);
    }
    for (let i = 0; i < mirrorRigs.length; i += 1) {
      mirrorRigs[i].group.visible = isInView(W.MIRROR_STONES[i].x, W.MIRROR_STONES[i].z);
    }
    for (let i = 0; i < skyRigs.length; i += 1) {
      skyRigs[i].group.visible = isInView(W.SKY_LANTERNS[i].x, W.SKY_LANTERNS[i].z);
    }
    for (let i = 0; i < drumRigs.length; i += 1) {
      drumRigs[i].group.visible = isInView(W.FESTIVAL_DRUMS[i].x, W.FESTIVAL_DRUMS[i].z);
    }
    festivalLanternRig.group.visible = isInView(W.FESTIVAL_LANTERN.x, W.FESTIVAL_LANTERN.z);
    wishLanternRig.group.visible = isInView(W.WISH_LANTERN.x, W.WISH_LANTERN.z);
    for (let i = 0; i < cacheRigs.length; i += 1) {
      cacheRigs[i].group.visible = isInView(W.CACHES[i].x, W.CACHES[i].z);
    }
    renardeauRig.group.visible = isInView(W.RENARDEAU_SPOT.x, W.RENARDEAU_SPOT.z) && !state.flags.renardeau_tamed;
    hibouRig.group.visible = isInView(W.HIBOU_SPOT.x, W.HIBOU_SPOT.z) && !state.flags.hibou_tamed;
    parchmentRig.group.visible = isInView(PARCHMENT.x, PARCHMENT.z);
  };

  /**
   * Etat transmis a la carte illustree : personnage, PNJ a portee de vue (avec leur
   * marqueur de quete), et reperes des objectifs de quete en cours (meme selection
   * que les marqueurs 3D : cibles des quetes actives, PNJ a voir ou a qui rendre).
   */
  const buildMapState = (): MapDynamicState => {
    const s = state!;
    const npcsVisible: MapNpcInfo[] = [];
    for (const npc of npcs) {
      if (!isInView(npc.def.x, npc.def.z)) continue;
      npcsVisible.push({
        x: npc.def.x,
        z: npc.def.z,
        name: npc.def.name,
        robe: npc.def.robe,
        marker: npcHasQuestMarker(npc.def.id, s),
      });
    }
    const objectives: MapObjectiveInfo[] = [];
    const addTarget = (active: boolean, x: number, z: number) => {
      if (active) objectives.push({ x, z, kind: "target" });
    };
    const q = s.quests;
    for (let i = 0; i < W.QUEST_LANTERNS.length; i += 1) {
      addTarget(q.q1 === "active" && !s.flags[`lantern_${i}`], W.QUEST_LANTERNS[i].x, W.QUEST_LANTERNS[i].z);
    }
    for (let i = 0; i < W.HERB_SPOTS.length; i += 1) {
      addTarget(q.q2 === "active" && !s.flags[`herb_${i}`], W.HERB_SPOTS[i].x, W.HERB_SPOTS[i].z);
    }
    for (let i = 0; i < W.BRAZIERS.length; i += 1) {
      addTarget(q.q4 === "active" && !s.flags[`brazier_${i}`], W.BRAZIERS[i].x, W.BRAZIERS[i].z);
    }
    for (let i = 0; i < W.TEA_SPOTS.length; i += 1) {
      addTarget(q.q5 === "active" && !s.flags[`the_${i}`], W.TEA_SPOTS[i].x, W.TEA_SPOTS[i].z);
    }
    for (let i = 0; i < W.WIND_CHIMES.length; i += 1) {
      addTarget(q.q6 === "active" && !s.flags[`chime_${i}`], W.WIND_CHIMES[i].x, W.WIND_CHIMES[i].z);
    }
    for (let i = 0; i < W.MOON_FLOWERS.length; i += 1) {
      addTarget(q.q7 === "active" && !s.flags[`flower_${i}`], W.MOON_FLOWERS[i].x, W.MOON_FLOWERS[i].z);
    }
    for (let i = 0; i < W.MISTS.length; i += 1) {
      addTarget(q.q8 === "active" && !s.flags[`mist_${i}`], W.MISTS[i].x, W.MISTS[i].z);
    }
    for (let i = 0; i < W.SOURCE_LANTERNS.length; i += 1) {
      addTarget(q.q10 === "active" && !s.flags[`slantern_${i}`], W.SOURCE_LANTERNS[i].x, W.SOURCE_LANTERNS[i].z);
    }
    for (let i = 0; i < W.FROST_CRYSTALS.length; i += 1) {
      addTarget(q.q11 === "active" && activeStepIndex("q11") === 1 && !s.flags[`frost_${i}`], W.FROST_CRYSTALS[i].x, W.FROST_CRYSTALS[i].z);
    }
    for (let i = 0; i < W.MIRROR_STONES.length; i += 1) {
      addTarget(q.q12 === "active" && activeStepIndex("q12") === 1 && !s.flags[`mirror_${i}`], W.MIRROR_STONES[i].x, W.MIRROR_STONES[i].z);
    }
    const skyAkatsuki = q.q13 === "active" && activeStepIndex("q13") === 2;
    const skyYukimura = q.q13 === "active" && activeStepIndex("q13") === 3;
    for (let i = 0; i < W.SKY_LANTERNS.length; i += 1) {
      const on = (skyAkatsuki && i >= 2) || (skyYukimura && i <= 1);
      addTarget(on && !s.flags[`skylantern_${i}`], W.SKY_LANTERNS[i].x, W.SKY_LANTERNS[i].z);
    }
    const drumYukimura = q.q15 === "active" && activeStepIndex("q15") === 0;
    const drumAkatsuki = q.q15 === "active" && activeStepIndex("q15") === 1;
    const drumSanctuaire = q.q16 === "active" && activeStepIndex("q16") === 2;
    for (let i = 0; i < W.FESTIVAL_DRUMS.length; i += 1) {
      const on = (drumYukimura && i <= 1) || (drumAkatsuki && (i === 2 || i === 3)) || (drumSanctuaire && i >= 4);
      addTarget(on && !s.flags[`drum_${i}`], W.FESTIVAL_DRUMS[i].x, W.FESTIVAL_DRUMS[i].z);
    }
    addTarget(q.q15 === "active" && activeStepIndex("q15") === 2 && !s.flags.festival_lantern, W.FESTIVAL_LANTERN.x, W.FESTIVAL_LANTERN.z);
    addTarget(q.q16 === "active" && activeStepIndex("q16") === 3 && !s.flags.wish_lantern, W.WISH_LANTERN.x, W.WISH_LANTERN.z);
    addTarget(q.q12 === "active" && activeStepIndex("q12") === 3 && !s.flags.cache_3, W.CACHES[3].x, W.CACHES[3].z);
    addTarget(q.q14 === "active" && activeStepIndex("q14") === 3 && !s.flags.cache_1, W.CACHES[1].x, W.CACHES[1].z);
    addTarget(q.q3 === "active" && !s.flags.renardeau_tamed, W.RENARDEAU_SPOT.x, W.RENARDEAU_SPOT.z);
    addTarget(q.q9 === "active" && !s.flags.hibou_tamed, W.HIBOU_SPOT.x, W.HIBOU_SPOT.z);
    // PNJ marqueurs hors de portee de vue : repere sur le lieu de l'objectif (sans pictogramme PNJ),
    // seulement si l'emplacement est deja explore ou connu : rien ne doit se deviner sur le
    // parchemin nu. Les cibles des quetes en cours, elles, restent marquees meme en zone masquee.
    for (const npc of npcs) {
      const marker = npcHasQuestMarker(npc.def.id, s);
      if (!marker || isInView(npc.def.x, npc.def.z)) continue;
      if (!viewMask.exploredAt(npc.def.x, npc.def.z) && !viewMask.knownAt(npc.def.x, npc.def.z)) continue;
      objectives.push({ x: npc.def.x, z: npc.def.z, kind: marker === "turnin" ? "turnin" : "quest" });
    }
    return {
      player: { x: s.player.x, z: s.player.z, facing: playerFacing, name: s.character.name },
      npcs: npcsVisible,
      objectives,
      time: elapsed,
    };
  };

  // La boucle d'animation ne tourne qu'en jeu : l'ecran de creation ne dessine
  // que sur changement (voir renderCreation) et ne consomme rien au repos.
  const update = (dt: number) => {
    if (mode !== "playing" || !state) {
      controls.flushPresses();
      return;
    }
    elapsed += dt;
    engravingShared.uTime.value += dt;
    state.playtime += dt;

    handleHotkeys();

    for (const id of SPELL_IDS) spellCooldowns[id] = Math.max(0, spellCooldowns[id] - dt);
    familiarCooldown = Math.max(0, familiarCooldown - dt);

    let stepResult = { moving: false, speed: 0 };
    if (!ui.anyOverlayOpen()) {
      stepResult = stepPlayer(dt);
    }
    const moving = stepResult.moving;
    lastStepMoving = stepResult.moving;
    lastStepSpeed = stepResult.speed;
    lastStepDt = dt;

    // Memoire d'exploration : marque le disque vu autour du personnage quand il s'est deplace.
    if (viewMask.explore(state.player.x, state.player.z)) {
      state.explored = encodeExplored(viewMask.exploredGrid());
      mapView.invalidate();
    }

    if (playerRig) {
      const y = W.groundHeight(state.player.x, state.player.z);
      playerRig.group.position.set(state.player.x, y, state.player.z);
      playerRig.group.rotation.y = playerFacing;
      playerRig.update(dt, moving, 1);
    }
    updateViewVisibility();
    for (const npc of npcs) npc.rig.update(dt, false);
    if (renardeauRig.group.visible) renardeauRig.update(dt, false);
    if (hibouRig.group.visible) hibouRig.update(dt, false);

    stepFamiliars(dt, moving);
    stepOrbs(dt);
    stepMarkers(dt);

    // Invite d'interaction
    const prevPrompt = currentPrompt;
    const prevNearest = nearestInteractable;
    nearestInteractable = ui.anyOverlayOpen() ? null : nearestWithinRange();
    currentPrompt = nearestInteractable ? nearestInteractable.label() : null;
    if (currentPrompt !== prevPrompt || nearestInteractable !== prevNearest) ui.refresh();

    const zoomNow = cameraRig.zoom();
    if (zoomNow <= MAP_ZOOM_START) lastGameZoom = zoomNow;
    // Niveau de carte (1 = village detaille, 2 = carte regionale) selon le dezoom courant.
    mapView.setZoom(zoomNow);
    cameraRig.follow(state.player.x, W.groundHeight(state.player.x, state.player.z), state.player.z);
    cameraRig.update(dt);

    // Carte illustree : visible au-dela du seuil de dezoom, fondue sur la vue de jeu.
    const blend = mapBlend();
    if (blend > 0) {
      // Rendre visible d'abord : draw() n'agit que sur une carte visible, sinon la
      // premiere image en carte montrerait un canevas encore vide.
      mapView.setVisible(true, blend);
      mapView.draw(buildMapState(), viewMask.exploredGrid(), viewMask.knownGrid());
    } else if (mapView.visible()) {
      mapView.setVisible(false, 0);
    }
    // Bouton de recentrage : affiche seulement quand l'ecran est decale.
    const offsetActive = viewOffsetActive();
    if (offsetActive !== recenterShown) {
      recenterShown = offsetActive;
      ui.setRecenterVisible(offsetActive);
    }

    // Sauvegarde automatique periodique : n'ecrit que si l'etat a change depuis la derniere ecriture.
    saveTimer += dt;
    if (saveTimer > 5) {
      saveTimer = 0;
      save();
    }

    // La brume de portee de vue n'est active que pour la scene de jeu (pas l'apercu ni le portrait du Sac).
    engravingShared.uReveal.value = 1;
    renderer.render(scene, cameraRig.camera);
    engravingShared.uReveal.value = 0;
  };

  let stopLoop: (() => void) | null = null;
  const startLoop = () => {
    if (stopLoop || mode !== "playing") return;
    stopLoop = createLoop(renderer, update);
  };

  // --- Rendu de l'ecran de creation (a la demande uniquement) ---
  /** Rectangle laisse libre par le panneau de creation, en pixels CSS du conteneur. */
  const previewFreeRect = () => {
    const cr = container.getBoundingClientRect();
    const w = container.clientWidth;
    const h = container.clientHeight;
    const pr = creationPanel?.getBoundingClientRect();
    if (pr && pr.width > 0 && pr.height > 0) {
      const top = pr.top - cr.top;
      // Tablette / portrait : panneau pleine largeur en bas, le personnage occupe la bande au-dessus.
      if (pr.width > w * 0.8 && top > h * 0.2) {
        return { left: 0, top: 0, right: w, bottom: Math.max(0, top - 8) };
      }
      // Bureau : panneau a gauche, le personnage occupe la zone a droite.
      return { left: Math.min(w, pr.right - cr.left + 8), top: 0, right: w, bottom: h };
    }
    return { left: 0, top: 0, right: w, bottom: h };
  };

  const renderCreation = () => {
    if (mode !== "creation" || !previewRig) return;
    previewStage.frame(previewFreeRect(), container.clientWidth, container.clientHeight);
    renderer.render(previewStage.scene, previewStage.camera);
    previewRenders += 1;
  };

  /** Inclinaison maximale de l'apercu : +/- 30 degres, par pas de 15 degres. */
  const TILT_MAX = Math.PI / 6;
  const clampTilt = (value: number) => Math.max(-TILT_MAX, Math.min(TILT_MAX, value));

  /** Rotation demandee par le joueur : rendu unique, aucun rendu continu ensuite. */
  const rotatePreview = (delta: number) => {
    if (mode !== "creation" || !previewRig) return;
    previewStage.setYaw(previewStage.getYaw() + delta);
    renderCreation();
  };

  /** Inclinaison avant/arriere demandee par le joueur : rendu unique, borne a +/- 30 degres. */
  const tiltPreview = (delta: number) => {
    if (mode !== "creation" || !previewRig) return;
    previewStage.setPitch(clampTilt(previewStage.getPitch() + delta));
    renderCreation();
  };

  // Glisser a la souris ou au doigt sur la zone d'apercu : horizontal = pivoter,
  // vertical = incliner (tirer le haut du personnage vers soi le bascule vers l'avant).
  // Un seul pointeur suivi a la fois (un second doigt est ignore).
  let dragPointerId: number | null = null;
  let dragLastX = 0;
  let dragLastY = 0;
  renderer.domElement.addEventListener("pointerdown", (event) => {
    if (mode !== "creation" || !ui.creationOpen()) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (dragPointerId !== null) return;
    dragPointerId = event.pointerId;
    dragLastX = event.clientX;
    dragLastY = event.clientY;
    renderer.domElement.setPointerCapture?.(event.pointerId);
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (dragPointerId === null || event.pointerId !== dragPointerId) return;
    const dx = event.clientX - dragLastX;
    const dy = event.clientY - dragLastY;
    dragLastX = event.clientX;
    dragLastY = event.clientY;
    if (dx === 0 && dy === 0) return;
    if (mode !== "creation" || !previewRig) return;
    if (dx !== 0) previewStage.setYaw(previewStage.getYaw() + dx * 0.012);
    if (dy !== 0) previewStage.setPitch(clampTilt(previewStage.getPitch() + dy * 0.008));
    renderCreation();
  });
  const endPreviewDrag = (event: PointerEvent) => {
    if (dragPointerId === null || event.pointerId !== dragPointerId) return;
    dragPointerId = null;
  };
  renderer.domElement.addEventListener("pointerup", endPreviewDrag);
  renderer.domElement.addEventListener("pointercancel", endPreviewDrag);

  // Clavier en creation : gauche/droite (ou Q/E) pour pivoter, haut/bas pour incliner.
  window.addEventListener("keydown", (event) => {
    if (mode !== "creation" || !ui.creationOpen()) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    let yawDelta = 0;
    let pitchDelta = 0;
    if (event.code === "ArrowLeft" || event.code === "KeyQ") yawDelta = -Math.PI / 12;
    else if (event.code === "ArrowRight" || event.code === "KeyE") yawDelta = Math.PI / 12;
    else if (event.code === "ArrowUp") pitchDelta = -Math.PI / 12;
    else if (event.code === "ArrowDown") pitchDelta = Math.PI / 12;
    if (yawDelta === 0 && pitchDelta === 0) return;
    event.preventDefault();
    if (yawDelta !== 0) previewStage.setYaw(previewStage.getYaw() + yawDelta);
    if (pitchDelta !== 0) previewStage.setPitch(clampTilt(previewStage.getPitch() + pitchDelta));
    renderCreation();
  });

  const onResize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
    engravingShared.uPixelRatio.value = renderer.getPixelRatio();
    cameraRig.setViewport(w, h);
    mapView.setViewport(w, h);
    renderCreation();
    bagPortrait.refresh();
  };
  window.addEventListener("resize", onResize);
  onResize();
  renderer.domElement.addEventListener("webglcontextlost", (event) => event.preventDefault());
  renderer.domElement.addEventListener("webglcontextrestored", onResize);

  window.addEventListener("pagehide", () => {
    if (state && mode === "playing" && !resetting) save();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && state && mode === "playing" && !resetting) save();
    if (document.visibilityState === "visible" && mode === "creation") renderCreation();
  });

  // --- Branchement UI ---
  ui.bind({
    getState: () => state,
    previewCharacter: (char) => setPreview(char),
    rotatePreview: (delta) => rotatePreview(delta),
    tiltPreview: (delta) => tiltPreview(delta),
    attachBagPortrait: (host) => {
      if (!state || mode !== "playing") return;
      const char = effectiveCharacter();
      if (char) bagPortrait.mount(host, char);
    },
    startGame: (char) => startNewGame(char),
    continueGame: () => continueSavedGame(),
    interact: () => doInteract(),
    castSpell: (spell) => castSpell(spell),
    familiarAbility: () => familiarAbility(),
    rotateCamera: (dir) => cameraRig.rotate(dir),
    zoomCamera: (factor) => cameraRig.zoomBy(factor),
    recenterCamera: () => recenterView(),
    dialogOption: (index) => handleDialogOption(index),
    buyItem: (kind) => buyItem(kind),
    getShop: () => getShop(),
    getTrial: () => getTrial(),
    tryClothing: (id) => tryClothing(id),
    stopTrial: () => stopTrial(),
    buyClothing: (id) => buyClothingNow(id),
    equipClothing: (id) => equipClothingNow(id),
    restoreOriginLook: () => restoreOriginLookNow(),
    panelChanged: (kind) => panelChanged(kind),
    toggleFamiliar: (uid) => {
      if (!state) return;
      const f = state.familiars.find((x) => x.uid === uid);
      if (!f) return;
      if (setFamiliarActive(state, uid, !f.active)) {
        ui.toast(f.active ? `${f.name} vous accompagne désormais.` : `${f.name} reste à l'animalerie.`);
        refreshAll();
        save();
      }
    },
    cyclePelage: (uid) => {
      if (!state) return;
      if (cyclePelage(state, uid)) {
        ui.toast("Nouveau pelage ! (changement gratuit)");
        refreshAll();
        save();
      }
    },
    sellFamiliar: (uid) => {
      if (!state) return;
      if (sellFamiliarState(state, uid)) {
        ui.toast(`Familier vendu : +${FAMILIAR_SELL_PRICE} kobans`);
        refreshAll();
        save();
      }
    },
    resetGame: () => {
      resetting = true;
      clearSave();
      window.location.reload();
    },
    saveCurrentOutfit: () => {
      if (!state) return;
      const added = addWardrobeEntry(lookOfCharacter(state.character));
      if (added) {
        ui.toast(`${added.name} enregistrée dans la garde-robe.`);
        ui.refresh();
      } else {
        ui.toast(`Garde-robe pleine (${MAX_WARDROBE} tenues) : supprimez-en une pour enregistrer.`);
        ui.refresh();
      }
    },
    wearOutfit: (look: OutfitLook) => {
      if (!state || mode !== "playing") return;
      // Une tenue enregistree ne donne pas d'article payant : seuls les vetements achetes dans cette partie s'appliquent.
      const next = ownedClothingLook(look, state.ownedClothes, lookOfCharacter(state.character));
      const skipped = next.hat !== look.hat || next.outfit !== look.outfit || next.accessory !== look.accessory;
      state.character = applyLookToCharacter(state.character, next);
      trialId = null;
      rebuildPlayerRig();
      ui.toast(skipped ? "Tenue portée — articles non achetés dans cette partie ignorés." : "Tenue portée !");
      refreshAll();
      save();
    },
    deleteOutfit: (id: string) => {
      if (removeWardrobeEntry(id)) {
        ui.toast("Tenue retirée de la garde-robe.");
        ui.refresh();
      }
    },
    welcomeAck: () => {
      // Evite qu'un Entree/Space utilise pour valider ne declenche une action de jeu.
      controls.flushPresses();
    },
    saveNow: () => {
      const written = save(true);
      ui.toast(written ? "Partie sauvegardée." : "Sauvegarde impossible.");
    },
    getSaveInfo: () => ({ savedAt: lastSavedAt, kind: lastSaveKind }),
    getPrompt: () => currentPrompt,
    getSpellStates: () => spellStates(),
    getFamiliarAbility: () => ({
      has: state !== null && activeFamiliars(state).length > 0,
      cooldownRatio: familiarCooldown > 0 ? familiarCooldown / Math.max(0.01, famCooldownMax) : 0,
      target:
        nearestUnlitBrazier(FAMILIAR_RANGE) >= 0 ||
        (state !== null && hasTalent(state, "flair") && nearestDiggableCache(familiarCacheRange()) >= 0),
    }),
  });

  // --- Ecran de creation ---
  const saved = loadGame();
  const initialChar: CharacterInfo = saved ? saved.character : characterFromPreset(PRESETS[0]);
  ui.hideBoot();
  // showCreation déclenche setPreview → rendu unique de l'aperçu (aucune boucle).
  ui.showCreation(hasSave() && saved !== null, initialChar);

  const debug = {
    getState: () => state,
    getMode: () => mode,
    saveWrites: () => saveWrites,
    saveInfo: () => ({ savedAt: lastSavedAt, kind: lastSaveKind }),
    previewRenders: () => previewRenders,
    bagPortraitRenders: () => bagPortrait.renders(),
    bagPortraitLook: () => bagPortrait.look(),
    previewYaw: () => previewStage.getYaw(),
    setPreviewYaw: (yaw: number) => {
      previewStage.setYaw(yaw);
      renderCreation();
    },
    previewPitch: () => previewStage.getPitch(),
    setPreviewPitch: (pitch: number) => {
      previewStage.setPitch(clampTilt(pitch));
      renderCreation();
    },
    wardrobe: () => loadWardrobe(),
    previewStage,
    teleport: (x: number, z: number) => {
      if (!state) return false;
      if (!W.canStand(x, z, 0.36)) return false;
      state.player.x = x;
      state.player.z = z;
      cameraRig.follow(x, W.groundHeight(x, z), z, true);
      mapView.resetPan();
      clearMoveTarget();
      return true;
    },
    interactWithId: (id: string) => {
      const it = interactableById.get(id);
      if (it && state) {
        it.act();
        return true;
      }
      return false;
    },
    interactables: () => interactables.map((it) => ({ id: it.id, x: it.x, z: it.z, active: it.active(), label: it.label() })),
    project: (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).project(cameraRig.camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
    },
    castSpell: (spell: SpellId = "feu") => castSpell(spell),
    spellStates: () => spellStates(),
    familiarAbility,
    // Dialogues : noeud courant et choix (pour les parcours automatises).
    dialog: () =>
      dialogNode
        ? {
            speakerId: dialogNode.speakerId,
            text: dialogNode.text,
            options: dialogNode.options.map((o) => ({ label: o.label, action: o.action?.type ?? null })),
          }
        : null,
    openDialogForNpc: (npcId: string) => openDialogForNpc(npcId),
    chooseDialog: (index: number) => handleDialogOption(index),
    // Boutique et garde-robe : boutique ouverte, article en cours d'essai.
    shop: () => currentShop,
    trial: () => trialId,
    effectiveLook: () => {
      const c = effectiveCharacter();
      return c ? `${c.hat}|${c.outfit}|${c.accessory}` : null;
    },
    cameraRig,
    ui,
    // Vue : portee, deplacement du fond, masque d'exploration, visibilite des objets dynamiques.
    view: {
      radius: VIEW_RADIUS,
      pan: () => {
        const axes = cameraRig.panAxes();
        const max = cameraRig.panLimit();
        return {
          x: cameraRig.panX(),
          z: cameraRig.panZ(),
          up: axes.up,
          right: axes.right,
          maxUp: max.up,
          maxRight: max.right,
          ratio: Math.hypot(axes.up / max.up, axes.right / max.right),
          panning: cameraRig.panning(),
        };
      },
      camera: () => ({
        tx: cameraRig.targetX(),
        tz: cameraRig.targetZ(),
        dx: cameraRig.desiredX(),
        dz: cameraRig.desiredZ(),
        azimuth: cameraRig.azimuth(),
        zoom: cameraRig.zoom(),
      }),
      gestures: () => ({ taps: tapGestures, pans: panGestures }),
      exploredAt: (x: number, z: number) => viewMask.exploredAt(x, z),
      knownAt: (x: number, z: number) => viewMask.knownAt(x, z),
      maskUploads: () => viewMask.uploads(),
      npcs: () =>
        npcs.map((n) => ({
          id: n.def.id,
          x: n.def.x,
          z: n.def.z,
          visible: n.rig.group.visible,
          dist: state ? Math.hypot(n.def.x - state.player.x, n.def.z - state.player.z) : null,
        })),
      objects: () => ({
        parchment: parchmentRig.group.visible,
        renardeau: renardeauRig.group.visible,
        hibou: hibouRig.group.visible,
        lanterns: lanternRigs.map((r) => r.group.visible),
        herbs: herbRigs.map((r) => r.group.visible),
        bushes: bushRigs.map((r) => r.group.visible),
        braziers: brazierRigs.map((r) => r.group.visible),
        tea: teaRigs.map((r) => r.group.visible),
        slanterns: slanternRigs.map((r) => r.group.visible),
        chimes: chimeRigs.map((r) => r.group.visible),
        flowers: flowerRigs.map((r) => r.group.visible),
        mists: mistRigs.map((r) => r.group.visible),
      }),
      revealZone: (id: RevealZoneId) => revealZone(id),
      readParchment: () => readParchment(),
      // Carte illustree (dezoom extreme) : etat, conversions ecran <-> monde, recentrage.
      map: {
        visible: () => mapView.visible(),
        opacity: () => mapView.opacity(),
        blend: () => mapBlend(),
        mode: () => inMapMode(),
        pan: () => mapView.pan(),
        resetPan: () => mapView.resetPan(),
        info: () => mapView.info(),
        level: () => mapView.level(),
        levelBlend: () => mapView.levelBlend(),
        worldToScreen: (x: number, z: number) => mapView.worldToScreen(x, z),
        screenToWorld: (x: number, y: number) => mapView.screenToWorld(x, y),
        objectives: () => (state ? buildMapState().objectives : []),
        npcs: () => (state ? buildMapState().npcs : []),
        recenterVisible: () => recenterShown,
        lastGameZoom: () => lastGameZoom,
      },
      recenter: () => recenterView(),
      zoom: () => cameraRig.zoom(),
    },
    canStandAt: (x: number, z: number, radius = 0.36) => W.canStand(x, z, radius),
    // Deplacement du personnage : position, cible en cours, distance restante, orientation, pas.
    player: () => {
      if (!state) return null;
      return {
        x: state.player.x,
        z: state.player.z,
        facing: playerFacing,
        moving: lastStepMoving,
        speed: lastStepSpeed,
        dt: lastStepDt,
        target: moveTarget ? { x: moveTarget.x, z: moveTarget.z } : null,
        targetDist: moveTarget ? Math.hypot(moveTarget.x - state.player.x, moveTarget.z - state.player.z) : null,
        path: movePath ? movePath.map((p) => ({ x: p.x, z: p.z })) : null,
        pathIndex,
        pendingInteract,
      };
    },
    // Familiers actifs : position, altitude au-dessus du sol et etat des ailes du hibou volant.
    familiars: () => {
      const s = state;
      if (!s) return [];
      return activeFamiliars(s)
        .map((f) => {
          const rt = familiarRuntimes.get(f.uid);
          if (!rt) return null;
          const g = rt.rig.group;
          const ground = W.groundHeight(g.position.x, g.position.z);
          return {
            uid: f.uid,
            species: f.species,
            x: g.position.x,
            y: g.position.y,
            z: g.position.z,
            ground,
            altitude: g.position.y - ground,
            flight: rt.owlFlight ? rt.owlFlight.flightLevel() : null,
            wings: rt.owlFlight ? rt.owlFlight.wingPose() : null,
            facing: rt.facing,
            targetDist: rt.targetDist,
            targetX: rt.targetX,
            targetZ: rt.targetZ,
            stepped: rt.stepped,
            distPlayer: Math.hypot(g.position.x - s.player.x, g.position.z - s.player.z),
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);
    },
    groundAtScreen: (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, cameraRig.camera);
      raycaster.ray.intersectPlane(groundPlane, tmpPoint);
      return { x: tmpPoint.x, z: tmpPoint.z };
    },
  };

  return { debug };
}
