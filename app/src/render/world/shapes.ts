import * as THREE from "three";

/** Toit a deux pans (prisme triangulaire), faitage parallele a X, base a y = 0. */
export function prismRoofGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const A: [number, number, number] = [-w, 0, -d];
  const B: [number, number, number] = [-w, 0, d];
  const C: [number, number, number] = [-w, height, 0];
  const D: [number, number, number] = [w, 0, -d];
  const E: [number, number, number] = [w, 0, d];
  const F: [number, number, number] = [w, height, 0];

  const tris: [number, number, number][][] = [
    // pan z+
    [B, E, F],
    [B, F, C],
    // pan z-
    [D, A, C],
    [D, C, F],
    // pignons
    [A, B, C],
    [D, F, E],
    // dessous
    [A, D, E],
    [A, E, B],
  ];
  const positions: number[] = [];
  for (const tri of tris) {
    for (const v of tri) positions.push(v[0], v[1], v[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.computeVertexNormals();
  return geo;
}

/** Toit de pagode a pans retrousses (profil concave) : base a y = 0, sommet a y = height. */
export function pagodaRoofGeometry(radius: number, height: number, sides = 4): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.93, height * 0.1),
    new THREE.Vector2(radius * 0.76, height * 0.28),
    new THREE.Vector2(radius * 0.54, height * 0.5),
    new THREE.Vector2(radius * 0.33, height * 0.72),
    new THREE.Vector2(radius * 0.17, height * 0.88),
    new THREE.Vector2(radius * 0.06, height * 0.97),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, sides);
  geo.rotateY(Math.PI / sides);
  return geo;
}

/** Ruban horizontal (bande de terrain) le long d'une liste de points, a une altitude donnee. */
export function ribbonGeometry(points: { x: number; z: number }[], halfWidth: number, y: number, joinRound = true): THREE.BufferGeometry {
  const positions: number[] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const aL = [a.x + nx * halfWidth, y, a.z + nz * halfWidth];
    const aR = [a.x - nx * halfWidth, y, a.z - nz * halfWidth];
    const bL = [b.x + nx * halfWidth, y, b.z + nz * halfWidth];
    const bR = [b.x - nx * halfWidth, y, b.z - nz * halfWidth];
    // normale vers +Y : ordre (aL, aR, bR), (aL, bR, bL) pour un ruban vu de dessus
    positions.push(...aL, ...bL, ...bR, ...aL, ...bR, ...aR);
    if (joinRound) {
      // petit disque de jonction pour eviter les coins ouverts
      const c = [a.x, y, a.z];
      const seg = 8;
      for (let s = 0; s < seg; s += 1) {
        const a0 = (s / seg) * Math.PI * 2;
        const a1 = ((s + 1) / seg) * Math.PI * 2;
        positions.push(
          ...c,
          a.x + Math.cos(a1) * halfWidth, y, a.z + Math.sin(a1) * halfWidth,
          a.x + Math.cos(a0) * halfWidth, y, a.z + Math.sin(a0) * halfWidth,
        );
      }
    }
  }
  // disque de fin
  const last = points[n - 1];
  const seg = 10;
  for (let s = 0; s < seg; s += 1) {
    const a0 = (s / seg) * Math.PI * 2;
    const a1 = ((s + 1) / seg) * Math.PI * 2;
    positions.push(
      last.x, y, last.z,
      last.x + Math.cos(a1) * halfWidth, y, last.z + Math.sin(a1) * halfWidth,
      last.x + Math.cos(a0) * halfWidth, y, last.z + Math.sin(a0) * halfWidth,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.computeVertexNormals();
  return geo;
}

/** Bande de riviere qui suit riverZ(x), altitude y. Faces tournees vers le haut (+Y), comme ribbonGeometry. */
export function riverRibbonGeometry(
  riverZ: (x: number) => number,
  xMin: number,
  xMax: number,
  halfWidth: number,
  y: number,
  step = 1.5,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const count = Math.ceil((xMax - xMin) / step);
  for (let i = 0; i < count; i += 1) {
    const x0 = xMin + i * step;
    const x1 = x0 + step;
    const z0 = riverZ(x0);
    const z1 = riverZ(x1);
    // Meme ordre que ribbonGeometry : cote « +z » en premier, sinon la normale pointe vers le bas
    // et le ruban est elimine par le back-face culling (riviere et berges invisibles vues de dessus).
    const aL = [x0, y, z0 + halfWidth];
    const aR = [x0, y, z0 - halfWidth];
    const bL = [x1, y, z1 + halfWidth];
    const bR = [x1, y, z1 - halfWidth];
    positions.push(...aL, ...bL, ...bR, ...aL, ...bR, ...aR);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.computeVertexNormals();
  return geo;
}

/** Generateur pseudo-aleatoire deterministe. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
