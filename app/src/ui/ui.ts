import {
  ACCESSORY_CHOICES,
  BODY_CHOICES,
  CLOTHING,
  CLOTHING_ORDER,
  EARS_CHOICES,
  EYE_CHOICES,
  FAMILIAR_SELL_PRICE,
  FAMILIAR_SPECIES,
  FUR_CHOICES,
  HAT_CHOICES,
  ITEMS,
  LEVEL_PERKS,
  MAX_ACTIVE_FAMILIARS,
  MAX_WARDROBE,
  OUTFIT_CHOICES,
  PRESETS,
  QUESTS,
  QUEST_ORDER,
  ROBE_CHOICES,
  SASH_CHOICES,
  SHOPS,
  SHOP_BAIE_PRICE,
  SHOP_BELL_PRICE,
  SPELL_IDS,
  SPELL_UNLOCK,
  TAIL_CHOICES,
  activeFamiliars,
  addWardrobeEntry,
  applyLookToCharacter,
  characterFromPreset,
  getObjectives,
  inactiveFamiliars,
  isClothingId,
  itemCount,
  loadWardrobe,
  lookOfCharacter,
  ownsClothing,
  ownedClothingLook,
  removeWardrobeEntry,
  shopStock,
  xpProgress,
  type CharacterInfo,
  type ChoiceDef,
  type ClothingId,
  type ClothingKind,
  type Familiar,
  type GameState,
  type ItemId,
  type OutfitLook,
  type QuestDef,
  type QuestId,
  type QuestStatus,
  type ShopId,
  type SpellId,
} from "../simulation/state";
import type { DialogNode } from "../simulation/dialogs";
import { NPCS } from "../simulation/worldData";

export type PanelKind = "journal" | "bag" | "familiars" | "settings" | "shop" | "animalerie" | "dressing";

export interface UIHandlers {
  getState(): GameState | null;
  previewCharacter(char: CharacterInfo): void;
  /** Fait pivoter l'apercu du personnage (radians, declenche par le joueur). */
  rotatePreview(delta: number): void;
  /** Incline l'apercu du personnage vers l'avant (> 0) ou l'arriere (< 0), en radians. */
  tiltPreview(delta: number): void;
  /** Affiche le portrait du personnage (tenue actuelle) dans l'hote fourni par le panneau Sac. */
  attachBagPortrait(host: HTMLElement): void;
  startGame(char: CharacterInfo): void;
  continueGame(): void;
  interact(): void;
  castSpell(spell: SpellId): void;
  familiarAbility(): void;
  rotateCamera(dir: 1 | -1): void;
  zoomCamera(factor: number): void;
  /** Ramene la vue sur le personnage (bouton ou touche V). */
  recenterCamera(): void;
  dialogOption(index: number): void;
  buyItem(kind: "baie" | "grelot"): void;
  /** Boutique de vetements actuellement ouverte (Kenta, Tsuru ou Sumire). */
  getShop(): ShopId;
  /** Vetement en cours d'essai (null si aucun). */
  getTrial(): ClothingId | null;
  /** Essaie un vetement sans l'acheter (portrait et personnage en jeu). */
  tryClothing(id: ClothingId): void;
  /** Arrete l'essai en cours. */
  stopTrial(): void;
  /** Achete un vetement en boutique. */
  buyClothing(id: ClothingId): void;
  /** Fait porter un vetement possede au personnage. */
  equipClothing(id: ClothingId): void;
  /** Remet la tenue d'origine du personnage. */
  restoreOriginLook(): void;
  /** Signale l'ouverture ou la fermeture d'un panneau (annule l'essai en quittant la boutique). */
  panelChanged(kind: PanelKind | null): void;
  toggleFamiliar(uid: string): void;
  cyclePelage(uid: string): void;
  sellFamiliar(uid: string): void;
  resetGame(): void;
  /** Enfile la tenue portee par le personnage dans la garde-robe. */
  saveCurrentOutfit(): void;
  /** Fait porter une tenue de la garde-robe au personnage en jeu. */
  wearOutfit(look: OutfitLook): void;
  /** Retire une tenue de la garde-robe. */
  deleteOutfit(id: string): void;
  /** Validation explicite du message de bienvenue. */
  welcomeAck(): void;
  /** Sauvegarde explicite demandee depuis le menu Parametres. */
  saveNow(): void;
  /** Derniere sauvegarde reussie : horodatage et origine (null si aucune). */
  getSaveInfo(): SaveStatusInfo;
  getPrompt(): string | null;
  getSpellStates(): Record<SpellId, { ready: boolean; target: boolean }>;
  getFamiliarAbility(): { has: boolean; cooldownRatio: number; target: boolean };
}

export interface UI {
  bind(handlers: UIHandlers): void;
  boot(text: string): void;
  hideBoot(): void;
  showCreation(hasSave: boolean, initial: CharacterInfo): void;
  setContinueAvailable(visible: boolean): void;
  hideCreation(): void;
  showHud(visible: boolean): void;
  /** Affiche ou masque le bouton de recentrage (vue decalee). */
  setRecenterVisible(visible: boolean): void;
  refresh(): void;
  toast(message: string): void;
  banner(title: string, sub?: string, ms?: number): void;
  /** Message de bienvenue sans minuterie : ne disparait que par le bouton de validation. */
  showWelcome(title: string, sub: string, actionLabel?: string): void;
  hideWelcome(): void;
  welcomeOpen(): boolean;
  openDialog(node: DialogNode): void;
  closeDialog(): void;
  dialogOpen(): boolean;
  openPanel(kind: PanelKind): void;
  closePanel(): void;
  panelOpen(): PanelKind | null;
  creationOpen(): boolean;
  anyOverlayOpen(): boolean;
  /** Met a jour la ligne d'etat de sauvegarde si le menu Parametres est ouvert. */
  saveStatusChanged(): void;
}

export interface SaveStatusInfo {
  savedAt: number | null;
  kind: "auto" | "manual" | null;
}

/** Texte de l'etat de sauvegarde affiche dans le menu Parametres. */
function formatSaveStatus(info: SaveStatusInfo): string {
  if (info.savedAt === null) return "Aucune sauvegarde enregistrée pour le moment.";
  const d = new Date(info.savedAt);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const when = sameDay ? time : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${time}`;
  return `${info.kind === "manual" ? "Sauvegarde manuelle" : "Sauvegarde auto"} : ${when}`;
}

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Element #${id} introuvable`);
  return node as T;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function btn(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", className, label);
  b.type = "button";
  b.addEventListener("click", (event) => {
    event.preventDefault();
    onClick();
  });
  return b;
}

const STATUS_LABEL: Record<QuestStatus, string> = {
  locked: "Verrouillée",
  available: "Disponible",
  active: "En cours",
  ready: "À rendre",
  done: "Terminée",
};

function objectiveRow(text: string, current: number, total: number, done: boolean, count?: boolean): HTMLElement {
  const li = el("li", `objective${done ? " is-done" : ""}`);
  const mark = el("span", "objective-mark", done ? "✓" : "◇");
  const label = el("span", "objective-text", text);
  li.append(mark, label);
  if (count) {
    const badge = el("span", "objective-count", `${current}/${total}`);
    li.append(badge);
  }
  return li;
}

/** Vrai si le personnage porte ce vetement (chapeau, tenue ou accessoire). */
function isWorn(state: GameState, id: ClothingId): boolean {
  const c = state.character;
  return (c.hat as string) === id || (c.outfit as string) === id || (c.accessory as string) === id;
}

/** Resume lisible des vetements achetes portes (ou « tenue d'origine »). */
function wornClothingSummary(state: GameState): string {
  const c = state.character;
  const names: string[] = [];
  for (const worn of [c.hat, c.outfit, c.accessory]) {
    if (isClothingId(worn)) names.push(CLOTHING[worn].name);
  }
  return names.length ? names.join(", ") : "tenue d'origine";
}

/** Ce qu'il reste a remplir pour debloquer une quete verrouillee. */
function lockedQuestHint(state: GameState, def: QuestDef): string {
  const conds: string[] = [];
  if (def.minLevel !== undefined && state.level < def.minLevel) {
    conds.push(`atteindre le niveau ${def.minLevel} (vous êtes niveau ${state.level})`);
  }
  if (def.after) {
    for (const a of def.after) if (state.quests[a] !== "done") conds.push(`terminer « ${QUESTS[a].title} »`);
  }
  if (def.needsItem && itemCount(state, def.needsItem.id) < def.needsItem.count) {
    conds.push(`avoir ${def.needsItem.count} ${ITEMS[def.needsItem.id].name} dans votre sac`);
  }
  if (conds.length === 0) return "Parlez aux habitants du village pour débloquer cette quête.";
  return `Pour débloquer cette quête : ${conds.join(", ")}.`;
}

