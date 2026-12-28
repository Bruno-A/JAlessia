/**
 * Etat de jeu du MVP (tranche verticale) : personnage, quetes, inventaire, familiers, sauvegarde.
 * Aucun objet Three.js ni DOM ici.
 */

import {
  FUR_ROUX, FUR_ARGENTE, FUR_AMBRE, FUR_NUIT, ROBE_CORAIL, ROBE_INDIGO, ROBE_PRUNE, ROBE_MOUSSE, SASH_GOLD,
  SASH_CREAM, SASH_ROSE, ROBE_TEAL, HIBOU_OCRE, HIBOU_NEIGE, HIBOU_NUIT, ITEM_BAIE, ITEM_HERBE, ITEM_THE, INK,
  ITEM_CRISTAL, ITEM_GRAINE, ITEM_TAMBOUR, ITEM_LETTRE, ITEM_SABLIER, ITEM_LANTERNE_FETE,
} from "../palette";
import { createExploredGrid, encodeExplored, exploredGridFrom } from "./exploration";

export type ItemId = "baie" | "herbe" | "the" | "cristal" | "graine" | "tambour" | "lettre" | "sablier" | "lanterne_fete";

export interface ItemDef {
  name: string;
  desc: string;
  color: string;
  glyph: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  baie: { name: "Baie de renard", desc: "Une baie sucrée qui amadoue les familiers.", color: ITEM_BAIE, glyph: "●" },
  herbe: { name: "Herbe-lune", desc: "Plante lunaire du Bois du Grand Renard.", color: ITEM_HERBE, glyph: "✿" },
  the: { name: "Feuille de thé", desc: "Une jeune feuille parfumée cueillie sur les théiers du verger.", color: ITEM_THE, glyph: "❧" },
  cristal: { name: "Cristal de givre", desc: "Un éclat de glace bleutée, cueilli sur les cristaux de Yukimura.", color: ITEM_CRISTAL, glyph: "❄" },
  graine: { name: "Graine d'aurore", desc: "Une graine lumineuse trouvée dans une cachette, près d'Akatsuki.", color: ITEM_GRAINE, glyph: "✧" },
  tambour: { name: "Tambour d'or", desc: "Le petit tambour sacré de Yukimura, caché au pied de l'arbre sacré.", color: ITEM_TAMBOUR, glyph: "◎" },
  lettre: { name: "Lettre pour Yukimura", desc: "Une lettre scellée de l'Ancienne Sayuri pour l'Ancienne Yukino.", color: ITEM_LETTRE, glyph: "✉" },
  sablier: { name: "Sablier de givre", desc: "Un sablier glacé confié par Yukino pour l'Ancienne Hoshi.", color: ITEM_SABLIER, glyph: "◈" },
  lanterne_fete: { name: "Lanterne de la fête", desc: "La grande lanterne que Sayuri veut allumer sur la place du village.", color: ITEM_LANTERNE_FETE, glyph: "✺" },
};

export type QuestId = "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "q7" | "q8" | "q9" | "q10" | "q11" | "q12" | "q13" | "q14" | "q15" | "q16";
export type QuestStatus = "locked" | "available" | "active" | "ready" | "done";

/** Etape d'une quete a etapes (q11 et suivantes) : dialogue a un PNJ ou validation automatique. */
export interface QuestStepDef {
  text: string;
  /** Etape automatique : franchie des que `auto` est vrai (cibles allumees, cachette fouillee...). */
  auto?: (state: GameState) => boolean;
  /** PNJ a qui parler pour cette etape (action de dialogue « story »). */
  npc?: string;
  /** Objets remis au PNJ (retires du sac). */
  consume?: { id: ItemId; count: number }[];
  /** Progression chiffree affichee sur l'objectif (badge « x/y »). */
  progress?: (state: GameState) => { current: number; total: number };
}

export interface QuestDef {
  id: QuestId;
  title: string;
  giver: string;
  giverName: string;
  summary: string;
  rewards: { kobans: number; xp: number; items?: { id: ItemId; count: number }[] };
  /** Niveau minimal pour accepter la quete. */
  minLevel?: number;
  /** Quetes a terminer avant que celle-ci devienne disponible. */
  after?: QuestId[];
  /** Objet(s) a posseder pour accepter la quete (non consomme a l'acceptation). */
  needsItem?: { id: ItemId; count: number };
  /** Objets remis a l'acceptation de la quete. */
  gives?: { id: ItemId; count: number }[];
  /** Etapes ordonnees (chaines longues a plusieurs villages). */
  steps?: QuestStepDef[];
}

