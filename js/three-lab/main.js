import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelCatalog } from "./model-catalog.js";

const viewer = document.querySelector("#viewer");
const status = document.querySelector("#viewer-status");
const modelName = document.querySelector("#model-name");
const modelCount = document.querySelector("#model-count");
const modelList = document.querySelector("#model-list");
const emptyState = document.querySelector("#empty-state");
const emptyStateTitle = emptyState.querySelector("strong");
const emptyStateMessage = emptyState.querySelector("span");
const viewerHint = document.querySelector("#viewer-hint");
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

let activeModel = null;
let activeCatalogButton = null;
let loadSequence = 0;
status.textContent = "Nenhum modelo disponível ainda.";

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

function replaceModel(nextModel, entry, catalogButton) {
  if (activeModel) {
    modelContainer.remove(activeModel);
    disposeModel(activeModel);
  }
  activeModel = nextModel;
  modelContainer.add(activeModel);
  modelName.textContent = entry.title;
  emptyState.hidden = true;
  viewerHint.hidden = false;
  resetButton.disabled = false;
  if (activeCatalogButton) activeCatalogButton.setAttribute("aria-pressed", "false");
  activeCatalogButton = catalogButton;
  activeCatalogButton.setAttribute("aria-pressed", "true");
  controls.reset();
}

const gltfLoader = new GLTFLoader();
const siteRoot = new URL("../../", import.meta.url);

function renderCatalog() {
  modelCount.textContent = `${modelCatalog.length} ${modelCatalog.length === 1 ? "modelo" : "modelos"}`;
  modelList.replaceChildren();

  if (modelCatalog.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "catalog-empty";
    emptyMessage.textContent = "Novos modelos publicados aparecerão aqui.";
    modelList.append(emptyMessage);
    emptyStateTitle.textContent = "Nenhum modelo disponível";
    emptyStateMessage.textContent = "Os modelos publicados pela equipe GEOverse aparecerão aqui.";
    return;
  }

  emptyStateTitle.textContent = "Escolha um modelo";
  emptyStateMessage.textContent = "Selecione um item na biblioteca para começar a explorar.";
  emptyState.hidden = false;
  status.textContent = "Selecione um modelo na biblioteca para iniciar a visualização.";

  modelCatalog.forEach((entry) => {
    const button = document.createElement("button");
    button.className = "model-option";
    button.type = "button";
    button.setAttribute("aria-pressed", "false");

    const title = document.createElement("span");
    title.className = "model-option-title";
    title.textContent = entry.title;
    button.append(title);

    if (entry.category) {
      const category = document.createElement("span");
      category.className = "model-option-meta";
      category.textContent = entry.category;
      button.append(category);
    }

    if (entry.description) {
      const description = document.createElement("span");
      description.className = "model-option-description";
      description.textContent = entry.description;
      button.append(description);
    }

    button.addEventListener("click", () => loadCatalogModel(entry, button));
    modelList.append(button);
  });
}

function loadCatalogModel(entry, catalogButton) {
  const requestId = ++loadSequence;
  const modelUrl = new URL(entry.src, siteRoot).href;
  status.textContent = `Carregando ${entry.title}…`;

  gltfLoader.load(
    modelUrl,
    (gltf) => {
      let nextModel;
      try {
        nextModel = normalizeModel(gltf.scene);
      } catch (error) {
        console.error(`Unable to prepare model "${entry.title}":`, error);
        disposeModel(gltf.scene);
        if (requestId === loadSequence) {
          status.textContent = `Não foi possível preparar ${entry.title}.`;
        }
        return;
      }

      if (requestId !== loadSequence) {
        disposeModel(nextModel);
        return;
      }

      replaceModel(nextModel, entry, catalogButton);
      status.textContent = `${entry.title} carregado. Arraste para girar e use o scroll para aproximar.`;
    },
    (progress) => {
      if (requestId === loadSequence && progress.lengthComputable) {
        const percent = Math.round((progress.loaded / progress.total) * 100);
        status.textContent = `Carregando ${entry.title}… ${percent}%`;
      }
    },
    (error) => {
      console.error(`Unable to load model "${entry.title}":`, error);
      if (requestId === loadSequence) {
        status.textContent = `Não foi possível carregar ${entry.title}. Tente novamente mais tarde.`;
      }
    },
  );
}

renderCatalog();

resetButton.addEventListener("click", () => {
  if (!activeModel) return;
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
  if (activeModel) disposeModel(activeModel);
  renderer.dispose();
});
