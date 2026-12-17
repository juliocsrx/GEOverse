import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createTerrainModel } from "./terrain-model.js";

const viewer = document.querySelector("#viewer");
const status = document.querySelector("#viewer-status");
const modelName = document.querySelector("#model-name");
const loadButton = document.querySelector("#load-model");
const modelFile = document.querySelector("#model-file");
const wireframeButton = document.querySelector("#toggle-wireframe");
const resetButton = document.querySelector("#reset-camera");

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(6, 5.4, 7);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (error) {
  console.error("WebGL initialization failed:", error);
  status.textContent = "Não foi possível iniciar o WebGL neste navegador.";
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x0b1522, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewer.appendChild(renderer.domElement);
renderer.domElement.setAttribute("aria-label", "Modelo 3D interativo");
renderer.domElement.setAttribute("tabindex", "0");

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 3;
controls.maxDistance = 13;
controls.maxPolarAngle = Math.PI * 0.48;
controls.target.set(0, 0.3, 0);
controls.saveState();

scene.add(new THREE.HemisphereLight(0xd8eee7, 0x14252e, 2.2));

const keyLight = new THREE.DirectionalLight(0xffdfbd, 3.2);
keyLight.position.set(4, 8, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const fillLight = new THREE.PointLight(0x45c99a, 28, 12);
fillLight.position.set(-4, 3, -3);
scene.add(fillLight);

const grid = new THREE.GridHelper(10, 20, 0x34745f, 0x28444c);
grid.position.y = -0.29;
grid.material.transparent = true;
grid.material.opacity = 0.42;
scene.add(grid);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.ShadowMaterial({ opacity: 0.22 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.3;
ground.receiveShadow = true;
scene.add(ground);

const modelContainer = new THREE.Group();
scene.add(modelContainer);

let activeModel = createTerrainModel();
let wireframeEnabled = false;
modelContainer.add(activeModel);
status.textContent = "Terreno demonstrativo carregado. Arraste para girar e use o scroll para aproximar.";

function resizeRenderer() {
  const { width, height } = viewer.getBoundingClientRect();
  if (width === 0 || height === 0) return;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function disposeModel(object) {
  const textures = new Set();
  object.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (!child.material) return;

    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value && value.isTexture) textures.add(value);
      });
      material.dispose();
    });
  });
  textures.forEach((texture) => texture.dispose());
}

function setModelWireframe(enabled) {
  activeModel.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      material.wireframe = enabled;
      material.needsUpdate = true;
    });
  });
}

function normalizeModel(object) {
  const bounds = new THREE.Box3().setFromObject(object);
  const size = bounds.getSize(new THREE.Vector3());
  const largestDimension = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(largestDimension) || largestDimension <= 0) {
    throw new Error("O modelo não possui dimensões válidas.");
  }

  object.position.sub(bounds.getCenter(new THREE.Vector3()));
  const wrapper = new THREE.Group();
  wrapper.add(object);
  wrapper.scale.setScalar(4.4 / largestDimension);
  return wrapper;
}

function replaceModel(nextModel, name) {
  modelContainer.remove(activeModel);
  disposeModel(activeModel);

  activeModel = nextModel;
  modelContainer.add(activeModel);
  wireframeEnabled = false;
  wireframeButton.setAttribute("aria-pressed", "false");
  wireframeButton.textContent = "Mostrar malha";
  modelName.textContent = name;
  controls.reset();
}

const gltfLoader = new GLTFLoader();

async function loadGlb(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".glb")) {
    status.textContent = "Selecione um arquivo no formato .glb.";
    modelFile.value = "";
    return;
  }

  loadButton.disabled = true;
  status.textContent = `Carregando ${file.name}…`;

  try {
    const data = await file.arrayBuffer();
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.parse(data, "", resolve, reject);
    });
    const model = normalizeModel(gltf.scene);
    replaceModel(model, file.name);
    status.textContent = `${file.name} carregado. Arraste para girar e use o scroll para aproximar.`;
  } catch (error) {
    console.error("Unable to load 3D model:", error);
    status.textContent = `Não foi possível carregar ${file.name}. Verifique se o arquivo .glb é válido.`;
  } finally {
    loadButton.disabled = false;
    modelFile.value = "";
  }
}

loadButton.addEventListener("click", () => modelFile.click());
modelFile.addEventListener("change", () => loadGlb(modelFile.files[0]));

wireframeButton.addEventListener("click", () => {
  wireframeEnabled = !wireframeEnabled;
  setModelWireframe(wireframeEnabled);
  wireframeButton.setAttribute("aria-pressed", String(wireframeEnabled));
  wireframeButton.textContent = wireframeEnabled ? "Ocultar malha" : "Mostrar malha";
  status.textContent = wireframeEnabled ? "Visualização em malha ativada." : "Visualização em malha desativada.";
});

resetButton.addEventListener("click", () => {
  controls.reset();
  status.textContent = "Visualização reiniciada.";
});

window.addEventListener("resize", resizeRenderer);
resizeRenderer();

let animationFrame;
function render() {
  animationFrame = window.requestAnimationFrame(render);
  controls.update();
  renderer.render(scene, camera);
}
render();

window.addEventListener("beforeunload", () => {
  window.cancelAnimationFrame(animationFrame);
  controls.dispose();
  disposeModel(activeModel);
  renderer.dispose();
});