export const QUESTS: Record<QuestId, QuestDef> = {
  q1: {
    id: "q1",
    title: "Les lanternes éteintes",
    giver: "sayuri",
    giverName: "Ancienne Sayuri",
    summary: "Rallumer les trois lanternes du village avec le Feu-follet.",
    rewards: { kobans: 25, xp: 40 },
  },
  q2: {
    id: "q2",
    title: "Le remède de Hana",
    giver: "hana",
    giverName: "Herboriste Hana",
    summary: "Cueillir quatre herbes-lune dans le Bois du Grand Renard.",
    rewards: { kobans: 20, xp: 30, items: [{ id: "baie", count: 2 }] },
  },
  q3: {
    id: "q3",
    title: "Le renardeau craintif",
    giver: "tamako",
    giverName: "Tamako",
    summary: "Apprivoiser un renardeau des brumes avec des baies de renard.",
    rewards: { kobans: 30, xp: 50 },
  },
  q4: {
    id: "q4",
    title: "L'éveil du sanctuaire",
    giver: "sayuri",
    giverName: "Ancienne Sayuri",
    summary: "Éveiller les trois braseros du sanctuaire avec votre familier.",
    rewards: { kobans: 60, xp: 120 },
  },
  q5: {
    id: "q5",
    title: "Le thé des vergers",
    giver: "yuzu",
    giverName: "Yuzu",
    summary: "Récolter quatre feuilles de thé sur les théiers du verger, à l'ouest du village.",
    rewards: { kobans: 25, xp: 35, items: [{ id: "baie", count: 1 }] },
  },
  q6: {
    id: "q6",
    title: "Le chant des carillons",
    giver: "haru",
    giverName: "Haru",
    summary: "Faire chanter les trois carillons de la colline avec le Souffle.",
    rewards: { kobans: 40, xp: 70 },
  },
  q7: {
    id: "q7",
    title: "Les fleurs de lune",
    giver: "aki",
    giverName: "Aki",
    summary: "Faire éclore les trois fleurs de lune des sources avec la Lueur.",
    rewards: { kobans: 45, xp: 80, items: [{ id: "herbe", count: 2 }] },
  },
  q8: {
    id: "q8",
    title: "Le grand brouillard",
    giver: "nao",
    giverName: "Nao l'éclaireuse",
    summary: "Dissiper les trois nappes de brume avec le Souffle.",
    rewards: { kobans: 40, xp: 65 },
  },
  q9: {
    id: "q9",
    title: "Le hibou-lanterne",
    giver: "tamako",
    giverName: "Tamako",
    summary: "Apprivoiser le hibou-lanterne posé sur sa souche, près du sanctuaire.",
    rewards: { kobans: 35, xp: 60, items: [{ id: "baie", count: 2 }] },
  },
  q10: {
    id: "q10",
    title: "Les lanternes des sources",
    giver: "aki",
    giverName: "Aki",
    summary: "Rallumer les trois lanternes des sources avec le Feu-follet.",
    rewards: { kobans: 50, xp: 90 },
  },
  q11: {
    id: "q11",
    title: "La lettre pour Yukimura",
    giver: "sayuri",
    giverName: "Ancienne Sayuri",
    summary: "Porter la lettre de Sayuri à l'Ancienne Yukino, au village de Yukimura, au nord des sources.",
    minLevel: 3,
    after: ["q4"],
    gives: [{ id: "lettre", count: 1 }],
    rewards: { kobans: 40, xp: 200, items: [{ id: "baie", count: 1 }] },
    steps: [
      { text: "Remettre la lettre à l'Ancienne Yukino, à Yukimura", npc: "yukino", consume: [{ id: "lettre", count: 1 }] },
      {
        text: "Glacer les trois cristaux de givre avec le Souffle de givre (T)",
        auto: (s) => frostCrystals(s) >= 3,
        progress: (s) => ({ current: frostCrystals(s), total: 3 }),
      },
      { text: "Apporter un cristal de givre à Tsuru, la marchande de Yukimura", npc: "tsuru", consume: [{ id: "cristal", count: 1 }] },
      { text: "Revenir voir l'Ancienne Sayuri, à Vicus Kitsune", auto: () => true },
    ],
  },
  q12: {
    id: "q12",
    title: "Le sablier de givre",
    giver: "yukino",
    giverName: "Ancienne Yukino",
    summary: "Apporter le sablier de givre à l'Ancienne Hoshi, à Akatsuki, à l'est de la colline aux carillons.",
    minLevel: 4,
    after: ["q11"],
    gives: [{ id: "sablier", count: 1 }],
    rewards: { kobans: 50, xp: 260, items: [{ id: "baie", count: 2 }] },
    steps: [
      { text: "Remettre le sablier à l'Ancienne Hoshi, à Akatsuki", npc: "hoshi", consume: [{ id: "sablier", count: 1 }] },
      {
        text: "Réveiller les trois miroirs d'aurore avec l'Éclat de miroir (Y)",
        auto: (s) => mirrorsAwake(s) >= 3,
        progress: (s) => ({ current: mirrorsAwake(s), total: 3 }),
      },
      { text: "Demander à l'Ancienne Hoshi où se cache la graine d'aurore", npc: "hoshi" },
      { text: "Fouiller la cachette indiquée par Hoshi avec le Flair du familier (R)", auto: (s) => Boolean(s.flags.cache_3) },
      { text: "Revenir voir l'Ancienne Yukino, à Yukimura", auto: () => true },
    ],
  },
  q13: {
    id: "q13",
    title: "Les lanternes célestes",
    giver: "hoshi",
    giverName: "Ancienne Hoshi",
    summary: "Préparer les lanternes célestes avec Sumire, puis les allumer au-dessus d'Akatsuki et de Yukimura.",
    minLevel: 6,
    after: ["q12"],
    needsItem: { id: "graine", count: 1 },
    rewards: { kobans: 60, xp: 280, items: [{ id: "baie", count: 2 }] },
    steps: [
      {
        text: "Cueillir deux feuilles de thé au verger de l'ouest",
        auto: (s) => itemCount(s, "the") >= 2,
        progress: (s) => ({ current: Math.min(2, itemCount(s, "the")), total: 2 }),
      },
      {
        text: "Apporter la graine d'aurore et deux feuilles de thé à Sumire, à Akatsuki",
        npc: "sumire",
        consume: [{ id: "graine", count: 1 }, { id: "the", count: 2 }],
      },
      {
        text: "Allumer les trois lanternes célestes d'Akatsuki avec la Lueur d'aurore (U)",
        auto: (s) => skyLanternsLit(s, 2, 4) >= 3,
        progress: (s) => ({ current: skyLanternsLit(s, 2, 4), total: 3 }),
      },
      {
        text: "Allumer les deux lanternes célestes de Yukimura avec la Lueur d'aurore (U)",
        auto: (s) => skyLanternsLit(s, 0, 1) >= 2,
        progress: (s) => ({ current: skyLanternsLit(s, 0, 1), total: 2 }),
      },
      { text: "Revenir voir l'Ancienne Hoshi, à Akatsuki", auto: () => true },
    ],
  },
  q14: {
    id: "q14",
    title: "Le Tambour d'or",
    giver: "tobio",
    giverName: "Tobio",
    summary: "Retrouver le Tambour d'or de Yukimura en suivant les énigmes des habitants du pays.",
    minLevel: 7,
    after: ["q13"],
    rewards: { kobans: 65, xp: 300, items: [{ id: "baie", count: 2 }] },
    steps: [
      { text: "Demander à Yuzu, au salon de thé, où se trouve le Tambour d'or", npc: "yuzu" },
      { text: "Poser l'énigme à Tetsu, le forgeron du bocage", npc: "tetsu" },
      { text: "Poser l'énigme à Haru, sur la colline aux carillons", npc: "haru" },
      { text: "Fouiller la cachette au pied de l'arbre sacré avec le Flair du familier (R)", auto: (s) => Boolean(s.flags.cache_1) },
      { text: "Revenir voir Tobio, à Yukimura", auto: () => true },
    ],
  },
  q15: {
    id: "q15",
    title: "La fête des lanternes",
    giver: "sayuri",
    giverName: "Ancienne Sayuri",
    summary: "Préparer la fête : faire vibrer les tambours de Yukimura et d'Akatsuki, puis allumer la grande lanterne de la place.",
    minLevel: 8,
    after: ["q14"],
    gives: [{ id: "lanterne_fete", count: 1 }],
    rewards: { kobans: 80, xp: 340, items: [{ id: "baie", count: 2 }] },
    steps: [
      {
        text: "Faire vibrer les deux tambours de Yukimura avec la Mélodie du tambour (B)",
        auto: (s) => drumsBeaten(s, 0, 1) >= 2,
        progress: (s) => ({ current: drumsBeaten(s, 0, 1), total: 2 }),
      },
      {
        text: "Faire vibrer les deux tambours d'Akatsuki avec la Mélodie du tambour (B)",
        auto: (s) => drumsBeaten(s, 2, 3) >= 2,
        progress: (s) => ({ current: drumsBeaten(s, 2, 3), total: 2 }),
      },
      { text: "Allumer la grande lanterne de la place avec la Lueur d'aurore (U)", auto: (s) => Boolean(s.flags.festival_lantern) },
      { text: "Revenir voir l'Ancienne Sayuri", auto: () => true },
    ],
  },
  q16: {
    id: "q16",
    title: "Le vœu du Grand Renard",
    giver: "sayuri",
    giverName: "Ancienne Sayuri",
    summary: "Présenter le cristal de givre à Yukino et Hoshi, faire vibrer les tambours du sanctuaire et allumer la lanterne du vœu.",
    minLevel: 9,
    after: ["q15"],
    needsItem: { id: "cristal", count: 1 },
    rewards: { kobans: 120, xp: 420 },
    steps: [
      { text: "Montrer le cristal de givre à l'Ancienne Yukino, à Yukimura", npc: "yukino" },
      { text: "Montrer le cristal de givre à l'Ancienne Hoshi, à Akatsuki", npc: "hoshi" },
      {
        text: "Faire vibrer les deux tambours du sanctuaire avec la Mélodie du tambour (B)",
        auto: (s) => drumsBeaten(s, 4, 5) >= 2,
        progress: (s) => ({ current: drumsBeaten(s, 4, 5), total: 2 }),
      },
      { text: "Allumer la lanterne du vœu près du sanctuaire avec la Lueur d'aurore (U)", auto: (s) => Boolean(s.flags.wish_lantern) },
      { text: "Revenir voir l'Ancienne Sayuri", auto: () => true },
    ],
  },
};

export const QUEST_ORDER: QuestId[] = [
  "q1", "q2", "q5", "q3", "q4", "q9", "q6", "q7", "q8", "q10", "q11", "q12", "q13", "q14", "q15", "q16",
];

/** Quetes de la nouvelle chaine, construites par etapes (q11 a q16). */
export const STEP_QUEST_IDS: QuestId[] = ["q11", "q12", "q13", "q14", "q15", "q16"];

export interface Objective {
  text: string;
  current: number;
  total: number;
  done: boolean;
  count?: boolean;
}

// --- Familiers ------------------------------------------------------------------------

export type FamiliarSpecies = "renardeau" | "hibou";

export interface PelageDef {
  id: string;
  name: string;
  color: string;
}

export interface FamiliarSpeciesDef {
  id: FamiliarSpecies;
  name: string;
  shortName: string;
  desc: string;
  pelages: PelageDef[];
  food: ItemId;
  foodNeeded: number;
}

export const FAMILIAR_SPECIES: Record<FamiliarSpecies, FamiliarSpeciesDef> = {
  renardeau: {
    id: "renardeau",
    name: "Renardeau des brumes",
    shortName: "Renardeau",
    desc: "Un petit renard curieux au pelage doux. Son feu-follet éveille les braseros du sanctuaire.",
    pelages: [
      { id: "roux", name: "Roux", color: FUR_ROUX },
      { id: "argente", name: "Argenté", color: FUR_ARGENTE },
      { id: "nuit", name: "Nuit", color: FUR_NUIT },
    ],
    food: "baie",
    foodNeeded: 3,
  },
  hibou: {
    id: "hibou",
    name: "Hibou-lanterne",
    shortName: "Hibou",
    desc: "Une chouette ronde qui veille sur le sanctuaire. Il suit son maître d'un vol silencieux.",
    pelages: [
      { id: "ocre", name: "Ocre", color: HIBOU_OCRE },
      { id: "neige", name: "Neige", color: HIBOU_NEIGE },
      { id: "nuit", name: "Nuit", color: HIBOU_NUIT },
    ],
    food: "baie",
    foodNeeded: 2,
  },
};

export interface Familiar {
  uid: string;
  species: FamiliarSpecies;
  name: string;
  pelage: number;
  active: boolean;
}

export const MAX_ACTIVE_FAMILIARS = 5;
export const FAMILIAR_SELL_PRICE = 12;
export const SHOP_BAIE_PRICE = 6;
export const SHOP_BELL_PRICE = 15;

// --- Apparence et presets de creation --------------------------------------------------

