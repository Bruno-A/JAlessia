/**
 * Entrees unifiees clavier / souris / tactile.
 * Un seul jeu d'evenements pointeur : tap court = clic/touche, deux doigts = pincement (zoom).
 */

export interface PointerCallbacks {
  onTap(x: number, y: number): void;
  onPinch(scaleFactor: number): void;
  onWheel(deltaY: number): void;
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

export function attachControls(target: HTMLElement, callbacks: PointerCallbacks): Controls {
  const down = new Set<string>();
  const pressed = new Set<string>();
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; startTime: number }>();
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
    });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    p.x = event.clientX;
    p.y = event.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 1 && dist > 1) {
        callbacks.onPinch(pinchDistance / dist);
      }
      pinchDistance = dist;
    }
  };

  const endPointer = (event: PointerEvent, cancelled: boolean) => {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
    if (cancelled) return;
    const moved = Math.hypot(p.x - p.startX, p.y - p.startY);
    const elapsed = performance.now() - p.startTime;
    if (pointers.size === 0 && moved < 14 && elapsed < 650) {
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

  target.addEventListener("pointerdown", onPointerDown);
  target.addEventListener("pointermove", onPointerMove);
  target.addEventListener("pointerup", onPointerUp);
  target.addEventListener("pointercancel", onPointerCancel);
  target.addEventListener("wheel", onWheel, { passive: false });
  target.addEventListener("contextmenu", preventContext);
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
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
