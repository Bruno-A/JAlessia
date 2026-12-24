import * as THREE from "three";

/**
 * Boucle d'animation du jeu : le rappel `frame` recoit le pas de temps et
 * decide lui-meme de dessiner ou non. L'ecran de creation n'utilise pas cette
 * boucle : il ne dessine que sur changement (rendu a la demande).
 */
export function createLoop(renderer: THREE.WebGLRenderer, frame: (deltaSeconds: number) => void): () => void {
  let last = performance.now();
  renderer.setAnimationLoop((now: number) => {
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    frame(delta);
  });
  return () => renderer.setAnimationLoop(null);
}