/** Couvre-chefs disponibles a la creation, completes par les chapeaux achetes en boutique. */
export type HatId = "none" | "bandeau" | "kasa" | "pointu" | "casque" | "couronne" | "capeline" | "bonnet" | "chapeau_fete";
/** Vetements disponibles a la creation, completes par les tenues achetees en boutique. */
export type OutfitId = "robe" | "haori" | "cape" | "armure" | "tunique" | "tablier" | "manteau" | "kimono";
/** Silhouettes (formes de corps) disponibles a la creation. */
export type BodyId = "svelte" | "standard" | "rond" | "grand";
/** Variantes de queue du kitsune. */
export type TailId = "simple" | "double" | "triple" | "panache";
/** Variantes d'oreilles du kitsune. */
export type EarsId = "droites" | "longues" | "tombantes" | "rondes";
/** Accessoires coherents avec l'univers (village, sorcier, familiers, lanternes, bois, sanctuaire). */
export type AccessoryId = "none" | "lanterne" | "grelot" | "baton" | "sac" | "foulard" | "moufles" | "eventail";

/** Vetements achetes en boutique (chapeaux, tenues, accessoires). */
export type ClothingId = "capeline" | "bonnet" | "chapeau_fete" | "tablier" | "manteau" | "kimono" | "foulard" | "moufles" | "eventail";
export type ClothingKind = "hat" | "outfit" | "accessory";
/** Boutiques du monde : Vicus Kitsune (Kenta), Yukimura (Tsuru), Akatsuki (Sumire). */
export type ShopId = "kenta" | "tsuru" | "sumire";

export interface ChoiceDef<T extends string> {
  id: T;
  name: string;
}

export const HAT_CHOICES: ChoiceDef<HatId>[] = [
  { id: "none", name: "Aucun" },
  { id: "bandeau", name: "Bandeau" },
  { id: "kasa", name: "Kasa" },
  { id: "pointu", name: "Chapeau pointu" },
  { id: "casque", name: "Casque" },
  { id: "couronne", name: "Couronne" },
];

export const OUTFIT_CHOICES: ChoiceDef<OutfitId>[] = [
  { id: "robe", name: "Robe" },
  { id: "haori", name: "Haori" },
  { id: "cape", name: "Cape" },
  { id: "armure", name: "Armure" },
  { id: "tunique", name: "Tunique" },
];

export const BODY_CHOICES: ChoiceDef<BodyId>[] = [
  { id: "svelte", name: "Svelte" },
  { id: "standard", name: "Standard" },
  { id: "rond", name: "Rond" },
  { id: "grand", name: "Grand" },
];

export const TAIL_CHOICES: ChoiceDef<TailId>[] = [
  { id: "simple", name: "Simple" },
  { id: "double", name: "Double" },
  { id: "triple", name: "Triple" },
  { id: "panache", name: "Panache" },
];

export const EARS_CHOICES: ChoiceDef<EarsId>[] = [
  { id: "droites", name: "Droites" },
  { id: "longues", name: "Longues" },
  { id: "tombantes", name: "Tombantes" },
  { id: "rondes", name: "Rondes" },
];

export const ACCESSORY_CHOICES: ChoiceDef<AccessoryId>[] = [
  { id: "none", name: "Aucun" },
  { id: "lanterne", name: "Lanterne à la ceinture" },
  { id: "grelot", name: "Collier à grelot" },
  { id: "baton", name: "Bâton de feu-follet" },
  { id: "sac", name: "Sac de cueillette" },
];

// --- Vetements achetes en boutique --------------------------------------------------------

export interface ClothingDef {
  id: ClothingId;
  kind: ClothingKind;
  name: string;
  desc: string;
  price: number;
  minLevel: number;
  shop: ShopId;
}

/**
 * Articles d'habillement vendus dans les trois boutiques. Prix et niveaux sont
 * croissants d'un village a l'autre : les premieres pieces sont accessibles avec
 * les kobans des premieres quetes.
 */
export const CLOTHING: Record<ClothingId, ClothingDef> = {
  foulard:    { id: "foulard",    kind: "accessory", name: "Foulard de renard",  desc: "Un foulard rouge noué autour du cou.",               price: 16, minLevel: 1, shop: "kenta" },
  capeline:   { id: "capeline",   kind: "hat",       name: "Capeline de paille", desc: "Un large chapeau de paille tressée.",                price: 22, minLevel: 1, shop: "kenta" },
  tablier:    { id: "tablier",    kind: "outfit",    name: "Tablier de village", desc: "Un tablier clair noué par-dessus la robe.",          price: 30, minLevel: 1, shop: "kenta" },
  moufles:    { id: "moufles",    kind: "accessory", name: "Moufles de neige",   desc: "Des moufles douillettes contre le froid de Yukimura.", price: 24, minLevel: 3, shop: "tsuru" },
  bonnet:     { id: "bonnet",     kind: "hat",       name: "Bonnet de neige",    desc: "Un bonnet chaud bordé de fourrure blanche.",         price: 30, minLevel: 3, shop: "tsuru" },
  chapeau_fete: { id: "chapeau_fete", kind: "hat",   name: "Chapeau de fête",    desc: "Un chapeau orné de rubans dorés d'Akatsuki.",        price: 38, minLevel: 5, shop: "sumire" },
  manteau:    { id: "manteau",    kind: "outfit",    name: "Manteau de givre",   desc: "Un manteau bleu glacé, brodé de flocons.",           price: 42, minLevel: 4, shop: "tsuru" },
  eventail:   { id: "eventail",   kind: "accessory", name: "Éventail d'aurore",  desc: "Un éventail rose et or qui attrape la lumière.",     price: 30, minLevel: 5, shop: "sumire" },
  kimono:     { id: "kimono",     kind: "outfit",    name: "Kimono d'aurore",    desc: "Un kimono précieux aux reflets du matin.",           price: 54, minLevel: 6, shop: "sumire" },
};

export const CLOTHING_ORDER: ClothingId[] = [
  "foulard", "capeline", "tablier", "moufles", "bonnet", "chapeau_fete", "manteau", "eventail", "kimono",
];

export interface ShopDef {
  id: ShopId;
  keeper: string;
  title: string;
}

export const SHOPS: Record<ShopId, ShopDef> = {
  kenta: { id: "kenta", keeper: "kenta", title: "Étal de Kenta" },
  tsuru: { id: "tsuru", keeper: "tsuru", title: "Échoppe de Tsuru" },
  sumire: { id: "sumire", keeper: "sumire", title: "Boutique de Sumire" },
};

export function clothingOfKind(kind: ClothingKind): ClothingId[] {
  return CLOTHING_ORDER.filter((id) => CLOTHING[id].kind === kind);
}

export function shopStock(shop: ShopId): ClothingId[] {
  return CLOTHING_ORDER.filter((id) => CLOTHING[id].shop === shop);
}

/** Quatre couleurs par defaut pour la ceinture et le col ; le selecteur libre (HSL) permet toutes les autres. */
export const SASH_CHOICES = [
  { name: "Or", color: SASH_GOLD },
  { name: "Crème", color: SASH_CREAM },
  { name: "Rose", color: SASH_ROSE },
  { name: "Sarcelle", color: ROBE_TEAL },
];

/** Quatre couleurs d'yeux proposees par defaut ; le selecteur libre (HSL) permet toutes les autres. */
export const EYE_CHOICES = [
  { id: "encre", name: "Encre", color: INK },
  { id: "ambre", name: "Ambre", color: "#d99a3d" },
  { id: "emeraude", name: "Émeraude", color: "#3fa37a" },
  { id: "azur", name: "Azur", color: "#4a86d8" },
];

export const DEFAULT_EYE = INK;

/** Apparence par defaut d'un personnage (reprend le look historique du joueur). */
export const DEFAULT_APPEARANCE: {
  eye: string;
  hat: HatId;
  outfit: OutfitId;
  accessory: AccessoryId;
  body: BodyId;
  tail: TailId;
  ears: EarsId;
} = {
  eye: DEFAULT_EYE,
  hat: "bandeau",
  outfit: "robe",
  accessory: "none",
  body: "standard",
  tail: "simple",
  ears: "droites",
};

export interface OutfitLook {
  fur: string;
  robe: string;
  sash: string;
  eye: string;
  hat: HatId;
  outfit: OutfitId;
  accessory: AccessoryId;
  body: BodyId;
  tail: TailId;
  ears: EarsId;
}

export interface PresetDef extends OutfitLook {
  id: string;
  name: string;
  title: string;
  desc: string;
}

export const PRESETS: PresetDef[] = [
  {
    id: "akira", name: "Akira", title: "l'intrépide", desc: "Pelage roux, robe vermillon.",
    fur: FUR_ROUX, robe: ROBE_CORAIL, sash: SASH_GOLD,
    eye: INK, hat: "bandeau", outfit: "robe", accessory: "none", body: "standard", tail: "simple", ears: "droites",
  },
  {
    id: "kohaku", name: "Kohaku", title: "le rêveur", desc: "Pelage ambré, robe indigo.",
    fur: FUR_AMBRE, robe: ROBE_INDIGO, sash: SASH_GOLD,
    eye: "#4a86d8", hat: "kasa", outfit: "haori", accessory: "sac", body: "svelte", tail: "double", ears: "longues",
  },
  {
    id: "yuki", name: "Yuki", title: "la malicieuse", desc: "Pelage argenté, robe prune.",
    fur: FUR_ARGENTE, robe: ROBE_PRUNE, sash: SASH_GOLD,
    eye: "#d99a3d", hat: "couronne", outfit: "cape", accessory: "grelot", body: "grand", tail: "panache", ears: "tombantes",
  },
];

