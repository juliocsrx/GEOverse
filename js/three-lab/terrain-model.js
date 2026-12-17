import * as THREE from "three";

const terrainColors = [
  { height: 0.08, color: new THREE.Color("#176b72") },
  { height: 0.32, color: new THREE.Color("#258c63") },
  { height: 0.58, color: new THREE.Color("#86a15a") },
  { height: 0.8, color: new THREE.Color("#c49b62") },
  { height: 1, color: new THREE.Color("#b95f43") },
];

function terrainColor(height, target) {
  for (let index = 1; index < terrainColors.length; index += 1) {
    const upper = terrainColors[index];
    if (height <= upper.height) {
      const lower = terrainColors[index - 1];
      const progress = (height - lower.height) / (upper.height - lower.height);
      return target.lerpColors(lower.color, upper.color, THREE.MathUtils.clamp(progress, 0, 1));
    }
  }
  return target.copy(terrainColors[terrainColors.length - 1].color);
}

function elevation(x, z) {
  const peaks = [
    { x: -0.95, z: -0.42, height: 0.94, spread: 0.42 },
    { x: 0.12, z: -0.08, height: 1.18, spread: 0.58 },
    { x: 0.92, z: 0.62, height: 0.76, spread: 0.47 },
    { x: -1.02, z: 0.9, height: 0.43, spread: 0.64 },
  ];

  const hills = peaks.reduce((total, peak) => {
    const distance = (x - peak.x) ** 2 + (z - peak.z) ** 2;
    return total + peak.height * Math.exp(-distance / peak.spread);
  }, 0);
  const detail = 0.045 * Math.sin(x * 5.2) * Math.cos(z * 4.4);
  return Math.max(0.06, 0.08 + hills + detail);
}

export function createTerrainModel() {
  const segments = 72;
  const size = 4.4;
  const positions = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();

  for (let row = 0; row <= segments; row += 1) {
    const z = ((row / segments) - 0.5) * size;
    for (let column = 0; column <= segments; column += 1) {
      const x = ((column / segments) - 0.5) * size;
      const y = elevation(x, z);
      positions.push(x, y, z);
      terrainColor(THREE.MathUtils.clamp(y / 1.65, 0.08, 1), color);
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let row = 0; row < segments; row += 1) {
    for (let column = 0; column < segments; column += 1) {
      const upperLeft = row * (segments + 1) + column;
      const upperRight = upperLeft + 1;
      const lowerLeft = upperLeft + segments + 1;
      const lowerRight = lowerLeft + 1;
      indices.push(upperLeft, lowerLeft, upperRight, upperRight, lowerLeft, lowerRight);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
      side: THREE.DoubleSide,
    }),
  );
  terrain.name = "Superfície topográfica";
  terrain.castShadow = true;
  terrain.receiveShadow = true;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(size, 0.22, size),
    new THREE.MeshStandardMaterial({ color: "#183742", roughness: 0.72, metalness: 0.12 }),
  );
  base.position.y = -0.15;
  base.name = "Base do terreno";
  base.castShadow = true;
  base.receiveShadow = true;

  const group = new THREE.Group();
  group.name = "Terreno topográfico demonstrativo";
  group.add(base, terrain);
  return group;
}
