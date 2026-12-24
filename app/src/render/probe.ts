import * as THREE from "three";
import { createRenderer } from "./app/createRenderer";
import { createIsometricCamera } from "./app/createCamera";
import { createLoop } from "./app/createLoop";
import { EngravingBatch, xform } from "./engraving/batch";
import { createEngravingMaterial, engravingShared, PAPER_HEX } from "./engraving/engraving";

/** Scene d'essai du shader gravure (validee avant de produire le contenu). */
export function startProbe(container: HTMLElement): void {
  const renderer = createRenderer(container);
  engravingShared.uPixelRatio.value = renderer.getPixelRatio();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);

  const iso = createIsometricCamera(new THREE.Vector3(0, 1, 0), 15, 30);
  iso.fit(container.clientWidth, container.clientHeight);

  // --- Sol ---
  const groundBatch = new EngravingBatch();
  const groundGeo = new THREE.PlaneGeometry(26, 26);
  groundBatch.add(groundGeo, xform(0, 0, 0, -Math.PI / 2, 0, 0), "#f4eee0", { toneShift: -0.07 });
  // chemin
  groundBatch.add(new THREE.PlaneGeometry(3, 16), xform(2, 0.02, 0, -Math.PI / 2, 0, 0.2), "#f7edd6", {
    toneShift: -0.2,
    outline: false,
  });
  scene.add(
    groundBatch.build({
      paperAmount: 0.7,
      groundNoise: 0.14,
      lineStrength: 0.9,
      rim: 0.25,
      seed: 3.7,
      outlineThickness: 0.03,
    }),
  );

  // --- Props ---
  const props = new EngravingBatch();
  // caisse
  props.add(new THREE.BoxGeometry(1, 1, 1), xform(-3, 0.5, 2, 0, 0.4, 0), "#c98a4b");
  // sphere
  props.add(new THREE.SphereGeometry(0.9, 20, 14), xform(-0.5, 0.9, 2), "#f2ede0");
  // capsule personnage
  props.add(new THREE.CapsuleGeometry(0.4, 0.7, 6, 14), xform(1.2, 0.85, 2), "#e7e0d0");
  props.add(new THREE.SphereGeometry(0.42, 18, 12), xform(1.2, 1.85, 2), "#f5efe2");
  props.add(new THREE.ConeGeometry(0.16, 0.42, 8), xform(0.98, 2.3, 2, 0, 0, 0.18), "#f2e9d6");
  props.add(new THREE.ConeGeometry(0.16, 0.42, 8), xform(1.42, 2.3, 2, 0, 0, -0.18), "#f2e9d6");
  // arbre
  props.add(new THREE.CylinderGeometry(0.16, 0.24, 1.5, 10), xform(-3, 0.75, -2), "#b08a5c");
  props.add(new THREE.IcosahedronGeometry(1.0, 1), xform(-3, 2.1, -2), "#c9cf9e");
  props.add(new THREE.IcosahedronGeometry(0.7, 1), xform(-2.3, 2.0, -1.6), "#c9cf9e");
  // torii
  const red = "#c9553d";
  props.add(new THREE.CylinderGeometry(0.16, 0.2, 3.6, 10), xform(3.2, 1.8, -2), red);
  props.add(new THREE.CylinderGeometry(0.16, 0.2, 3.6, 10), xform(5.4, 1.8, -2), red);
  props.add(new THREE.BoxGeometry(3.6, 0.26, 0.36), xform(4.3, 3.75, -2), red);
  props.add(new THREE.BoxGeometry(3.0, 0.2, 0.26), xform(4.3, 3.15, -2), red);
  // lanternes
  props.add(new THREE.CylinderGeometry(0.24, 0.34, 0.3, 8), xform(2.4, 0.15, 0), "#b9b2a2");
  props.add(new THREE.CylinderGeometry(0.14, 0.16, 1.0, 8), xform(2.4, 0.8, 0), "#b9b2a2");
  props.add(new THREE.BoxGeometry(0.5, 0.42, 0.5), xform(2.4, 1.55, 0), "#f0d79c");
  props.add(new THREE.ConeGeometry(0.52, 0.36, 4), xform(2.4, 1.95, 0, 0, Math.PI / 4, 0), "#a9a292");
  scene.add(props.build({ paperAmount: 0.62, lineStrength: 1, rim: 1, groundNoise: 0.06, outlineThickness: 0.035 }));

  // --- Eau ---
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 3.2, 1, 1),
    createEngravingMaterial({
      tint: "#a8bccf",
      pattern: "water",
      paperAmount: 0.62,
      rim: 0,
      toneShift: -0.05,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.03, -5);
  scene.add(water);

  // --- Objet individuel avec contour (verif du chemin mesh isole) ---
  const lone = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.55, 0.18, 64, 10),
    createEngravingMaterial({ tint: "#d8c7a0" }),
  );
  lone.position.set(4.8, 1.0, 2.4);
  const hull = new THREE.Mesh(
    (() => {
      const g = lone.geometry.clone();
      g.computeVertexNormals();
      return g;
    })(),
    new THREE.ShaderMaterial({
      uniforms: { uInk: engravingShared.uInk, uThickness: { value: 0.035 } },
      vertexShader: `uniform float uThickness; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * uThickness, 1.0); }`,
      fragmentShader: `uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk * 0.55, 1.0); }`,
      side: THREE.BackSide,
    }),
  );
  lone.add(hull);
  scene.add(lone);

  const onResize = () => {
    renderer.setSize(container.clientWidth, container.clientHeight);
    iso.fit(container.clientWidth, container.clientHeight);
    engravingShared.uPixelRatio.value = renderer.getPixelRatio();
  };
  window.addEventListener("resize", onResize);

  createLoop(renderer, (dt) => {
    engravingShared.uTime.value += dt;
    renderer.render(scene, iso.camera);
  });
}