export const FUR_CHOICES = [
  { name: "Roux", color: FUR_ROUX },
  { name: "Argenté", color: FUR_ARGENTE },
  { name: "Ambré", color: FUR_AMBRE },
  { name: "Nuit", color: FUR_NUIT },
];

export const ROBE_CHOICES = [
  { name: "Vermillon", color: ROBE_CORAIL },
  { name: "Indigo", color: ROBE_INDIGO },
  { name: "Prune", color: ROBE_PRUNE },
  { name: "Mousse", color: ROBE_MOUSSE },
];

export const START_KOBANS = 12;
export const START_BAIES = 1;
export const BUSH_BERRIES = 2;
export const HERBS_NEEDED = 4;
export const LANTERNS_TOTAL = 3;
export const BRAZIERS_TOTAL = 3;
export const TEA_TOTAL = 4;
export const CHIMES_TOTAL = 3;
export const FLOWERS_TOTAL = 3;
export const MISTS_TOTAL = 3;
export const SOURCE_LANTERNS_TOTAL = 3;
export const SELL_FAMILIAR_PRICE = FAMILIAR_SELL_PRICE;

/** Sorts du sorcier : les trois premiers sont connus d'emblee, les quatre suivants se debloquent par niveau. */
export type SpellId = "feu" | "souffle" | "lueur" | "givre" | "eclat" | "aurore" | "melodie";
export const SPELL_IDS: SpellId[] = ["feu", "souffle", "lueur", "givre", "eclat", "aurore", "melodie"];

/** Niveau a partir duquel chaque sort est disponible (les sorts historiques restent libres). */
export const SPELL_UNLOCK: Record<SpellId, number> = {
  feu: 1, souffle: 1, lueur: 1, givre: 2, eclat: 4, aurore: 6, melodie: 8,
};

export interface SpellInfo {
  name: string;
  desc: string;
  glyph: string;
  /** Touche de clavier associee. */
  key: string;
  color: string;
}

export const SPELL_INFO: Record<SpellId, SpellInfo> = {
  feu: { name: "Feu-follet", desc: "Rallume les lanternes du village et des sources.", glyph: "✹", key: "F", color: "#ffe9a8" },
  souffle: { name: "Souffle", desc: "Fait chanter les carillons et dissipe les nappes de brume.", glyph: "≋", key: "G", color: "#d9f3e6" },
  lueur: { name: "Lueur", desc: "Fait éclore les fleurs de lune des sources.", glyph: "✧", key: "H", color: "#d6e4ff" },
  givre: { name: "Souffle de givre", desc: "Glace les cristaux de givre de Yukimura.", glyph: "❄", key: "T", color: "#d6ecff" },
  eclat: { name: "Éclat de miroir", desc: "Réveille les miroirs d'aurore d'Akatsuki.", glyph: "✦", key: "Y", color: "#ffe4b8" },
  aurore: { name: "Lueur d'aurore", desc: "Allume les lanternes célestes et les lanternes de fête.", glyph: "✺", key: "U", color: "#ffe1f0" },
  melodie: { name: "Mélodie du tambour", desc: "Fait vibrer les tambours de fête.", glyph: "♪", key: "B", color: "#e6d6ff" },
};

/** Talents du familier debloques par niveau (3, 5, 7, 9 et 10). */
export type TalentId = "flair" | "recolte" | "elan" | "grand_flair" | "benediction";

export interface TalentInfo {
  id: TalentId;
  name: string;
  desc: string;
  unlock: number;
  glyph: string;
}

export const TALENT_INFO: Record<TalentId, TalentInfo> = {
  flair: {
    id: "flair", name: "Flair du familier", unlock: 3, glyph: "❖",
    desc: "Le familier (touche R) renifle les cachettes secrètes et les fouille.",
  },
  recolte: {
    id: "recolte", name: "Récolte abondante", unlock: 5, glyph: "❀",
    desc: "+1 herbe-lune, +1 feuille de thé et +1 cristal de givre à chaque récolte.",
  },
  elan: {
    id: "elan", name: "Élan kitsune", unlock: 7, glyph: "➤",
    desc: "Déplacement 10 % plus rapide ; le familier se recharge plus vite.",
  },
  grand_flair: {
    id: "grand_flair", name: "Grand flair", unlock: 9, glyph: "❖",
    desc: "Le familier renifle les cachettes de plus loin et y trouve une baie de plus.",
  },
  benediction: {
    id: "benediction", name: "Bénédiction du Grand Renard", unlock: 10, glyph: "✺",
    desc: "Sorts et familier se rechargent 25 % plus vite ; le familier brille d'un halo doré.",
  },
};

export const TALENT_IDS: TalentId[] = ["flair", "recolte", "elan", "grand_flair", "benediction"];

export interface LevelPerk {
  level: number;
  kind: "spell" | "talent";
  id: string;
  name: string;
  desc: string;
  glyph: string;
}

/** Deblocage visible a chaque palier (annonce de niveau, journal, aide). */
export const LEVEL_PERKS: LevelPerk[] = [
  { level: 2, kind: "spell", id: "givre", name: SPELL_INFO.givre.name, desc: SPELL_INFO.givre.desc, glyph: SPELL_INFO.givre.glyph },
  { level: 3, kind: "talent", id: "flair", name: TALENT_INFO.flair.name, desc: TALENT_INFO.flair.desc, glyph: TALENT_INFO.flair.glyph },
  { level: 4, kind: "spell", id: "eclat", name: SPELL_INFO.eclat.name, desc: SPELL_INFO.eclat.desc, glyph: SPELL_INFO.eclat.glyph },
  { level: 5, kind: "talent", id: "recolte", name: TALENT_INFO.recolte.name, desc: TALENT_INFO.recolte.desc, glyph: TALENT_INFO.recolte.glyph },
  { level: 6, kind: "spell", id: "aurore", name: SPELL_INFO.aurore.name, desc: SPELL_INFO.aurore.desc, glyph: SPELL_INFO.aurore.glyph },
  { level: 7, kind: "talent", id: "elan", name: TALENT_INFO.elan.name, desc: TALENT_INFO.elan.desc, glyph: TALENT_INFO.elan.glyph },
  { level: 8, kind: "spell", id: "melodie", name: SPELL_INFO.melodie.name, desc: SPELL_INFO.melodie.desc, glyph: SPELL_INFO.melodie.glyph },
  { level: 9, kind: "talent", id: "grand_flair", name: TALENT_INFO.grand_flair.name, desc: TALENT_INFO.grand_flair.desc, glyph: TALENT_INFO.grand_flair.glyph },
  { level: 10, kind: "talent", id: "benediction", name: TALENT_INFO.benediction.name, desc: TALENT_INFO.benediction.desc, glyph: TALENT_INFO.benediction.glyph },
];

export function perksAtLevel(level: number): LevelPerk[] {
  return LEVEL_PERKS.filter((p) => p.level === level);
}

export function hasSpell(state: GameState, id: SpellId): boolean {
  return state.level >= SPELL_UNLOCK[id];
}

export function hasTalent(state: GameState, id: TalentId): boolean {
  return state.level >= TALENT_INFO[id].unlock;
}

// --- Etat -------------------------------------------------------------------------------

export interface CharacterInfo extends OutfitLook {
  name: string;
  preset: string;
}

export interface GameState {
  character: CharacterInfo;
  player: { x: number; z: number; facing: number };
  kobans: number;
  xp: number;
  level: number;
  inventory: Partial<Record<ItemId, number>>;
  quests: Record<QuestId, QuestStatus>;
  flags: Record<string, number>;
  familiars: Familiar[];
  bellOwned: boolean;
  bellEquipped: boolean;
  /** Vetements achetes en boutique (chapeaux, tenues, accessoires), a porter depuis la garde-robe. */
  ownedClothes: ClothingId[];
  /** Apparence de creation (couvre-chef, tenue, accessoire) pour revenir a la tenue d'origine. */
  originLook: { hat: HatId; outfit: OutfitId; accessory: AccessoryId };
  /** Terrain deja explore, une case par caractere ('0'/'1'), voir exploration.ts. */
  explored: string;
  playtime: number;
  started: boolean;
}

export const FROST_TOTAL = 3;
export const MIRROR_TOTAL = 3;
export const SKY_LANTERNS_TOTAL = 5;
export const FESTIVAL_DRUMS_TOTAL = 6;
export const CACHES_TOTAL = 4;

