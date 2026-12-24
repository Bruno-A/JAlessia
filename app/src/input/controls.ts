/**
 * Entrees unifiees clavier / souris / tactile.
 * Un seul jeu d'evenements pointeur :
 *  - appui court sans deplacement = clic/touche (onTap) ;
 *  - appui maintenu puis deplacement = glisse du fond (onPanStart / onPanMove / onPanEnd) ;
 *  - deux doigts = pincement (zoom).
 * Un geste qui a glisse le fond ne declenche jamais de clic/touche.
 */

export interface PointerCallbacks {
  onTap(x: number, y: number): void;
  onPinch(scaleFactor: number): void;
  onWheel(deltaY: number): void;
  /** Debut d'un glisse du fond (le pointeur vient de depasser le seuil de deplacement). */
  onPanStart?(): void;
  /** Deplacement du pointeur depuis le dernier evenement, en pixels ecran. */
  onPanMove?(dx: number, dy: number): void;
  /** Fin du glisse (relachement, annulation, ou passage a deux doigts). */
  onPanEnd?(): void;
}

export interface Controls {
  /** Touches actuellement enfoncees (event.code). */
  isDown(code: string): boolean;
  /** Vrai une seule fois par appui physique, meme si l'appui est plus court qu'une frame. */
  consumePress(code: string): boolean;
  /** Oublie les appuis en attente (changement de mode, superposition ouverte). */
  flushPresses(): void;
  destroy(): void;
}

/** Deplacement (px) au-dela duquel l'appui devient un glisse du fond. Meme seuil que le tap. */
const DRAG_THRESHOLD = 14;

export function attachControls(target: HTMLElement, callbacks: PointerCallbacks): Controls {
  const down = new Set<string>();
  const pressed = new Set<string>();
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; startTime: number; panning: boolean }>();
  let pinchDistance = 0;

  const onKeyDown = (event: KeyboardEvent) => {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    down.add(event.code);
    if (!event.repeat) pressed.add(event.code);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
      event.preventDefault();
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    down.delete(event.code);
  };
  const onBlur = () => {
    down.clear();
    pressed.clear();
    for (const p of pointers.values()) {
      if (p.panning) callbacks.onPanEnd?.();
      p.panning = false;
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    target.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      panning: false,
    });
    if (pointers.size === 2) {
      // Un second doigt commence un pincement : le glisse eventuel s'arrete (la vue revient sur le personnage).
      for (const p of pointers.values()) {
        if (p.panning) {
          p.panning = false;
          callbacks.onPanEnd?.();
        }
      }
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    const prevX = p.x;
    const prevY = p.y;
    p.x = event.clientX;
    p.y = event.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 1 && dist > 1) {
        callbacks.onPinch(pinchDistance / dist);
      }
      pinchDistance = dist;
      return;
    }
    if (pointers.size !== 1) return;
    if (!p.panning) {
      const movedX = event.clientX - p.startX;
      const movedY = event.clientY - p.startY;
      if (Math.hypot(movedX, movedY) < DRAG_THRESHOLD) return;
      p.panning = true;
      callbacks.onPanStart?.();
      // Le geste demarre avec le deplacement deja parcouru : le fond reste sous le doigt.
      callbacks.onPanMove?.(movedX, movedY);
      return;
    }
    const dx = event.clientX - prevX;
    const dy = event.clientY - prevY;
    if (dx === 0 && dy === 0) return;
    if (event.cancelable) event.preventDefault();
    callbacks.onPanMove?.(dx, dy);
  };

  const endPointer = (event: PointerEvent, cancelled: boolean) => {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
    if (p.panning) {
      p.panning = false;
      callbacks.onPanEnd?.();
      return;
    }
    if (cancelled) return;
    const moved = Math.hypot(p.x - p.startX, p.y - p.startY);
    const elapsed = performance.now() - p.startTime;
    if (pointers.size === 0 && moved < DRAG_THRESHOLD && elapsed < 650) {
      callbacks.onTap(p.x, p.y);
    }
  };

  const onPointerUp = (event: PointerEvent) => endPointer(event, false);
  const onPointerCancel = (event: PointerEvent) => endPointer(event, true);
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    callbacks.onWheel(event.deltaY);
  };
  const preventContext = (event: Event) => event.preventDefault();
  const preventSelection = (event: Event) => event.preventDefault();

  target.addEventListener("pointerdown", onPointerDown);
  target.addEventListener("pointermove", onPointerMove);
  target.addEventListener("pointerup", onPointerUp);
  target.addEventListener("pointercancel", onPointerCancel);
  target.addEventListener("wheel", onWheel, { passive: false });
  target.addEventListener("contextmenu", preventContext);
  target.addEventListener("selectstart", preventSelection);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  return {
    isDown(code: string) {
      return down.has(code);
    },
    consumePress(code: string) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    flushPresses() {
      pressed.clear();
    },
    destroy() {
      target.removeEventListener("pointerdown", onPointerDown);
      target.removeEventListener("pointermove", onPointerMove);
      target.removeEventListener("pointerup", onPointerUp);
      target.removeEventListener("pointercancel", onPointerCancel);
      target.removeEventListener("wheel", onWheel);
      target.removeEventListener("contextmenu", preventContext);
      target.removeEventListener("selectstart", preventSelection);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