// --- Couleurs du personnage : conversions hex <-> HSL pour le selecteur libre ---

interface Hsl {
  h: number;
  s: number;
  l: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = (((h % 360) + 360) % 360) / 360;
  const ss = Math.min(100, Math.max(0, s)) / 100;
  const ll = Math.min(100, Math.max(0, l)) / 100;
  if (ss === 0) {
    const v = Math.round(ll * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
  const p = 2 * ll - q;
  return [
    Math.round(hue2rgb(p, q, hh + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hh) * 255),
    Math.round(hue2rgb(p, q, hh - 1 / 3) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function hexToHsl(hex: string): Hsl {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHsl(r, g, b);
}

function hslToHex(h: number, s: number, l: number): string {
  const [r, g, b] = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function createUI(): UI {
  const handlers = {} as UIHandlers;
  let bound = false;
  let panelKind: PanelKind | null = null;
  let dialogVisible = false;
  let creationVisible = false;
  let welcomeVisible = false;
  let toastTimer = 0;
  let bannerTimer = 0;
  let bannerHideTimer = 0;
  // File d'attente : une banniere qui arrive pendant qu'une autre s'affiche n'ecrase plus celle-ci,
  // elle s'affiche a sa suite (l'annonce de niveau reste lisible en entier).
  const bannerQueue: { title: string; sub: string; ms: number }[] = [];
  let bannerBusy = false;
  let resetArmed = false;
  // Panneau Sac : cle de l'objet dont le detail est affiche sous la grille (null = aucune selection).
  let bagSelected: ItemId | null = null;

  // --- Creation de personnage ---
  type ColorKey = "fur" | "robe" | "sash" | "eye";
  type ChoiceKey = "hat" | "outfit" | "accessory" | "body" | "tail" | "ears";
  type TabKey = "model" | "colors" | "outfit" | "traits" | "wardrobe";

  let creationChar: CharacterInfo = characterFromPreset(PRESETS[0]);
  let selectedPreset = PRESETS[0].id;
  let activeFamily: ColorKey = "fur";
  let activeTab: TabKey = "model";
  const creationRoot = byId("creation");
  const nameInput = byId<HTMLInputElement>("creation-name");
  const presetRow = byId("creation-presets");
  const continueBtn = byId<HTMLButtonElement>("btn-continue");
  const creationWardrobe = byId("creation-wardrobe");
  const saveOutfitBtn = byId<HTMLButtonElement>("btn-save-outfit");

  const markCustom = () => {
    if (selectedPreset === "custom") return;
    selectedPreset = "custom";
    for (const card of presetRow.querySelectorAll<HTMLButtonElement>(".preset-card")) {
      card.classList.remove("is-selected");
      card.setAttribute("aria-pressed", "false");
    }
  };

  // --- Onglets de personnalisation (un seul volet visible, sans ascenseur de panneau) ---
  const tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".creation-tab"));
  const tabPanels = Array.from(document.querySelectorAll<HTMLElement>(".creation-tabpanel"));

  // --- Couleurs : 4 pastilles par famille + roue (anneau de teinte, carre de clarte) ---
  interface ColorControl {
    key: ColorKey;
    swatches: { name: string; color: string }[];
    buttons: HTMLButtonElement[];
  }

  const colorSpecs: { key: ColorKey; swatches: { name: string; color: string }[] }[] = [
    { key: "fur", swatches: FUR_CHOICES },
    { key: "robe", swatches: ROBE_CHOICES },
    { key: "sash", swatches: SASH_CHOICES },
    { key: "eye", swatches: EYE_CHOICES },
  ];

  const colorControls: ColorControl[] = colorSpecs.map((spec) => ({
    key: spec.key,
    swatches: spec.swatches,
    buttons: [],
  }));
  const getColorControl = (key: ColorKey): ColorControl => colorControls.find((c) => c.key === key) ?? colorControls[0];

  const swatchesRow = byId("creation-color-swatches");
  const colorPreview = byId("color-preview");
  const colorHex = byId("color-hex");
  const familyButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".color-family"));
  const familyDots = Array.from(document.querySelectorAll<HTMLElement>("[data-family-dot]"));
  const wheelCanvas = byId<HTMLCanvasElement>("color-wheel");
  const wheelCtx = wheelCanvas.getContext("2d");

  const activeColor = () => creationChar[activeFamily].toLowerCase();

  /** Met a jour pastilles de la famille active, code couleur, puces des familles et reperes de la roue. */
  const refreshActiveColorUI = (redrawWheel: boolean) => {
    const ctrl = getColorControl(activeFamily);
    const value = activeColor();
    for (const b of ctrl.buttons) {
      const on = (b.dataset.color ?? "") === value;
      b.classList.toggle("is-selected", on);
      b.setAttribute("aria-pressed", String(on));
    }
    colorPreview.style.background = value;
    colorHex.textContent = value.toUpperCase();
    for (const btn of familyButtons) {
      const on = btn.dataset.family === activeFamily;
      btn.classList.toggle("is-selected", on);
      btn.setAttribute("aria-pressed", String(on));
    }
    for (const dot of familyDots) {
      const key = dot.dataset.familyDot as ColorKey;
      dot.style.background = creationChar[key];
    }
    wheelCanvas.setAttribute("aria-valuenow", String(Math.round(wheelHue)));
    wheelCanvas.setAttribute("aria-valuetext", value.toUpperCase());
    if (redrawWheel) drawWheel();
  };

  const buildSwatches = () => {
    const ctrl = getColorControl(activeFamily);
    ctrl.buttons = [];
    swatchesRow.replaceChildren();
    for (const choice of ctrl.swatches) {
      const color = choice.color.toLowerCase();
      const b = el("button", "swatch");
      b.type = "button";
      b.dataset.color = color;
      b.setAttribute("aria-pressed", "false");
      const dot = el("span", "swatch-dot");
      dot.style.background = color;
      b.append(dot, el("span", "swatch-label", choice.name));
      b.addEventListener("click", () => {
        if (activeColor() === color) return;
        creationChar = { ...creationChar, [activeFamily]: color, preset: "custom" };
        markCustom();
        syncWheelFromCharacter(true);
        handlers.previewCharacter(creationChar);
      });
      swatchesRow.append(b);
      ctrl.buttons.push(b);
    }
  };

  // --- Roue des couleurs : dessinee sur canvas, pilotee au pointeur (souris/doigt) et au clavier.
  const WHEEL_LAYER = 48;
  const wheelTmp = document.createElement("canvas");
  wheelTmp.width = WHEEL_LAYER;
  wheelTmp.height = WHEEL_LAYER;
  const wheelTmpCtx = wheelTmp.getContext("2d")!;
  let wheelSize = 0;
  let wheelRing: HTMLCanvasElement | null = null;
  let wheelRingPx = 0;
  let wheelSquareHue = -1;
  let wheelHue = 0;
  let wheelSat = 0;
  let wheelLight = 0;

  const wheelGeometry = (size: number) => {
    const outer = size / 2 - 1.5;
    const thickness = size * 0.14;
    const inner = outer - thickness;
    return { outer, thickness, inner, sq: inner * 0.68, ringR: (outer + inner) / 2 };
  };

  const drawWheel = () => {
    if (!wheelCtx) return;
    const css = wheelCanvas.clientWidth;
    if (!css) return; // volet Couleurs masque : le trace est differe a son ouverture
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const px = Math.round(css * dpr);
    if (wheelCanvas.width !== px || wheelCanvas.height !== px) {
      wheelCanvas.width = px;
      wheelCanvas.height = px;
    }
    wheelSize = css;
    wheelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wheelCtx.clearRect(0, 0, css, css);
    const g = wheelGeometry(css);
    const c = css / 2;
    // Anneau de teinte, trace une seule fois par taille dans un calque.
    if (!wheelRing || wheelRingPx !== px) {
      const layer = document.createElement("canvas");
      layer.width = px;
      layer.height = px;
      const lctx = layer.getContext("2d")!;
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lctx.lineWidth = g.thickness;
      for (let deg = 0; deg < 360; deg += 2) {
        lctx.beginPath();
        lctx.arc(c, c, g.ringR, ((deg - 1) * Math.PI) / 180, ((deg + 2) * Math.PI) / 180);
        lctx.strokeStyle = `hsl(${deg}, 100%, 52%)`;
        lctx.stroke();
      }
      wheelRing = layer;
      wheelRingPx = px;
    }
    wheelCtx.drawImage(wheelRing, 0, 0, css, css);
    // Carre de clarte : x = saturation, y = clarte (haut = clair), recalcule quand la teinte change.
    if (wheelSquareHue !== wheelHue) {
      const img = wheelTmpCtx.createImageData(WHEEL_LAYER, WHEEL_LAYER);
      for (let y = 0; y < WHEEL_LAYER; y += 1) {
        const l = 100 - (y / (WHEEL_LAYER - 1)) * 100;
        for (let x = 0; x < WHEEL_LAYER; x += 1) {
          const s = (x / (WHEEL_LAYER - 1)) * 100;
          const [r, gg, b] = hslToRgb(wheelHue, s, l);
          const i = (y * WHEEL_LAYER + x) * 4;
          img.data[i] = r;
          img.data[i + 1] = gg;
          img.data[i + 2] = b;
          img.data[i + 3] = 255;
        }
      }
      wheelTmpCtx.putImageData(img, 0, 0);
      wheelSquareHue = wheelHue;
    }
    const side = g.sq * 2;
    const x0 = c - g.sq;
    const y0 = c - g.sq;
    wheelCtx.imageSmoothingEnabled = true;
    wheelCtx.drawImage(wheelTmp, x0, y0, side, side);
    wheelCtx.lineWidth = 2;
    wheelCtx.strokeStyle = "rgba(36, 26, 18, 0.75)";
    wheelCtx.strokeRect(x0, y0, side, side);
    // Repere de teinte sur l'anneau.
    const hueA = (wheelHue * Math.PI) / 180;
    wheelCtx.beginPath();
    wheelCtx.arc(c + Math.cos(hueA) * g.ringR, c + Math.sin(hueA) * g.ringR, Math.max(6.5, css * 0.045), 0, Math.PI * 2);
    wheelCtx.fillStyle = `hsl(${wheelHue}, 100%, 52%)`;
    wheelCtx.fill();
    wheelCtx.lineWidth = Math.max(2.5, css * 0.018);
    wheelCtx.strokeStyle = "#fffaf0";
    wheelCtx.stroke();
    wheelCtx.lineWidth = 1.25;
    wheelCtx.strokeStyle = "#241a12";
    wheelCtx.stroke();
    // Repere de saturation/clarte dans le carre.
    wheelCtx.beginPath();
    wheelCtx.arc(x0 + (wheelSat / 100) * side, y0 + ((100 - wheelLight) / 100) * side, Math.max(5.5, css * 0.036), 0, Math.PI * 2);
    wheelCtx.fillStyle = "#fffaf0";
    wheelCtx.fill();
    wheelCtx.lineWidth = 2;
    wheelCtx.strokeStyle = "#241a12";
    wheelCtx.stroke();
  };

  /** Recalcule l'etat de la roue depuis la couleur courante de la famille active. */
  function syncWheelFromCharacter(redraw: boolean) {
    const hsl = hexToHsl(activeColor());
    wheelHue = hsl.h;
    wheelSat = hsl.s;
    wheelLight = hsl.l;
    refreshActiveColorUI(redraw);
  }

  /** Applique la teinte / saturation / clarte courantes de la roue a la famille active. */
  const applyWheelColor = () => {
    const hex = hslToHex(wheelHue, wheelSat, wheelLight).toLowerCase();
    const changed = activeColor() !== hex;
    if (changed) {
      creationChar = { ...creationChar, [activeFamily]: hex, preset: "custom" };
      markCustom();
    }
    refreshActiveColorUI(true);
    if (changed) handlers.previewCharacter(creationChar);
  };

  const selectFamily = (key: ColorKey) => {
    if (activeFamily === key) return;
    activeFamily = key;
    buildSwatches();
    syncWheelFromCharacter(true);
  };
  for (const btn of familyButtons) {
    btn.addEventListener("click", () => selectFamily(btn.dataset.family as ColorKey));
  }

  let wheelPointer: number | null = null;
  let wheelMode: "ring" | "square" = "square";
  const wheelModeAt = (clientX: number, clientY: number): "ring" | "square" => {
    const rect = wheelCanvas.getBoundingClientRect();
    const size = rect.width || wheelSize || 1;
    const c = size / 2;
    const g = wheelGeometry(size);
    const r = Math.hypot(clientX - rect.left - c, clientY - rect.top - c);
    return r >= g.inner - 1 ? "ring" : "square";
  };
  const applyWheelFromPointer = (clientX: number, clientY: number) => {
    const rect = wheelCanvas.getBoundingClientRect();
    const size = rect.width || wheelSize;
    if (size <= 0) return;
    const c = size / 2;
    const x = clientX - rect.left - c;
    const y = clientY - rect.top - c;
    const g = wheelGeometry(size);
    if (wheelMode === "ring") {
      let deg = (Math.atan2(y, x) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      wheelHue = deg;
    } else {
      wheelSat = Math.min(100, Math.max(0, ((x + g.sq) / (2 * g.sq)) * 100));
      wheelLight = Math.min(100, Math.max(0, 100 - ((y + g.sq) / (2 * g.sq)) * 100));
    }
    applyWheelColor();
  };
  wheelCanvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = wheelCanvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    wheelSize = rect.width;
    wheelPointer = event.pointerId;
    wheelMode = wheelModeAt(event.clientX, event.clientY);
    wheelCanvas.setPointerCapture?.(event.pointerId);
    wheelCanvas.focus({ preventScroll: true });
    event.preventDefault();
    applyWheelFromPointer(event.clientX, event.clientY);
  });
  wheelCanvas.addEventListener("pointermove", (event) => {
    if (wheelPointer === null || event.pointerId !== wheelPointer) return;
    applyWheelFromPointer(event.clientX, event.clientY);
  });
  const endWheelPointer = (event: PointerEvent) => {
    if (wheelPointer === event.pointerId) wheelPointer = null;
  };
  wheelCanvas.addEventListener("pointerup", endWheelPointer);
  wheelCanvas.addEventListener("pointercancel", endWheelPointer);
  // Clavier sur la roue : gauche/droite = teinte, haut/bas = clarte (Maj = pas fin).
  // Les evenements sont arretes ici pour ne pas declencher la rotation de l'apercu.
  wheelCanvas.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 1 : 5;
    if (event.key === "ArrowLeft") wheelHue = (wheelHue - step + 360) % 360;
    else if (event.key === "ArrowRight") wheelHue = (wheelHue + step) % 360;
    else if (event.key === "ArrowUp") wheelLight = Math.min(100, wheelLight + step);
    else if (event.key === "ArrowDown") wheelLight = Math.max(0, wheelLight - step);
    else return;
    event.preventDefault();
    event.stopPropagation();
    applyWheelColor();
  });
  window.addEventListener("resize", () => {
    if (creationVisible && activeTab === "colors") drawWheel();
  });

  // --- Choix discrets : couvre-chef, vetement, accessoire, silhouette, queue, oreilles ---
  const choiceGroups: { key: ChoiceKey; row: HTMLElement; defs: ChoiceDef<string>[]; buttons: HTMLButtonElement[] }[] = [
    { key: "hat", row: byId("creation-hat"), defs: HAT_CHOICES, buttons: [] },
    { key: "outfit", row: byId("creation-outfit"), defs: OUTFIT_CHOICES, buttons: [] },
    { key: "accessory", row: byId("creation-accessory"), defs: ACCESSORY_CHOICES, buttons: [] },
    { key: "body", row: byId("creation-body"), defs: BODY_CHOICES, buttons: [] },
    { key: "tail", row: byId("creation-tail"), defs: TAIL_CHOICES, buttons: [] },
    { key: "ears", row: byId("creation-ears"), defs: EARS_CHOICES, buttons: [] },
  ];

  const updateChoices = () => {
    for (const g of choiceGroups) {
      const current = creationChar[g.key] as string;
      for (const b of g.buttons) {
        const on = b.dataset.value === current;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-pressed", String(on));
      }
    }
  };

  const buildChoices = () => {
    for (const g of choiceGroups) {
      g.row.replaceChildren();
      g.buttons = [];
      for (const def of g.defs) {
        const b = el("button", "swatch swatch-option", def.name);
        b.type = "button";
        b.dataset.value = def.id;
        b.addEventListener("click", () => {
          if ((creationChar[g.key] as string) === def.id) return;
          creationChar = { ...creationChar, [g.key]: def.id, preset: "custom" } as CharacterInfo;
          markCustom();
          updateChoices();
          handlers.previewCharacter(creationChar);
        });
        g.row.append(b);
        g.buttons.push(b);
      }
    }
    updateChoices();
  };

  const renderPresets = () => {
    presetRow.replaceChildren();
    for (const preset of PRESETS) {
      const b = el("button", `preset-card${selectedPreset === preset.id ? " is-selected" : ""}`);
      b.type = "button";
      b.setAttribute("aria-pressed", String(selectedPreset === preset.id));
      const swatches = el("span", "preset-swatches");
      for (const color of [preset.fur, preset.robe, preset.sash]) {
        const dot = el("span", "swatch-dot");
        dot.style.background = color;
        swatches.append(dot);
      }
      const title = el("span", "preset-name", `${preset.name} ${preset.title}`);
      const desc = el("span", "preset-desc", preset.desc);
      b.append(swatches, title, desc);
      b.addEventListener("click", () => {
        selectedPreset = preset.id;
        const keepName = creationChar.preset === "custom" && nameInput.value.trim() ? nameInput.value.trim() : undefined;
        creationChar = characterFromPreset(preset, keepName);
        nameInput.value = creationChar.name;
        renderAllCreation();
        handlers.previewCharacter(creationChar);
      });
      presetRow.append(b);
    }
  };

  const renderAllCreation = () => {
    renderPresets();
    buildSwatches();
    syncWheelFromCharacter(true);
    buildChoices();
  };

  // --- « Au hasard » : tire une tenue complete dans les couleurs par defaut ---
  const randomFrom = <T extends string>(defs: readonly ChoiceDef<T>[], current: T): T => {
    let pick = current;
    for (let i = 0; i < 8 && pick === current; i += 1) pick = defs[Math.floor(Math.random() * defs.length)].id;
    return pick;
  };
  const randomColor = (defs: { color: string }[], current: string): string => {
    let pick = current;
    for (let i = 0; i < 8 && pick.toLowerCase() === current.toLowerCase(); i += 1) {
      pick = defs[Math.floor(Math.random() * defs.length)].color;
    }
    return pick.toLowerCase();
  };

  byId("btn-random").addEventListener("click", () => {
    creationChar = {
      ...creationChar,
      preset: "custom",
      fur: randomColor(FUR_CHOICES, creationChar.fur),
      robe: randomColor(ROBE_CHOICES, creationChar.robe),
      sash: randomColor(SASH_CHOICES, creationChar.sash),
      eye: randomColor(EYE_CHOICES, creationChar.eye),
      hat: randomFrom(HAT_CHOICES, creationChar.hat),
      outfit: randomFrom(OUTFIT_CHOICES, creationChar.outfit),
      accessory: randomFrom(ACCESSORY_CHOICES, creationChar.accessory),
      body: randomFrom(BODY_CHOICES, creationChar.body),
      tail: randomFrom(TAIL_CHOICES, creationChar.tail),
      ears: randomFrom(EARS_CHOICES, creationChar.ears),
    };
    markCustom();
    syncWheelFromCharacter(true);
    updateChoices();
    handlers.previewCharacter(creationChar);
  });

  // --- Rotation et inclinaison du personnage (boutons ; glisser et clavier sont geres en jeu) ---
  byId("creation-rotate-left").addEventListener("click", () => handlers.rotatePreview(-Math.PI / 6));
  byId("creation-rotate-right").addEventListener("click", () => handlers.rotatePreview(Math.PI / 6));
  byId("creation-tilt-back").addEventListener("click", () => handlers.tiltPreview(-Math.PI / 12));
  byId("creation-tilt-forward").addEventListener("click", () => handlers.tiltPreview(Math.PI / 12));

  // --- Onglets : clic, ou fleches gauche/droite (et Debut/Fin) quand un onglet a le focus ---
  const activateTab = (key: TabKey, focusTab = false) => {
    activeTab = key;
    for (const b of tabButtons) {
      const on = b.dataset.tab === key;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focusTab) b.focus();
    }
    for (const p of tabPanels) p.hidden = p.dataset.panel !== key;
    if (key === "colors") syncWheelFromCharacter(true);
    if (key === "wardrobe") renderCreationWardrobe();
  };
  for (const b of tabButtons) {
    b.addEventListener("click", () => activateTab(b.dataset.tab as TabKey));
    b.addEventListener("keydown", (event) => {
      const idx = tabButtons.indexOf(b);
      let next = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (idx + 1) % tabButtons.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (idx - 1 + tabButtons.length) % tabButtons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabButtons.length - 1;
      if (next < 0) return;
      event.preventDefault();
      event.stopPropagation();
      activateTab(tabButtons[next].dataset.tab as TabKey, true);
    });
  }

  // --- Garde-robe a la creation ---
  const renderCreationWardrobe = () => {
    const entries = loadWardrobe();
    creationWardrobe.replaceChildren();
    if (entries.length === 0) {
      creationWardrobe.append(
        el("p", "muted wardrobe-empty", "Aucune tenue enregistrée. Enregistrez celle-ci pour la retrouver ici et dans Paramètres en jeu."),
      );
    } else {
      for (const entry of entries) {
        const row = el("div", "wardrobe-row");
        row.append(el("span", "wardrobe-name", entry.name));
        const wearBtn = btn("Porter", "btn-secondary btn-small", () => {
          // A la creation, aucun vetement n'est achete : seules les pieces de base d'une tenue enregistree s'appliquent.
          const look = ownedClothingLook(entry, [], lookOfCharacter(creationChar));
          creationChar = applyLookToCharacter(creationChar, look);
          syncWheelFromCharacter(true);
          updateChoices();
          markCustom();
          handlers.previewCharacter(creationChar);
        });
        const delBtn = btn("Supprimer", "btn-secondary btn-small", () => {
          removeWardrobeEntry(entry.id);
          renderCreationWardrobe();
        });
        row.append(wearBtn, delBtn);
        creationWardrobe.append(row);
      }
    }
    const full = entries.length >= MAX_WARDROBE;
    saveOutfitBtn.disabled = full;
    saveOutfitBtn.textContent = full ? `Garde-robe pleine (${MAX_WARDROBE} tenues)` : "Enregistrer cette tenue";
  };
  saveOutfitBtn.addEventListener("click", () => {
    const added = addWardrobeEntry(lookOfCharacter(creationChar));
    if (added) renderCreationWardrobe();
  });

  nameInput.addEventListener("input", () => {
    creationChar = { ...creationChar, name: nameInput.value.slice(0, 16) };
  });

  byId("btn-start").addEventListener("click", () => {
    const typed = nameInput.value.trim().slice(0, 16) || "Kitsune";
    creationChar = { ...creationChar, name: typed };
    handlers.startGame(creationChar);
  });
  continueBtn.addEventListener("click", () => handlers.continueGame());

  // --- HUD ---
  const hud = byId("hud");
  const hudName = byId("hud-name");
  const hudLevel = byId("hud-level");
  const hudAvatar = byId("hud-avatar");
  const hudXpFill = byId("hud-xp-fill");
  const hudXpText = byId("hud-xp-text");
  const hudKobans = byId("hud-kobans");
  const questTitle = byId("hud-quest-title");
  const questGiver = byId("hud-quest-giver");
  const questObjectives = byId("hud-quest-objectives");
  const interactBtn = byId<HTMLButtonElement>("btn-interact");
  const interactLabel = byId("btn-interact-label");
  const spellButtons = {} as Record<SpellId, { btn: HTMLButtonElement; cd: HTMLElement }>;
  for (const id of SPELL_IDS) {
    spellButtons[id] = { btn: byId<HTMLButtonElement>(`btn-spell-${id}`), cd: byId(`spell-cd-${id}`) };
  }
  const familiarBtn = byId<HTMLButtonElement>("btn-familiar");
  const familiarCd = byId("familiar-cd");
  const recenterBtn = byId<HTMLButtonElement>("btn-recenter");
  const toastEl = byId("hud-toast");
  const bannerEl = byId("hud-banner");
  const bannerTitle = byId("hud-banner-title");
  const bannerSub = byId("hud-banner-sub");
  const welcomeLayer = byId("welcome-layer");
  const welcomeTitle = byId("welcome-title");
  const welcomeSub = byId("welcome-sub");
  const welcomeOk = byId<HTMLButtonElement>("btn-welcome-ok");
  const dialogLayer = byId("dialog-layer");
  const dialogSpeaker = byId("dialog-speaker");
  const dialogText = byId("dialog-text");
  const dialogOptions = byId("dialog-options");
  const panelLayer = byId("panel-layer");
  const panelTitle = byId("panel-title");
  const panelBody = byId("panel-body");
  const bootEl = byId("boot");
  const bootText = byId("boot-text");

  /** Affiche une banniere maintenant puis enchaine celles qui attendent (chacune pour sa duree `ms`). */
  const showBannerNow = (title: string, sub: string, ms: number): void => {
    bannerBusy = true;
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    bannerEl.classList.remove("hidden");
    bannerEl.classList.add("is-visible");
    window.clearTimeout(bannerTimer);
    // Annule aussi le masquage differe d'une banniere precedente : sinon il cacherait celle-ci.
    window.clearTimeout(bannerHideTimer);
    bannerTimer = window.setTimeout(() => {
      bannerEl.classList.remove("is-visible");
      bannerHideTimer = window.setTimeout(() => {
        const next = bannerQueue.shift();
        if (next) showBannerNow(next.title, next.sub, next.ms);
        else {
          bannerEl.classList.add("hidden");
          bannerBusy = false;
        }
      }, 350);
    }, ms);
  };

  // Boutons HUD
  byId("btn-journal").addEventListener("click", () => openPanel("journal"));
  byId("btn-bag").addEventListener("click", () => openPanel("bag"));
  byId("btn-familiers").addEventListener("click", () => openPanel("familiars"));
  byId("btn-dressing").addEventListener("click", () => openPanel("dressing"));
  byId("btn-settings").addEventListener("click", () => openPanel("settings"));
  byId("btn-rot-left").addEventListener("click", () => handlers.rotateCamera(-1));
  byId("btn-rot-right").addEventListener("click", () => handlers.rotateCamera(1));
  byId("btn-zoom-in").addEventListener("click", () => handlers.zoomCamera(0.86));
  byId("btn-zoom-out").addEventListener("click", () => handlers.zoomCamera(1.16));
  byId("btn-recenter").addEventListener("click", () => handlers.recenterCamera());
  interactBtn.addEventListener("click", () => handlers.interact());
  for (const id of SPELL_IDS) spellButtons[id].btn.addEventListener("click", () => handlers.castSpell(id));
  familiarBtn.addEventListener("click", () => handlers.familiarAbility());
  byId("dialog-close").addEventListener("click", () => closeDialog());
  byId("panel-close").addEventListener("click", () => closePanel());

  // Validation du message de bienvenue : seul le bouton ferme la carte
  // (clic, appui tactile, ou Entree/Espace quand il a le focus).
  welcomeOk.addEventListener("click", (event) => {
    event.preventDefault();
    if (!welcomeVisible) return;
    hideWelcome();
    handlers.welcomeAck();
  });
  // Le fond assombri ne valide rien : un clic dessus est ignore.
  welcomeLayer.addEventListener("click", (event) => event.stopPropagation());

  // --- Panneaux ---
  const panelRenderers: Record<PanelKind, (state: GameState) => HTMLElement> = {
    journal: (state) => {
      const wrap = el("div", "stack");
      // Paliers de niveau : chaque niveau apporte un sort ou un talent (annonce a la montee de niveau).
      const perks = el("section", "perks-card");
      perks.append(el("h3", "perks-title", `Paliers de niveau — vous êtes niveau ${state.level}`));
      const perkList = el("ul", "perks-list");
      for (const p of LEVEL_PERKS) {
        const got = state.level >= p.level;
        const li = el("li", `perk-row${got ? " is-unlocked" : ""}`);
        li.append(
          el("span", "perk-level", `Niv. ${p.level}`),
          el("span", "perk-glyph", got ? p.glyph : "·"),
          el("span", "perk-name", p.name),
          el("span", "perk-desc", p.desc),
        );
        perkList.append(li);
      }
      perks.append(perkList);
      wrap.append(perks);
      for (const id of QUEST_ORDER) {
        const def = QUESTS[id];
        const status = state.quests[id];
        const card = el("article", `quest-entry status-${status}`);
        const head = el("div", "quest-entry-head");
        head.append(el("h3", "quest-entry-title", status === "locked" ? "? ? ?" : def.title), el("span", `chip chip-${status}`, STATUS_LABEL[status]));
        card.append(head);
        if (status === "locked") {
          card.append(el("p", "muted", lockedQuestHint(state, def)));
        } else {
          const meta = el("p", "muted", `Donneur : ${def.giverName} · ${def.summary}`);
          card.append(meta);
          if (status === "active" || status === "ready") {
            const ul = el("ul", "quest-objectives");
            for (const o of getObjectives(state, id)) ul.append(objectiveRow(o.text, o.current, o.total, o.done, o.count));
            card.append(ul);
          } else if (status === "available") {
            card.append(el("p", "quest-hint", `Allez voir ${def.giverName} pour l'accepter.`));
          } else if (status === "done") {
            card.append(el("p", "quest-hint", `Récompense reçue : ${def.rewards.kobans} kobans, ${def.rewards.xp} XP.`));
          }
        }
        wrap.append(card);
      }
      return wrap;
    },

    bag: (state) => {
      const entries = (Object.keys(ITEMS) as ItemId[]).filter((k) => itemCount(state, k) > 0);
      if (bagSelected && !entries.includes(bagSelected)) bagSelected = null;
      const layout = el("div", "bag-layout");

      // Colonne du personnage : le canvas y est monte par le jeu (game.ts), une seule fois.
      const portrait = el("aside", "bag-portrait");
      portrait.id = "bag-portrait";
      portrait.setAttribute("aria-label", "Votre personnage");
      layout.append(portrait);

      const main = el("div", "bag-main");
      main.append(el("p", "muted", `Inventaire (28 emplacements). Kobans : ${state.kobans}.`));

      const grid = el("div", "bag-grid");
      for (let i = 0; i < 28; i += 1) {
        const key = entries[i];
        if (!key) {
          const empty = el("div", "bag-slot");
          empty.setAttribute("aria-hidden", "true");
          grid.append(empty);
          continue;
        }
        const def = ITEMS[key];
        const count = itemCount(state, key);
        const selected = bagSelected === key;
        const slot = el("button", `bag-slot is-filled${selected ? " is-selected" : ""}`);
        slot.type = "button";
        slot.dataset.item = key;
        slot.setAttribute("aria-pressed", selected ? "true" : "false");
        slot.setAttribute("aria-label", `${def.name}, quantité ${count}`);
        const glyph = el("span", "bag-glyph", def.glyph);
        glyph.style.color = def.color;
        slot.append(glyph, el("span", "bag-count", `×${count}`), el("span", "bag-name", def.name));
        slot.addEventListener("click", () => selectBagSlot(key));
        grid.append(slot);
      }
      main.append(grid);

      // Zone sous la grille : uniquement le detail de la case selectionnee (vide avant tout clic).
      const detail = el("div", "bag-detail");
      detail.id = "bag-detail";
      detail.setAttribute("aria-live", "polite");
      main.append(detail);

      layout.append(main);
      fillBagDetail(detail, state);
      return layout;
    },

    familiars: (state) => {
      const wrap = el("div", "stack");
      const active = activeFamiliars(state);
      const inactive = inactiveFamiliars(state);
      wrap.append(el("p", "muted", `Familiers actifs : ${active.length}/${MAX_ACTIVE_FAMILIARS} · En réserve : ${inactive.length}`));
      if (state.familiars.length === 0) {
        wrap.append(
          el("p", "", "Vous n'avez pas encore de familier. Un renardeau craintif rôde dans la clairière du Bois du Grand Renard : offrez-lui des baies de renard pour l'apprivoiser."),
        );
      } else {
        const list = el("div", "stack-sm");
        for (const f of state.familiars) list.append(familiarRow(f, false));
        wrap.append(list);
      }
      wrap.append(
        el(
          "p",
          "muted",
          "Passez à l'animalerie (Tamako, près de la place) pour changer le pelage, échanger un familier actif contre un inactif ou vendre un inactif.",
        ),
      );
      return wrap;
    },

    // Menu Parametres : chaque section est un bloc autonome (titre + corps).
    // Pour ajouter une section plus tard (ex. Sons / Musiques), il suffit
    // d'ajouter un appel addSection(...) ci-dessous, sans toucher a la mise en page.
    settings: () => {
      const wrap = el("div", "settings-sections");

      // --- Sauvegarde ---
      const saveBody = el("div", "settings-section-body");
      const saveStatus = el("p", "settings-status muted", formatSaveStatus(handlers.getSaveInfo()));
      saveStatus.id = "settings-save-status";
      const saveBtn = btn("Sauvegarder", "btn-primary", () => handlers.saveNow());
      saveBody.append(saveStatus, saveBtn);

      // --- Aide et commandes ---
      const helpBody = el("div", "settings-section-body");
      const controls = el("div", "help-grid");
      const add = (k: string, v: string) => {
        controls.append(el("div", "help-key", k), el("div", "help-val", v));
      };
      add("Se déplacer", "Touchez / cliquez le sol, ou ZQSD / WASD / flèches");
      add("Regarder autour", "Maintenez le clic ou le doigt puis faites glisser le fond ; la vue reste là où vous la laissez");
      add("Recentrer la vue", "Bouton ◎ (au-dessus des contrôles caméra) ou touche V — le bouton n'apparaît que vue décalée");
      add("Parler, examiner, cueillir", "Bouton « Interagir » ou touche Espace / Entrée (ou touchez l'élément)");
      add("Feu-follet (Sorcier)", "Bouton « Feu-follet » ou touche F — rallume les lanternes");
      add("Souffle (Sorcier)", "Bouton « Souffle » ou touche G — fait chanter les carillons et dissipe la brume");
      add("Lueur (Sorcier)", "Bouton « Lueur » ou touche H — fait éclore les fleurs de lune");
      add("Souffle de givre (niv. 2)", "Touche T — glace les cristaux de givre de Yukimura");
      add("Éclat de miroir (niv. 4)", "Touche Y — réveille les miroirs d'aurore d'Akatsuki");
      add("Lueur d'aurore (niv. 6)", "Touche U — allume les lanternes célestes et les lanternes de fête");
      add("Mélodie du tambour (niv. 8)", "Touche B — fait vibrer les tambours de fête");
      add("Pouvoir du familier", "Bouton « Familier » ou touche R — éveille les braseros ; au niveau 3, renifle et fouille les cachettes");
      add("Boutiques", "Kenta (Vicus Kitsune), Tsuru (Yukimura), Sumire (Akatsuki) : vêtements à essayer avant achat");
      add("Caméra", "Boutons ⟲ ⟳ (+ / −) ou molette et pincement à deux doigts ; dézoomez jusqu'à la carte illustrée, puis encore pour la carte régionale des villages");
      add("Carte", "Sur la carte : touchez un lieu pour y envoyer le personnage, faites glisser pour déplacer la carte");
      add("Menus", "Boutons Journal, Sac, Familiers, Garde-robe, Paramètres (touches J, I, C, O, P)");
      helpBody.append(
        controls,
        el(
          "p",
          "muted",
          "Astuce : touchez directement un habitant ou un objet pour marcher jusqu'à lui. La partie est sauvegardée automatiquement dans ce navigateur dès qu'elle change.",
        ),
      );

      // --- Partie ---
      const partBody = el("div", "settings-section-body");
      const resetBtn = btn(
        resetArmed ? "Confirmer : effacer la sauvegarde et recommencer" : "Recommencer la partie",
        resetArmed ? "btn-danger is-armed" : "btn-danger",
        () => {
          if (!resetArmed) {
            resetArmed = true;
            resetBtn.textContent = "Confirmer : effacer la sauvegarde et recommencer";
            resetBtn.classList.add("is-armed");
            return;
          }
          handlers.resetGame();
        },
      );
      partBody.append(resetBtn);

      // --- Garde-robe ---
      const wardrobeBody = el("div", "settings-section-body");
      const outfits = loadWardrobe();
      wardrobeBody.append(
        el(
          "p",
          "muted",
          outfits.length > 0
            ? `${outfits.length} tenue(s) enregistrée(s) sur ${MAX_WARDROBE}.`
            : "Aucune tenue enregistrée. Composez une tenue, puis enregistrez-la ici.",
        ),
      );
      const wardrobeSave = btn(
        outfits.length >= MAX_WARDROBE ? `Garde-robe pleine (${MAX_WARDROBE} tenues)` : "Enregistrer la tenue actuelle",
        "btn-primary",
        () => handlers.saveCurrentOutfit(),
      );
      wardrobeSave.id = "btn-wardrobe-save";
      wardrobeSave.disabled = outfits.length >= MAX_WARDROBE;
      wardrobeBody.append(wardrobeSave);
      if (outfits.length > 0) {
        const list = el("div", "wardrobe-list");
        for (const entry of outfits) {
          const row = el("div", "wardrobe-row");
          const sw = el("span", "wardrobe-swatches");
          for (const color of [entry.fur, entry.robe, entry.sash, entry.eye]) {
            const dot = el("span", "swatch-dot");
            dot.style.background = color;
            sw.append(dot);
          }
          row.append(el("span", "wardrobe-name", entry.name), sw);
          row.append(
            btn("Porter", "btn-secondary btn-small", () => handlers.wearOutfit(entry)),
            btn("Supprimer", "btn-secondary btn-small", () => handlers.deleteOutfit(entry.id)),
          );
          list.append(row);
        }
        wardrobeBody.append(list);
      }

      const addSection = (title: string, body: HTMLElement) => {
        const section = el("section", "settings-section");
        section.append(el("h3", "settings-heading", title), body);
        wrap.append(section);
      };
      addSection("Sauvegarde", saveBody);
      addSection("Garde-robe", wardrobeBody);
      addSection("Aide et commandes", helpBody);
      addSection("Partie", partBody);
      return wrap;
    },

    shop: (state) => {
      const shopId = handlers.getShop();
      const shop = SHOPS[shopId];
      const trial = handlers.getTrial();
      const layout = el("div", "bag-layout");
      const portrait = el("aside", "bag-portrait");
      portrait.id = "bag-portrait";
      portrait.setAttribute("aria-label", trial ? `Essayage : ${CLOTHING[trial].name}` : "Votre personnage");
      layout.append(portrait);

      const main = el("div", "bag-main");
      main.append(el("p", "muted", `${shop.title} — vous avez ${state.kobans} kobans.`));
      if (trial) {
        const trialRow = el("div", "shop-trial");
        trialRow.append(el("span", "shop-trial-label", `Essayage : ${CLOTHING[trial].name}`));
        trialRow.append(btn("Retirer l'essai", "btn-secondary btn-small", () => handlers.stopTrial()));
        main.append(trialRow);
      }

      main.append(el("h3", "shop-heading", "Vêtements"));
      const list = el("div", "stack-sm");
      for (const id of shopStock(shopId)) {
        const def = CLOTHING[id];
        const owned = ownsClothing(state, id);
        const worn = isWorn(state, id);
        const card = el("article", "shop-item clothing-item");
        const info = el("div", "clothing-info");
        info.append(el("h3", "", `${def.name} — ${def.price} kobans`), el("p", "muted", def.desc));
        info.append(
          el(
            "p",
            "muted clothing-state",
            owned
              ? worn
                ? "Porté actuellement"
                : "Dans votre garde-robe"
              : `Niveau ${def.minLevel} requis · ${trial === id ? "essai en cours" : "essayable avant achat"}`,
          ),
        );
        const actions = el("div", "clothing-actions");
        if (owned) {
          const wearBtn = btn(worn ? "Porté" : "Porter", worn ? "btn-secondary" : "btn-primary", () => {
            if (!worn) handlers.equipClothing(id);
          });
          wearBtn.disabled = worn;
          actions.append(wearBtn);
        } else {
          const levelOk = state.level >= def.minLevel;
          const canBuy = levelOk && state.kobans >= def.price;
          const tryBtn = btn(trial === id ? "Essai en cours" : "Essayer", "btn-secondary", () => handlers.tryClothing(id));
          tryBtn.disabled = trial === id || !levelOk;
          const buyLabel = !levelOk
            ? `Niveau ${def.minLevel} requis`
            : state.kobans < def.price
              ? "Kobans insuffisants"
              : `Acheter (${def.price} kobans)`;
          const buyBtn = btn(buyLabel, canBuy ? "btn-primary" : "btn-secondary", () => {
            if (canBuy) handlers.buyClothing(id);
          });
          buyBtn.disabled = !canBuy;
          actions.append(tryBtn, buyBtn);
        }
        card.append(info, actions);
        list.append(card);
      }
      main.append(list);

      if (shopId === "kenta") {
        main.append(el("h3", "shop-heading", "Étal"));
        const items: { name: string; price: number; desc: string; kind: "baie" | "grelot"; owned?: boolean }[] = [
          { name: "Baie de renard", price: SHOP_BAIE_PRICE, desc: "Amadoue les familiers sauvages.", kind: "baie" },
          { name: "Collier à grelot", price: SHOP_BELL_PRICE, desc: "Équipe votre familier : son pouvoir se recharge plus vite.", kind: "grelot", owned: state.bellOwned },
        ];
        for (const item of items) {
          const card = el("article", "shop-item");
          const info = el("div");
          info.append(el("h3", "", `${item.name} — ${item.price} kobans`), el("p", "muted", item.desc));
          if (item.kind === "baie") info.append(el("p", "muted", `Dans votre sac : ${itemCount(state, "baie")} baie(s).`));
          const canBuy = !item.owned && state.kobans >= item.price;
          const buyBtn = btn(item.owned ? "Déjà possédé" : canBuy ? "Acheter" : "Kobans insuffisants", `btn-${canBuy ? "primary" : "secondary"}`, () => {
            if (canBuy) handlers.buyItem(item.kind);
          });
          buyBtn.disabled = !canBuy;
          card.append(info, buyBtn);
          main.append(card);
        }
      }
      layout.append(main);
      return layout;
    },

    dressing: (state) => {
      const layout = el("div", "bag-layout");
      const portrait = el("aside", "bag-portrait");
      portrait.id = "bag-portrait";
      portrait.setAttribute("aria-label", "Votre personnage");
      layout.append(portrait);

      const main = el("div", "bag-main");
      main.append(el("p", "muted", `Garde-robe — kobans : ${state.kobans}. Les vêtements achetés en boutique se portent ici.`));
      const originRow = el("div", "dressing-origin");
      originRow.append(el("span", "muted", `Tenue actuelle : ${wornClothingSummary(state)}`));
      originRow.append(btn("Tenue d'origine", "btn-secondary btn-small", () => handlers.restoreOriginLook()));
      main.append(originRow);

      const owned = CLOTHING_ORDER.filter((id) => ownsClothing(state, id));
      if (owned.length === 0) {
        main.append(
          el(
            "p",
            "",
            "Vous ne possédez encore aucun vêtement. Les boutiques de Kenta (Vicus Kitsune), Tsuru (Yukimura) et Sumire (Akatsuki) en vendent : essayez avant d'acheter.",
          ),
        );
      } else {
        const groups: { title: string; kind: ClothingKind }[] = [
          { title: "Chapeaux", kind: "hat" },
          { title: "Tenues", kind: "outfit" },
          { title: "Accessoires", kind: "accessory" },
        ];
        for (const group of groups) {
          const ids = owned.filter((id) => CLOTHING[id].kind === group.kind);
          if (ids.length === 0) continue;
          main.append(el("h3", "shop-heading", group.title));
          const list = el("div", "stack-sm");
          for (const id of ids) {
            const def = CLOTHING[id];
            const worn = isWorn(state, id);
            const card = el("article", "shop-item clothing-item");
            const info = el("div", "clothing-info");
            info.append(el("h3", "", def.name), el("p", "muted", def.desc));
            const wearBtn = btn(worn ? "Porté" : "Porter", worn ? "btn-secondary" : "btn-primary", () => {
              if (!worn) handlers.equipClothing(id);
            });
            wearBtn.disabled = worn;
            card.append(info, wearBtn);
            list.append(card);
          }
          main.append(list);
        }
      }
      layout.append(main);
      return layout;
    },

    animalerie: (state) => {
      const wrap = el("div", "stack");
      const active = activeFamiliars(state);
      wrap.append(el("p", "muted", `Animalerie de Tamako — ${active.length}/${MAX_ACTIVE_FAMILIARS} familier(s) actif(s) · ${state.kobans} kobans.`));
      if (state.familiars.length === 0) {
        wrap.append(el("p", "", "Tamako n'a encore aucun familier à vous confier. Apprivoisez le renardeau du bois : il vous suivra ensuite partout."));
        return wrap;
      }
      const list = el("div", "stack-sm");
      for (const f of state.familiars) list.append(familiarRow(f, true, state));
      wrap.append(list);
      wrap.append(el("p", "muted", `Un familier inactif peut être vendu ici pour ${FAMILIAR_SELL_PRICE} kobans. Un familier actif accompagne le personnage et peut utiliser son pouvoir (bouton Familier).`));
      return wrap;
    },
  };

  function familiarRow(f: Familiar, withActions: boolean, state?: GameState): HTMLElement {
    const def = FAMILIAR_SPECIES[f.species];
    const pelage = def.pelages[f.pelage % def.pelages.length];
    const card = el("article", "familiar-card");
    const head = el("div", "familiar-head");
    const dot = el("span", "familiar-dot");
    dot.style.background = pelage.color;
    const title = el("div");
    title.append(el("strong", "", def.name), el("div", "muted", `Pelage ${pelage.name} · ${f.active ? "Actif (suit le personnage)" : "En réserve (inactif)"}`));
    head.append(dot, title);
    card.append(head);
    card.append(el("p", "muted", def.desc));
    if (withActions && state) {
      const actions = el("div", "familiar-actions");
      actions.append(
        btn("Changer le pelage (gratuit)", "btn-secondary", () => handlers.cyclePelage(f.uid)),
      );
      if (f.active) {
        actions.append(btn("Rendre inactif", "btn-secondary", () => handlers.toggleFamiliar(f.uid)));
        const sell = btn(`Vendre (${FAMILIAR_SELL_PRICE} kobans) — actif`, "btn-secondary", () => undefined);
        sell.disabled = true;
        actions.append(sell);
      } else {
        const canActivate = activeFamiliars(state).length < MAX_ACTIVE_FAMILIARS;
        const toggle = btn(canActivate ? "Activer" : "Complet (5 actifs)", canActivate ? "btn-secondary" : "btn-secondary", () => {
          if (canActivate) handlers.toggleFamiliar(f.uid);
        });
        toggle.disabled = !canActivate;
        actions.append(toggle, btn(`Vendre (${FAMILIAR_SELL_PRICE} kobans)`, "btn-primary", () => handlers.sellFamiliar(f.uid)));
      }
      card.append(actions);
    }
    return card;
  }

  /** Remplit la zone sous la grille du Sac : detail de la case selectionnee, sinon rien (indice d'une ligne). */
  function fillBagDetail(detail: HTMLElement, state: GameState): void {
    detail.replaceChildren();
    if (bagSelected) {
      const def = ITEMS[bagSelected];
      const row = el("div", "item-row");
      const glyph = el("span", "item-glyph", def.glyph);
      glyph.style.color = def.color;
      const txt = el("div");
      txt.append(el("strong", "", `${def.name} ×${itemCount(state, bagSelected)}`), el("div", "muted", def.desc));
      row.append(glyph, txt);
      detail.append(row);
      return;
    }
    const empty = (Object.keys(ITEMS) as ItemId[]).every((k) => itemCount(state, k) <= 0);
    detail.append(el("p", "muted bag-detail-hint", empty ? "Votre sac est vide." : "Touchez une case pour voir le détail de l'objet."));
  }

  /** Selection du Sac : une seule case mise en evidence a la fois, le detail suit la selection. */
  function selectBagSlot(key: ItemId): void {
    bagSelected = key;
    for (const slot of panelBody.querySelectorAll<HTMLElement>(".bag-slot[data-item]")) {
      const on = slot.dataset.item === key;
      slot.classList.toggle("is-selected", on);
      slot.setAttribute("aria-pressed", on ? "true" : "false");
    }
    const detail = document.getElementById("bag-detail");
    const state = handlers.getState();
    if (detail && state) fillBagDetail(detail, state);
  }

  function rerenderPanel(): void {
    if (!panelKind) return;
    const state = handlers.getState();
    if (!state) return;
    panelBody.replaceChildren(panelRenderers[panelKind](state));
    // Sac, boutique et garde-robe portent le portrait du personnage : le dessiner une fois le DOM en place.
    if (panelKind === "bag" || panelKind === "shop" || panelKind === "dressing") {
      const host = panelBody.querySelector<HTMLElement>("#bag-portrait");
      if (host) handlers.attachBagPortrait(host);
    }
  }

  function openPanel(kind: PanelKind): void {
    if (welcomeVisible) return;
    panelKind = kind;
    resetArmed = false;
    // Le Sac s'ouvre sans selection : la zone sous la grille reste vide avant le premier clic.
    if (kind === "bag") bagSelected = null;
    panelLayer.dataset.kind = kind;
    const titles: Record<PanelKind, string> = {
      journal: "Journal de quêtes",
      bag: "Sac",
      familiars: "Familiers",
      settings: "Paramètres",
      shop: SHOPS[handlers.getShop()].title,
      animalerie: "Animalerie de Tamako",
      dressing: "Garde-robe",
    };
    panelTitle.textContent = titles[kind];
    // Rendre la couche visible avant le rendu : au premier affichage du Sac, le portrait
    // du personnage est alors dessine a sa vraie taille (la couche masquee a une taille nulle).
    panelLayer.classList.remove("hidden");
    if (bound) handlers.panelChanged(kind);
    rerenderPanel();
    panelBody.scrollTop = 0;
  }

  function closePanel(): void {
    const wasOpen = panelKind !== null;
    panelKind = null;
    resetArmed = false;
    delete panelLayer.dataset.kind;
    panelLayer.classList.add("hidden");
    if (bound && wasOpen) handlers.panelChanged(null);
  }

  function closeDialog(): void {
    dialogVisible = false;
    dialogLayer.classList.add("hidden");
  }

  function hideWelcome(): void {
    welcomeVisible = false;
    welcomeLayer.classList.add("hidden");
    hud.inert = false;
    if (document.activeElement === welcomeOk) welcomeOk.blur();
  }

  // Fermeture par clic sur le fond
  panelLayer.addEventListener("click", (event) => {
    if (event.target === panelLayer) closePanel();
  });

  const ui: UI = {
    bind(h) {
      Object.assign(handlers, h);
      bound = true;
    },
    boot(text: string) {
      bootEl.classList.remove("hidden");
      bootText.textContent = text;
    },
    hideBoot() {
      bootEl.classList.add("hidden");
    },
    showCreation(hasSave: boolean, initial: CharacterInfo) {
      creationVisible = true;
      creationChar = { ...initial };
      selectedPreset = initial.preset;
      activeFamily = "fur";
      nameInput.value = initial.name;
      continueBtn.classList.toggle("hidden", !hasSave);
      renderAllCreation();
      renderCreationWardrobe();
      creationRoot.classList.remove("hidden");
      document.body.classList.add("creation-mode");
      activateTab("model");
      handlers.previewCharacter(creationChar);
    },
    setContinueAvailable(visible: boolean) {
      continueBtn.classList.toggle("hidden", !visible);
    },
    hideCreation() {
      creationVisible = false;
      creationRoot.classList.add("hidden");
      document.body.classList.remove("creation-mode");
    },
    showHud(visible: boolean) {
      hud.classList.toggle("hidden", !visible);
    },
    setRecenterVisible(visible: boolean) {
      recenterBtn.classList.toggle("hidden", !visible);
    },
    refresh() {
      if (!bound) return;
      const state = handlers.getState();
      if (!state) return;
      // En-tete
      hudName.textContent = state.character.name;
      hudLevel.textContent = `Niv. ${state.level}`;
      hudAvatar.style.background = `linear-gradient(135deg, ${state.character.robe} 0 50%, ${state.character.fur} 50% 100%)`;
      const xp = xpProgress(state.xp);
      hudXpFill.style.width = `${Math.round(xp.ratio * 100)}%`;
      hudXpText.textContent = xp.needed > 0 ? `${xp.current} / ${xp.needed} XP` : "Niveau max";
      hudKobans.textContent = `Kobans : ${state.kobans}`;

      // Suivi de quete
      let trackedId: QuestId | null = null;
      for (const id of QUEST_ORDER) if (state.quests[id] === "ready") trackedId = trackedId ?? id;
      for (const id of QUEST_ORDER) if (state.quests[id] === "active") trackedId = trackedId ?? id;
      questObjectives.replaceChildren();
      if (trackedId) {
        const def = QUESTS[trackedId];
        questTitle.textContent = def.title;
        questGiver.textContent = state.quests[trackedId] === "ready" ? `À rendre à ${def.giverName}` : def.giverName;
        for (const o of getObjectives(state, trackedId)) questObjectives.append(objectiveRow(o.text, o.current, o.total, o.done, o.count));
      } else {
        const avail = QUEST_ORDER.filter((id) => state.quests[id] === "available");
        if (avail.length > 0) {
          const first = QUESTS[avail[0]];
          questTitle.textContent = "Quête disponible";
          questGiver.textContent = "";
          questObjectives.append(objectiveRow(`Allez voir ${first.giverName} : « ${first.title} »`, 0, 1, false));
          for (let i = 1; i < Math.min(3, avail.length); i += 1) {
            questObjectives.append(objectiveRow(`Autre piste : ${QUESTS[avail[i]].giverName}`, 0, 1, false));
          }
        } else {
          questTitle.textContent = "Toutes les quêtes sont terminées";
          questGiver.textContent = "Aventure du MVP accomplie";
        }
      }

      // Actions contextuelles
      const prompt = handlers.getPrompt();
      if (prompt) {
        interactBtn.classList.remove("hidden");
        interactLabel.textContent = prompt;
      } else {
        interactBtn.classList.add("hidden");
      }
      const spellStates = handlers.getSpellStates();
      for (const id of SPELL_IDS) {
        const st = spellStates[id];
        const { btn, cd } = spellButtons[id];
        const unlocked = state.level >= SPELL_UNLOCK[id];
        btn.classList.toggle("hidden", !unlocked);
        btn.classList.toggle("is-dim", !st.ready);
        btn.classList.toggle("is-target", unlocked && st.target && st.ready);
        cd.textContent = st.ready ? "" : "…";
      }
      const fam = handlers.getFamiliarAbility();
      familiarBtn.classList.toggle("is-dim", !fam.has || fam.cooldownRatio > 0);
      familiarBtn.classList.toggle("is-target", fam.has && fam.target && fam.cooldownRatio <= 0);
      familiarCd.textContent = fam.cooldownRatio > 0 ? "…" : fam.has ? "" : "—";

      rerenderPanel();
    },
    saveStatusChanged() {
      const node = document.getElementById("settings-save-status");
      if (node) node.textContent = formatSaveStatus(handlers.getSaveInfo());
    },
    toast(message: string) {
      toastEl.textContent = message;
      toastEl.classList.add("is-visible");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 3200);
    },
    banner(title: string, sub = "", ms = 3600) {
      if (bannerBusy) {
        bannerQueue.push({ title, sub, ms });
        return;
      }
      showBannerNow(title, sub, ms);
    },
    showWelcome(title: string, sub: string, actionLabel = "Commencer") {
      welcomeVisible = true;
      welcomeTitle.textContent = title;
      welcomeSub.textContent = sub;
      welcomeOk.textContent = actionLabel;
      welcomeLayer.classList.remove("hidden");
      // Le HUD reste visible sous le voile mais ne prend plus le focus clavier.
      hud.inert = true;
      welcomeOk.focus({ preventScroll: true });
    },
    hideWelcome,
    welcomeOpen: () => welcomeVisible,
    openDialog(node: DialogNode) {
      if (welcomeVisible) return;
      closePanel();
      dialogVisible = true;
      const speaker = NPCS.find((n) => n.id === node.speakerId);
      dialogSpeaker.textContent = speaker ? `${speaker.name} · ${speaker.role}` : "Jeu d'Alessia";
      dialogText.textContent = node.text;
      dialogOptions.replaceChildren();
      node.options.forEach((option, index) => {
        const b = btn(option.label, option.primary ? "btn-primary" : "btn-secondary", () => handlers.dialogOption(index));
        dialogOptions.append(b);
      });
      dialogLayer.classList.remove("hidden");
    },
    closeDialog,
    dialogOpen: () => dialogVisible,
    openPanel,
    closePanel,
    panelOpen: () => panelKind,
    creationOpen: () => creationVisible,
    anyOverlayOpen: () => creationVisible || dialogVisible || panelKind !== null || welcomeVisible,
  };

  return ui;
}