export function createInitialState(character: CharacterInfo, playerPos = { x: 0, z: 6.5, facing: Math.PI }): GameState {
  // Une partie commence sans aucun vetement achete : seules des pieces de base sont portees.
  const startLook = ownedClothingLook(lookOfCharacter(character), [], lookOfCharacter(character));
  const startChar: CharacterInfo = { ...character, hat: startLook.hat, outfit: startLook.outfit, accessory: startLook.accessory };
  const state: GameState = {
    character: startChar,
    player: { ...playerPos },
    kobans: START_KOBANS,
    xp: 0,
    level: 1,
    inventory: { baie: START_BAIES },
    quests: {
      q1: "available",
      q2: "available",
      q3: "locked",
      q4: "locked",
      q5: "available",
      q6: "locked",
      q7: "locked",
      q8: "locked",
      q9: "locked",
      q10: "locked",
      q11: "locked",
      q12: "locked",
      q13: "locked",
      q14: "locked",
      q15: "locked",
      q16: "locked",
    },
    flags: {},
    familiars: [],
    bellOwned: false,
    bellEquipped: false,
    ownedClothes: [],
    originLook: { hat: startChar.hat, outfit: startChar.outfit, accessory: startChar.accessory },
    explored: encodeExplored(createExploredGrid(playerPos.x, playerPos.z)),
    playtime: 0,
    started: true,
  };
  for (let i = 0; i < 3; i += 1) state.flags[`lantern_${i}`] = 0;
  for (let i = 0; i < 5; i += 1) state.flags[`herb_${i}`] = 0;
  for (let i = 0; i < 4; i += 1) state.flags[`bush_${i}`] = BUSH_BERRIES;
  for (let i = 0; i < 3; i += 1) state.flags[`brazier_${i}`] = 0;
  for (let i = 0; i < TEA_TOTAL; i += 1) state.flags[`the_${i}`] = 0;
  for (let i = 0; i < CHIMES_TOTAL; i += 1) state.flags[`chime_${i}`] = 0;
  for (let i = 0; i < FLOWERS_TOTAL; i += 1) state.flags[`flower_${i}`] = 0;
  for (let i = 0; i < MISTS_TOTAL; i += 1) state.flags[`mist_${i}`] = 0;
  for (let i = 0; i < SOURCE_LANTERNS_TOTAL; i += 1) state.flags[`slantern_${i}`] = 0;
  for (let i = 0; i < FROST_TOTAL; i += 1) state.flags[`frost_${i}`] = 0;
  for (let i = 0; i < MIRROR_TOTAL; i += 1) state.flags[`mirror_${i}`] = 0;
  for (let i = 0; i < SKY_LANTERNS_TOTAL; i += 1) state.flags[`skylantern_${i}`] = 0;
  for (let i = 0; i < FESTIVAL_DRUMS_TOTAL; i += 1) state.flags[`drum_${i}`] = 0;
  for (let i = 0; i < CACHES_TOTAL; i += 1) state.flags[`cache_${i}`] = 0;
  state.flags.festival_lantern = 0;
  state.flags.wish_lantern = 0;
  state.flags.reveal_yukimura = 0;
  state.flags.reveal_akatsuki = 0;
  state.flags.baies_renardeau = 0;
  state.flags.baies_hibou = 0;
  for (const id of STEP_QUEST_IDS) state.flags[`${id}_step`] = 0;
  return state;
}

// --- Niveaux ------------------------------------------------------------------------------

export const MAX_LEVEL = 10;
export const XP_THRESHOLDS = [0, 50, 130, 260, 450, 650, 880, 1130, 1400, 1700];

export function levelForXp(xp: number): number {
  let lvl = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i += 1) {
    if (xp >= XP_THRESHOLDS[i]) lvl = i + 1;
  }
  return lvl;
}

export function xpProgress(xp: number): { level: number; current: number; needed: number; ratio: number } {
  const level = levelForXp(xp);
  const base = XP_THRESHOLDS[level - 1] ?? 0;
  const next = XP_THRESHOLDS[level];
  if (next === undefined) return { level, current: xp - base, needed: 0, ratio: 1 };
  const span = next - base;
  return { level, current: xp - base, needed: span, ratio: Math.min(1, (xp - base) / span) };
}

// --- Inventaire ---------------------------------------------------------------------------

export function itemCount(state: GameState, id: ItemId): number {
  return state.inventory[id] ?? 0;
}

export function addItem(state: GameState, id: ItemId, count = 1): void {
  state.inventory[id] = itemCount(state, id) + count;
}

export function removeItem(state: GameState, id: ItemId, count = 1): boolean {
  if (itemCount(state, id) < count) return false;
  state.inventory[id] = itemCount(state, id) - count;
  return true;
}

// --- Quetes -------------------------------------------------------------------------------

export function countFlag(state: GameState, prefix: string, total: number): number {
  let n = 0;
  for (let i = 0; i < total; i += 1) {
    if (state.flags[`${prefix}_${i}`]) n += 1;
  }
  return n;
}

export function litLanterns(state: GameState): number {
  return countFlag(state, "lantern", LANTERNS_TOTAL);
}

export function herbsTaken(state: GameState): number {
  return countFlag(state, "herb", 5);
}

export function litBraziers(state: GameState): number {
  return countFlag(state, "brazier", BRAZIERS_TOTAL);
}

export function teaTaken(state: GameState): number {
  return countFlag(state, "the", TEA_TOTAL);
}

export function chimesRung(state: GameState): number {
  return countFlag(state, "chime", CHIMES_TOTAL);
}

export function flowersBloomed(state: GameState): number {
  return countFlag(state, "flower", FLOWERS_TOTAL);
}

export function mistsCleared(state: GameState): number {
  return countFlag(state, "mist", MISTS_TOTAL);
}

export function sourceLanternsLit(state: GameState): number {
  return countFlag(state, "slantern", SOURCE_LANTERNS_TOTAL);
}

export function frostCrystals(state: GameState): number {
  return countFlag(state, "frost", FROST_TOTAL);
}

export function mirrorsAwake(state: GameState): number {
  return countFlag(state, "mirror", MIRROR_TOTAL);
}

/** Lanternes celestes allumees entre les indices `from` et `to` inclus (0-1 Yukimura, 2-4 Akatsuki). */
export function skyLanternsLit(state: GameState, from: number, to: number): number {
  let n = 0;
  for (let i = from; i <= to; i += 1) if (state.flags[`skylantern_${i}`]) n += 1;
  return n;
}

/** Tambours fait vibrer entre les indices `from` et `to` inclus (0-1 Yukimura, 2-3 Akatsuki, 4-5 sanctuaire). */
export function drumsBeaten(state: GameState, from: number, to: number): number {
  let n = 0;
  for (let i = from; i <= to; i += 1) if (state.flags[`drum_${i}`]) n += 1;
  return n;
}

export function renardeauTamed(state: GameState): boolean {
  return (state.flags.renardeau_tamed ?? 0) > 0;
}

export function hibouTamed(state: GameState): boolean {
  return (state.flags.hibou_tamed ?? 0) > 0;
}

export function activeFamiliars(state: GameState): Familiar[] {
  return state.familiars.filter((f) => f.active);
}

export function inactiveFamiliars(state: GameState): Familiar[] {
  return state.familiars.filter((f) => !f.active);
}

/** Met a jour les statuts active -> ready quand les objectifs sont remplis. Retourne les quetes devenues prets. */
export function refreshQuests(state: GameState): QuestId[] {
  const becameReady: QuestId[] = [];
  const check = (id: QuestId, ready: boolean) => {
    if (state.quests[id] === "active" && ready) {
      state.quests[id] = "ready";
      becameReady.push(id);
    }
  };
  check("q1", litLanterns(state) >= LANTERNS_TOTAL);
  check("q2", herbsTaken(state) >= HERBS_NEEDED);
  check("q3", renardeauTamed(state));
  check("q4", litBraziers(state) >= BRAZIERS_TOTAL);
  check("q5", teaTaken(state) >= TEA_TOTAL);
  check("q6", chimesRung(state) >= CHIMES_TOTAL);
  check("q7", flowersBloomed(state) >= FLOWERS_TOTAL);
  check("q8", mistsCleared(state) >= MISTS_TOTAL);
  check("q9", hibouTamed(state));
  check("q10", sourceLanternsLit(state) >= SOURCE_LANTERNS_TOTAL);
  for (const id of STEP_QUEST_IDS) {
    const def = QUESTS[id];
    if (state.quests[id] !== "active" || !def.steps) continue;
    advanceAutomatic(state, id);
    check(id, questStep(state, id) >= def.steps.length);
  }
  return becameReady;
}

/** Etape courante (index) d'une quete a etapes : drapeau `qN_step`, 0 par defaut. */
export function questStep(state: GameState, id: QuestId): number {
  return state.flags[`${id}_step`] ?? 0;
}

