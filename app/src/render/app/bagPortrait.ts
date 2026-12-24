import * as THREE from "three";
import { createPreviewStage, type PreviewStage } from "./previewStage";
import type { CharacterRig } from "../characters/kitsune";
import type { CharacterInfo } from "../../simulation/state";

/**
 * Portrait du personnage affiche dans l'ecran « Sac » : reprend la scene
 * d'apercu de la creation (fond papier uni, camera orthographique cadree sur
 * la silhouette) avec son propre canvas et son propre renderer WebGL.
 *
 * Aucune boucle de rendu : le portrait est dessine a l'ouverture du Sac, puis
 * a la demande (redimensionnement, changement de tenue a la reouverture).
 * Fenetre fermee, rien n'est calcule. Le canvas et le renderer ne sont crees
 * qu'au premier affichage.
 */
export interface BagPortrait {
  /** Affiche le personnage (tenue actuelle) dans l'hote du panneau et le dessine une fois. */
  mount(host: HTMLElement, character: CharacterInfo): void;
  /** Redessine le portrait s'il est monte et visible (redimensionnement). Sans effet sinon. */
  refresh(): void;
  /** Nombre de rendus effectues depuis le demarrage (diagnostic). */
  renders(): number;
  /** Signature de la tenue actuellement affichee, null avant le premier rendu (diagnostic). */
  look(): string | null;
}

/** Caracteristiques de la tenue qui determinent le modele du personnage. */
function lookSignature(char: CharacterInfo): string {
  return [char.fur, char.robe, char.sash, char.eye, char.hat, char.outfit, char.accessory, char.body, char.tail, char.ears].join("|");
}

export function createBagPortrait(buildRig: (char: CharacterInfo) => CharacterRig): BagPortrait {
  let canvas: HTMLCanvasElement | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let stage: PreviewStage | null = null;
  let host: HTMLElement | null = null;
  let rig: CharacterRig | null = null;
  let currentLook: string | null = null;
  let renderCount = 0;
  let lastW = 0;
  let lastH = 0;

  /** Dessine le portrait dans l'hote courant, a sa taille CSS. */
  const render = (): void => {
    if (!canvas || !renderer || !stage || !rig || !host) return;
    if (!host.isConnected) return;
    const w = Math.round(host.clientWidth);
    const h = Math.round(host.clientHeight);
    if (w < 2 || h < 2) return;
    if (w !== lastW || h !== lastH) {
      renderer.setSize(w, h, false);
      lastW = w;
      lastH = h;
    }
    stage.frame({ left: 0, top: 0, right: w, bottom: h }, w, h);
    renderer.render(stage.scene, stage.camera);
    renderCount += 1;
  };

  /** Cree le canvas, le renderer et la scene au premier affichage seulement. */
  const ensure = (): void => {
    if (canvas && renderer && stage) return;
    const el = document.createElement("canvas");
    el.className = "bag-portrait-canvas";
    el.setAttribute("aria-hidden", "true");
    el.addEventListener("webglcontextlost", (event) => event.preventDefault());
    el.addEventListener("webglcontextrestored", () => render());
    const r = new THREE.WebGLRenderer({ canvas: el, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    canvas = el;
    renderer = r;
    stage = createPreviewStage();
  };

  return {
    mount(nextHost: HTMLElement, character: CharacterInfo): void {
      ensure();
      if (!canvas || !renderer || !stage) return;
      host = nextHost;
      if (canvas.parentElement !== nextHost) nextHost.replaceChildren(canvas);
      const sig = lookSignature(character);
      if (!rig || sig !== currentLook) {
        rig = buildRig(character);
        stage.setCharacter(rig.group);
        currentLook = sig;
      }
      render();
    },
    refresh(): void {
      render();
    },
    renders: () => renderCount,
    look: () => currentLook,
  };
}