/** Etape courante d'une quete a etapes active (null si terminee, prete ou sans etapes). */
export function currentQuestStep(state: GameState, id: QuestId): { index: number; step: QuestStepDef } | null {
  const def = QUESTS[id];
  if (!def.steps || state.quests[id] !== "active") return null;
  const index = questStep(state, id);
  const step = def.steps[index];
  return step ? { index, step } : null;
}

/**
 * Quete a etapes dont l'etape de dialogue courante attend `npcId`.
 * Sert aux marqueurs de PNJ et aux choix de dialogue « story ».
 */
export function activeStepQuestForNpc(state: GameState, npcId: string): { id: QuestId; index: number } | null {
  for (const id of STEP_QUEST_IDS) {
    const cur = currentQuestStep(state, id);
    if (cur && cur.step.npc === npcId) return { id, index: cur.index };
  }
  return null;
}

/** Franchit les etapes automatiques consecutives dont la condition est deja remplie. */
function advanceAutomatic(state: GameState, id: QuestId): boolean {
  const def = QUESTS[id];
  const steps = def.steps;
  if (!steps || state.quests[id] !== "active") return false;
  let idx = questStep(state, id);
  let changed = false;
  while (idx < steps.length) {
    const step = steps[idx];
    if (!step.auto || !step.auto(state)) break;
    idx += 1;
    changed = true;
  }
  if (changed) state.flags[`${id}_step`] = idx;
  return changed;
}

/**
 * Franchit une etape de dialogue : verifie le statut et l'index, remet les objets
 * demandes au PNJ, avance d'une etape puis enchaine les etapes automatiques.
 */
export function storyAdvance(state: GameState, id: QuestId, stepIndex: number): boolean {
  if (state.quests[id] !== "active") return false;
  const def = QUESTS[id];
  const steps = def.steps;
  if (!steps) return false;
  if (questStep(state, id) !== stepIndex) return false;
  const step = steps[stepIndex];
  if (!step.npc) return false;
  if (step.consume) {
    for (const c of step.consume) {
      if (itemCount(state, c.id) < c.count) return false;
    }
    for (const c of step.consume) removeItem(state, c.id, c.count);
  }
  state.flags[`${id}_step`] = stepIndex + 1;
  advanceAutomatic(state, id);
  refreshQuests(state);
  return true;
}

/** Vrai si le niveau, les quetes prealables et l'objet demande permettent d'accepter la quete. */
export function questRequirementsMet(state: GameState, id: QuestId): boolean {
  const def = QUESTS[id];
  if (def.minLevel !== undefined && state.level < def.minLevel) return false;
  if (def.after) {
    for (const a of def.after) if (state.quests[a] !== "done") return false;
  }
  if (def.needsItem && itemCount(state, def.needsItem.id) < def.needsItem.count) return false;
  return true;
}

/**
 * Ouvre les quetes dont le prealable est deja accompli (drapeaux ou quetes terminees).
 * Idempotent : sert aussi a la mise a niveau douce des anciennes sauvegardes.
 */
export function reconcileUnlocks(state: GameState): void {
  const open = (id: QuestId) => {
    if (state.quests[id] === "locked") state.quests[id] = "available";
  };
  if (state.quests.q1 === "done") open("q3");
  if (state.quests.q3 === "done") {
    open("q4");
    open("q9");
  }
  if (state.quests.q4 === "done") {
    open("q6");
    open("q7");
  }
  if (state.quests.q6 === "done") open("q8");
  if (state.quests.q7 === "done") open("q10");
  for (const id of STEP_QUEST_IDS) {
    if (state.quests[id] !== "locked") continue;
    if (questRequirementsMet(state, id)) open(id);
  }
}

export function acceptQuest(state: GameState, id: QuestId): boolean {
  if (state.quests[id] !== "available") return false;
  const def = QUESTS[id];
  if (!questRequirementsMet(state, id)) return false;
  state.quests[id] = "active";
  if (def.gives) {
    for (const g of def.gives) addItem(state, g.id, g.count);
  }
  if (def.steps) state.flags[`${id}_step`] = 0;
  advanceAutomatic(state, id);
  refreshQuests(state);
  return true;
}

export interface QuestRewardSummary {
  kobans: number;
  xp: number;
  items: { id: ItemId; count: number }[];
  leveledUp: boolean;
  newLevel: number;
  /** Deblocages apportes par le ou les niveaux gagnes. */
  newUnlocks: LevelPerk[];
  /** Quetes devenues disponibles a la suite de celle-ci. */
  openedQuests: QuestId[];
}

export function finishQuest(state: GameState, id: QuestId): QuestRewardSummary | null {
  if (state.quests[id] !== "ready") return null;
  state.quests[id] = "done";
  const def = QUESTS[id];
  state.kobans += def.rewards.kobans;
  const before = state.level;
  state.xp += def.rewards.xp;
  state.level = levelForXp(state.xp);
  const items = def.rewards.items ?? [];
  for (const it of items) addItem(state, it.id, it.count);
  // Deblocages (chaine des quetes, y compris les nouvelles)
  const wasOpen = new Set(QUEST_ORDER.filter((q) => state.quests[q] !== "locked"));
  reconcileUnlocks(state);
  const openedQuests = QUEST_ORDER.filter((q) => !wasOpen.has(q) && state.quests[q] !== "locked");
  const newUnlocks = state.level > before ? LEVEL_PERKS.filter((p) => p.level > before && p.level <= state.level) : [];
  return {
    kobans: def.rewards.kobans,
    xp: def.rewards.xp,
    items,
    leveledUp: state.level > before,
    newLevel: state.level,
    newUnlocks,
    openedQuests,
  };
}

export function getObjectives(state: GameState, id: QuestId): Objective[] {
  const status = state.quests[id];
  if (status === "done") return [];
  switch (id) {
    case "q1": {
      const lit = Math.min(LANTERNS_TOTAL, litLanterns(state));
      return [
        { text: "Rallumer les lanternes du village avec Feu-follet (F)", current: lit, total: LANTERNS_TOTAL, done: lit >= LANTERNS_TOTAL, count: true },
        { text: "Revenir voir l'Ancienne Sayuri", current: 0, total: 1, done: false },
      ];
    }
    case "q2": {
      const herbs = Math.min(HERBS_NEEDED, herbsTaken(state));
      return [
        { text: "Cueillir des herbes-lune dans le bois", current: herbs, total: HERBS_NEEDED, done: herbs >= HERBS_NEEDED, count: true },
        { text: "Rapporter les herbes à Hana", current: 0, total: 1, done: false },
      ];
    }
    case "q3": {
      const tamed = renardeauTamed(state);
      const progress = tamed ? 3 : Math.min(3, state.flags.baies_renardeau ?? 0);
      return [
        { text: "Apprivoiser le renardeau avec des baies", current: progress, total: 3, done: tamed, count: true },
        { text: "Revenir voir Tamako à l'animalerie", current: 0, total: 1, done: false },
      ];
    }
    case "q4": {
      const lit = Math.min(BRAZIERS_TOTAL, litBraziers(state));
      return [
        { text: "Éveiller les braseros du sanctuaire avec votre familier (R)", current: lit, total: BRAZIERS_TOTAL, done: lit >= BRAZIERS_TOTAL, count: true },
        { text: "Revenir voir l'Ancienne Sayuri", current: 0, total: 1, done: false },
      ];
    }
    case "q5": {
      const tea = Math.min(TEA_TOTAL, teaTaken(state));
      return [
        { text: "Cueillir des feuilles de thé sur les théiers du verger", current: tea, total: TEA_TOTAL, done: tea >= TEA_TOTAL, count: true },
        { text: "Rapporter les feuilles à Yuzu, au salon de thé", current: 0, total: 1, done: false },
      ];
    }
    case "q6": {
      const rung = Math.min(CHIMES_TOTAL, chimesRung(state));
      return [
        { text: "Faire chanter les carillons de la colline avec le Souffle (G)", current: rung, total: CHIMES_TOTAL, done: rung >= CHIMES_TOTAL, count: true },
        { text: "Revenir voir Haru, sur la colline", current: 0, total: 1, done: false },
      ];
    }
    case "q7": {
      const bloom = Math.min(FLOWERS_TOTAL, flowersBloomed(state));
      return [
        { text: "Faire éclore les fleurs de lune avec la Lueur (H)", current: bloom, total: FLOWERS_TOTAL, done: bloom >= FLOWERS_TOTAL, count: true },
        { text: "Revenir voir Aki, aux sources", current: 0, total: 1, done: false },
      ];
    }
    case "q8": {
      const cleared = Math.min(MISTS_TOTAL, mistsCleared(state));
      return [
        { text: "Dissiper les nappes de brume avec le Souffle (G)", current: cleared, total: MISTS_TOTAL, done: cleared >= MISTS_TOTAL, count: true },
        { text: "Revenir voir Nao l'éclaireuse, au bocage", current: 0, total: 1, done: false },
      ];
    }
    case "q9": {
      const tamed = hibouTamed(state);
      const progress = tamed ? 2 : Math.min(2, state.flags.baies_hibou ?? 0);
      return [
        { text: "Apprivoiser le hibou-lanterne avec des baies", current: progress, total: 2, done: tamed, count: true },
        { text: "Revenir voir Tamako à l'animalerie", current: 0, total: 1, done: false },
      ];
    }
    case "q10": {
      const lit = Math.min(SOURCE_LANTERNS_TOTAL, sourceLanternsLit(state));
      return [
        { text: "Rallumer les lanternes des sources avec Feu-follet (F)", current: lit, total: SOURCE_LANTERNS_TOTAL, done: lit >= SOURCE_LANTERNS_TOTAL, count: true },
        { text: "Revenir voir Aki, aux sources", current: 0, total: 1, done: false },
      ];
    }
  }
  const def = QUESTS[id];
  return def.steps ? stepObjectives(state, def) : [];
}

/** Objectifs d'une quete a etapes : une ligne par etape, cochee des qu'elle est franchie. */
function stepObjectives(state: GameState, def: QuestDef): Objective[] {
  const steps = def.steps ?? [];
  const idx = questStep(state, def.id);
  return steps.map((step, i) => {
    const done = i < idx;
    let current = done ? 1 : 0;
    let total = 1;
    let count = false;
    if (!done && i === idx && step.progress) {
      const p = step.progress(state);
      current = Math.min(p.total, p.current);
      total = p.total;
      count = true;
    }
    return { text: step.text, current, total, done, count };
  });
}

// --- Familiers ---------------------------------------------------------------------------

let familiarSeq = 0;

export function addFamiliar(state: GameState, species: FamiliarSpecies): Familiar {
  familiarSeq += 1;
  const def = FAMILIAR_SPECIES[species];
  const activeCount = activeFamiliars(state).length;
  const familiar: Familiar = {
    uid: `${species}-${Date.now()}-${familiarSeq}`,
    species,
    name: def.shortName,
    pelage: 0,
    active: activeCount < MAX_ACTIVE_FAMILIARS,
  };
  state.familiars.push(familiar);
  state.flags[`${species}_tamed`] = 1;
  if (!state.bellEquipped && state.bellOwned) state.bellEquipped = true;
  return familiar;
}

export function setFamiliarActive(state: GameState, uid: string, active: boolean): boolean {
  const f = state.familiars.find((x) => x.uid === uid);
  if (!f || f.active === active) return false;
  if (active && activeFamiliars(state).length >= MAX_ACTIVE_FAMILIARS) return false;
  f.active = active;
  return true;
}

export function cyclePelage(state: GameState, uid: string): boolean {
  const f = state.familiars.find((x) => x.uid === uid);
  if (!f) return false;
  f.pelage = (f.pelage + 1) % FAMILIAR_SPECIES[f.species].pelages.length;
  return true;
}

export function sellFamiliar(state: GameState, uid: string): boolean {
  const idx = state.familiars.findIndex((x) => x.uid === uid);
  if (idx < 0) return false;
  if (state.familiars[idx].active) return false;
  state.familiars.splice(idx, 1);
  state.kobans += FAMILIAR_SELL_PRICE;
  return true;
}

// --- Sauvegarde --------------------------------------------------------------------------

const SAVE_KEY = "alessia_save_v1";
const SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  savedAt: number;
  state: GameState;
}

export function saveGame(state: GameState, storage: Storage = window.localStorage): boolean {
  try {
    const file: SaveFile = { version: SAVE_VERSION, savedAt: Date.now(), state };
    storage.setItem(SAVE_KEY, JSON.stringify(file));
    return true;
  } catch (error) {
    console.warn("Sauvegarde impossible", error);
    return false;
  }
}

export function hasSave(storage: Storage = window.localStorage): boolean {
  try {
    return storage.getItem(SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Horodatage de la derniere sauvegarde valide, ou null s'il n'y en a pas. */
export function savedAtOf(storage: Storage = window.localStorage): number | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const file = JSON.parse(raw) as SaveFile;
    if (!file || file.version !== SAVE_VERSION || !file.state || !file.state.started) return null;
    return typeof file.savedAt === "number" ? file.savedAt : null;
  } catch {
    return null;
  }
}

export function loadGame(storage: Storage = window.localStorage): GameState | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const file = JSON.parse(raw) as SaveFile;
    if (!file || file.version !== SAVE_VERSION || !file.state || !file.state.started) return null;
    return normalizeState(file.state);
  } catch (error) {
    console.warn("Sauvegarde illisible", error);
    return null;
  }
}

export function clearSave(storage: Storage = window.localStorage): void {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CLOTHING_ID_SET = new Set<string>(CLOTHING_ORDER);
// Les vetements achetes en boutique sont des valeurs valides d'apparence, au meme titre
// que les choix de creation (la creation, elle, ne propose que HAT_CHOICES / OUTFIT_CHOICES / ACCESSORY_CHOICES).
const HAT_IDS = new Set<string>([...HAT_CHOICES.map((c) => c.id), ...clothingOfKind("hat")]);
const OUTFIT_IDS = new Set<string>([...OUTFIT_CHOICES.map((c) => c.id), ...clothingOfKind("outfit")]);
const ACCESSORY_IDS = new Set<string>([...ACCESSORY_CHOICES.map((c) => c.id), ...clothingOfKind("accessory")]);
const BODY_IDS = new Set<string>(BODY_CHOICES.map((c) => c.id));
const TAIL_IDS = new Set<string>(TAIL_CHOICES.map((c) => c.id));
const EARS_IDS = new Set<string>(EARS_CHOICES.map((c) => c.id));

export function isClothingId(value: unknown): value is ClothingId {
  return typeof value === "string" && CLOTHING_ID_SET.has(value);
}

function pickChoice<T extends string>(value: unknown, allowed: Set<string>, fallback: T): T {
  return typeof value === "string" && allowed.has(value) ? (value as T) : fallback;
}

function pickColor(value: unknown, fallback: string): string {
  return typeof value === "string" && HEX_COLOR.test(value) ? value.toLowerCase() : fallback;
}

/**
 * Apparence valide d'un personnage : complete les champs absents (sauvegardes
 * anterieures a l'habillage) par les valeurs par defaut et rejette les valeurs inconnues.
 * Un accessoire retire (ancien masque de renard) est inconnu de ACCESSORY_IDS : il retombe
 * sur la valeur de repli, « aucun » pour les sauvegardes comme pour la garde-robe.
 */
export function normalizeCharacter(raw: Partial<CharacterInfo> | undefined, fallback: CharacterInfo): CharacterInfo {
  const merged = { ...fallback, ...(raw ?? {}) };
  return {
    name: typeof merged.name === "string" && merged.name.trim() ? merged.name.slice(0, 16) : fallback.name,
    preset: typeof merged.preset === "string" ? merged.preset : fallback.preset,
    fur: pickColor(merged.fur, fallback.fur),
    robe: pickColor(merged.robe, fallback.robe),
    sash: pickColor(merged.sash, fallback.sash),
    eye: pickColor(merged.eye, fallback.eye),
    hat: pickChoice<HatId>(merged.hat, HAT_IDS, fallback.hat),
    outfit: pickChoice<OutfitId>(merged.outfit, OUTFIT_IDS, fallback.outfit),
    accessory: pickChoice<AccessoryId>(merged.accessory, ACCESSORY_IDS, fallback.accessory),
    body: pickChoice<BodyId>(merged.body, BODY_IDS, fallback.body),
    tail: pickChoice<TailId>(merged.tail, TAIL_IDS, fallback.tail),
    ears: pickChoice<EarsId>(merged.ears, EARS_IDS, fallback.ears),
  };
}

/** Apparence seule (sans nom ni modele) d'un personnage, pour la garde-robe. */
export function lookOfCharacter(c: CharacterInfo): OutfitLook {
  return {
    fur: c.fur,
    robe: c.robe,
    sash: c.sash,
    eye: c.eye,
    hat: c.hat,
    outfit: c.outfit,
    accessory: c.accessory,
    body: c.body,
    tail: c.tail,
    ears: c.ears,
  };
}

/** Applique une tenue a un personnage en conservant son nom ; le modele devient « personnalise ». */
export function applyLookToCharacter(c: CharacterInfo, look: OutfitLook): CharacterInfo {
  // Seuls les champs d'apparence sont repris (une entree de garde-robe porte aussi id et nom).
  const valid = normalizeCharacter(look as Partial<CharacterInfo>, c);
  return { name: c.name, preset: "custom", ...lookOfCharacter(valid) };
}

/** Une piece de boutique ne se porte que si elle a ete achetee dans la partie. */
function ownedPiece<T extends string>(wanted: T, current: T, owned: readonly ClothingId[], base: T): T {
  if (!isClothingId(wanted) || owned.includes(wanted)) return wanted;
  return isClothingId(current) && !owned.includes(current) ? base : current;
}

/**
 * Tenue reellement applicable a la partie : les articles de boutique non achetes sont ignores
 * (l'emplacement garde la piece actuelle, ou la piece de base par defaut). L'apparence de base
 * (fourrure, robe, ceinture, yeux, chapeau, tenue et accessoire de creation) reste libre.
 */
export function ownedClothingLook(look: OutfitLook, owned: readonly ClothingId[], current: OutfitLook): OutfitLook {
  return {
    ...look,
    hat: ownedPiece(look.hat, current.hat, owned, DEFAULT_APPEARANCE.hat),
    outfit: ownedPiece(look.outfit, current.outfit, owned, DEFAULT_APPEARANCE.outfit),
    accessory: ownedPiece(look.accessory, current.accessory, owned, DEFAULT_APPEARANCE.accessory),
  };
}

// --- Vetements achetes : possession, achat, port -------------------------------------------------

export function ownsClothing(state: GameState, id: ClothingId): boolean {
  return state.ownedClothes.includes(id);
}

export function buyClothing(state: GameState, id: ClothingId): boolean {
  const def = CLOTHING[id];
  if (ownsClothing(state, id)) return false;
  if (state.level < def.minLevel) return false;
  if (state.kobans < def.price) return false;
  state.kobans -= def.price;
  state.ownedClothes.push(id);
  return true;
}

/** Apparence portant le vetement `id` a la place de l'emplacement correspondant. */
export function withClothing(look: OutfitLook, id: ClothingId): OutfitLook {
  const def = CLOTHING[id];
  if (def.kind === "hat") return { ...look, hat: id as HatId };
  if (def.kind === "outfit") return { ...look, outfit: id as OutfitId };
  return { ...look, accessory: id as AccessoryId };
}

/** Fait porter un vetement possede au personnage. */
export function equipClothing(state: GameState, id: ClothingId): boolean {
  if (!ownsClothing(state, id)) return false;
  state.character = applyLookToCharacter(state.character, withClothing(lookOfCharacter(state.character), id));
  state.character.preset = "custom";
  return true;
}

/** Remet la tenue d'origine (celle de la creation) sur le personnage. */
export function restoreOriginLook(state: GameState): void {
  state.character = {
    ...state.character,
    hat: state.originLook.hat,
    outfit: state.originLook.outfit,
    accessory: state.originLook.accessory,
    preset: "custom",
  };
}

function sanitizeClothes(raw: unknown): ClothingId[] {
  if (!Array.isArray(raw)) return [];
  const out: ClothingId[] = [];
  for (const v of raw) {
    if (isClothingId(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

/** Tenue d'origine (couvre-chef, tenue, accessoire de creation) : uniquement des pieces de base. */
function sanitizeOriginLook(raw: unknown, fallback: CharacterInfo): { hat: HatId; outfit: OutfitId; accessory: AccessoryId } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hat = pickChoice<HatId>(o.hat, HAT_IDS, fallback.hat);
  const outfit = pickChoice<OutfitId>(o.outfit, OUTFIT_IDS, fallback.outfit);
  const accessory = pickChoice<AccessoryId>(o.accessory, ACCESSORY_IDS, fallback.accessory);
  // Une piece de boutique n'est jamais une tenue d'origine : repli sur la piece de base.
  return {
    hat: isClothingId(hat) ? DEFAULT_APPEARANCE.hat : hat,
    outfit: isClothingId(outfit) ? DEFAULT_APPEARANCE.outfit : outfit,
    accessory: isClothingId(accessory) ? DEFAULT_APPEARANCE.accessory : accessory,
  };
}

/** Complete les champs manquants (mise a niveau douce entre iterations). */
export function normalizeState(raw: GameState): GameState {
  // Le repli d'apparence est le modele par defaut complet : une sauvegarde anterieure a
  // l'habillage ne contient ni oeil, ni couvre-chef, ni accessoire, etc.
  const fallbackChar = PRESET_DEFAULT();
  const base = createInitialState(fallbackChar, raw.player ?? { x: 0, z: 6.5, facing: Math.PI });
  const ownedClothes = sanitizeClothes(raw.ownedClothes);
  // Les articles de boutique ne se portent que s'ils ont ete achetes : une sauvegarde ne
  // complete plus ownedClothes avec ce qui est porte (contournement de la garde-robe enregistree).
  // Une sauvegarde portant un article non achete le remplace par la piece de base.
  const savedChar = normalizeCharacter(raw.character, fallbackChar);
  const cleanLook = ownedClothingLook(lookOfCharacter(savedChar), ownedClothes, lookOfCharacter(savedChar));
  const character: CharacterInfo = { ...savedChar, hat: cleanLook.hat, outfit: cleanLook.outfit, accessory: cleanLook.accessory };
  const merged: GameState = {
    ...base,
    ...raw,
    character,
    player: { ...base.player, ...raw.player },
    quests: { ...base.quests, ...raw.quests },
    flags: { ...base.flags, ...raw.flags },
    inventory: { ...base.inventory, ...raw.inventory },
    familiars: Array.isArray(raw.familiars) ? raw.familiars : [],
    ownedClothes,
    // Ancienne sauvegarde sans tenue d'origine enregistree : elle reprend l'apparence sauvegardee.
    originLook: sanitizeOriginLook(raw.originLook, character),
  };
  merged.level = levelForXp(merged.xp);
  merged.kobans = typeof merged.kobans === "number" ? merged.kobans : START_KOBANS;
  merged.bellOwned = Boolean(raw.bellOwned);
  merged.bellEquipped = Boolean(raw.bellEquipped);
  // Ancienne sauvegarde (sans memoire d'exploration) : le terrain autour du personnage est considere comme explore.
  // Une grille de l'ancien monde (72 x 74) est remappee exactement vers la grille agrandie.
  merged.explored = encodeExplored(exploredGridFrom(raw.explored, merged.player.x, merged.player.z));
  // Ouvre les quetes dont le prealable est deja rempli (sauvegardes d'avant l'extension comprises).
  reconcileUnlocks(merged);
  return merged;
}

function PRESET_DEFAULT(): CharacterInfo {
  return characterFromPreset(PRESETS[0]);
}

export function characterFromPreset(preset: PresetDef, name?: string): CharacterInfo {
  return {
    name: name?.trim() || preset.name,
    preset: preset.id,
    fur: preset.fur,
    robe: preset.robe,
    sash: preset.sash,
    eye: preset.eye,
    hat: preset.hat,
    outfit: preset.outfit,
    accessory: preset.accessory,
    body: preset.body,
    tail: preset.tail,
    ears: preset.ears,
  };
}

// --- Garde-robe ---------------------------------------------------------------------------

const WARDROBE_KEY = "alessia_wardrobe_v1";
export const MAX_WARDROBE = 8;

export interface WardrobeEntry extends OutfitLook {
  id: string;
  name: string;
}

function readWardrobeRaw(storage: Storage): unknown {
  try {
    const raw = storage.getItem(WARDROBE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Tenues enregistrees (stockage local dedie, partage entre l'ecran de creation et la partie). */
export function loadWardrobe(storage: Storage = window.localStorage): WardrobeEntry[] {
  const raw = readWardrobeRaw(storage);
  if (!Array.isArray(raw)) return [];
  const out: WardrobeEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const it = item as Partial<WardrobeEntry>;
    const base = normalizeCharacter(it as Partial<CharacterInfo>, characterFromPreset(PRESETS[0]));
    out.push({
      id: typeof it.id === "string" && it.id ? it.id : `tenue-${out.length + 1}`,
      name: typeof it.name === "string" && it.name.trim() ? it.name.slice(0, 24) : `Tenue ${out.length + 1}`,
      ...lookOfCharacter(base),
    });
    if (out.length >= MAX_WARDROBE) break;
  }
  return out;
}

function writeWardrobe(entries: WardrobeEntry[], storage: Storage): boolean {
  try {
    storage.setItem(WARDROBE_KEY, JSON.stringify(entries));
    return true;
  } catch (error) {
    console.warn("Garde-robe non enregistree", error);
    return false;
  }
}

/** Enregistre une tenue ; renvoie l'entree creee, ou null si la garde-robe est pleine. */
export function addWardrobeEntry(look: OutfitLook, storage: Storage = window.localStorage): WardrobeEntry | null {
  const entries = loadWardrobe(storage);
  if (entries.length >= MAX_WARDROBE) return null;
  let next = 1;
  for (const e of entries) {
    const m = /^Tenue (\d+)$/.exec(e.name);
    if (m) next = Math.max(next, Number(m[1]) + 1);
  }
  const entry: WardrobeEntry = {
    id: `tenue-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`,
    name: `Tenue ${next}`,
    ...lookOfCharacter(normalizeCharacter(look as Partial<CharacterInfo>, characterFromPreset(PRESETS[0]))),
  };
  entries.push(entry);
  return writeWardrobe(entries, storage) ? entry : null;
}

export function removeWardrobeEntry(id: string, storage: Storage = window.localStorage): boolean {
  const entries = loadWardrobe(storage);
  const next = entries.filter((e) => e.id !== id);
  if (next.length === entries.length) return false;
  return writeWardrobe(next, storage);
}
