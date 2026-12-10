/* ============================================================================
   Analytica 3D Physics Lab — Reusable Lab Shell & Inkworks 3D Rendering Kit
   Requires an importmap in the host HTML mapping "three" to vendor/three/three.module.js
   so OrbitControls resolves "three" cleanly offline without any build step.
   ============================================================================ */

import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';

export { THREE, OrbitControls };

export const THEME_STORAGE_KEY = 'analytica-theme';

export const INK_COLORS = Object.freeze({
  ink: '#151822',
  lightGrey: '#dce2ec',
  alloy: '#eef1f6',
  steel: '#c5cfdd',
  darkGrey: '#aeb8c7',
  blue: '#2563eb',
  green: '#059669',
  amber: '#d97706',
  red: '#dc2626',
});

let sharedToonRamp = null;
let sharedInkLineMaterial = null;

/**
 * Shared 3-step nearest-filtered gradient texture for crisp Inkworks cel/toon shading.
 */
function getToonRamp() {
  if (sharedToonRamp) return sharedToonRamp;
  const data = new Uint8Array([
    158, 158, 158, 255,
    208, 208, 208, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonRamp = tex;
  return sharedToonRamp;
}

function getInkLineMaterial() {
  if (sharedInkLineMaterial) return sharedInkLineMaterial;
  sharedInkLineMaterial = new THREE.LineBasicMaterial({
    color: INK_COLORS.ink,
    transparent: true,
    opacity: 0.9,
  });
  return sharedInkLineMaterial;
}

function createSilhouetteMaterial(width = 0.002) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(INK_COLORS.ink) },
      uPx: { value: width },
    },
    vertexShader: /* glsl */ `
      uniform float uPx;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uPx * max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
  });
}

/**
 * Creates a cel/toon material matching the Inkworks light-grey drafting palette.
 */
export function createToonMaterial(color = INK_COLORS.lightGrey, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonRamp(),
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    ...extra,
  });
}

/**
 * Builds a 3D part in the Inkworks style:
 * light-grey cel/toon material + crisp #151822 ink edge outlines (EdgesGeometry + LineSegments)
 * plus an optional screen-space ink silhouette contour for curved shapes like spheres/cylinders.
 *
 * @param {THREE.BufferGeometry} geometry
 * @param {string|number} [color='#dce2ec']
 * @param {object} [options]
 * @returns {THREE.Group}
 */
export function createInkPart(geometry, color = INK_COLORS.lightGrey, options = {}) {
  const {
    edgeThreshold = 25,
    edges = true,
    silhouette = true,
    silhouetteWidth = 0.002,
    opacity = 1,
    transparent = false,
    side = THREE.FrontSide,
    depthWrite = true,
  } = options;

  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }

  const group = new THREE.Group();

  const material = createToonMaterial(color, {
    opacity,
    transparent,
    side,
    depthWrite,
    polygonOffset: !transparent,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);

  let edgeLines = null;
  if (edges !== false) {
    const edgesGeo = new THREE.EdgesGeometry(geometry, edgeThreshold);
    edgeLines = new THREE.LineSegments(edgesGeo, getInkLineMaterial());
    group.add(edgeLines);
  }

  let outlineMesh = null;
  if (silhouette && !transparent) {
    const outlineMat = createSilhouetteMaterial(silhouetteWidth);
    outlineMesh = new THREE.Mesh(geometry, outlineMat);
    outlineMesh.castShadow = false;
    outlineMesh.receiveShadow = false;
    group.add(outlineMesh);
  }

  group.userData = {
    mesh,
    material,
    edges: edgeLines,
    outline: outlineMesh,
  };

  group.setColor = (nextColor) => {
    material.color.set(nextColor);
  };

  return group;
}

/**
 * Hidden-line dashed ghost housing (for cutaways or translucent casings).
 */
export function createInkGhost(geometry, threshold = 28) {
  const group = new THREE.Group();
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x6b8ab0,
    transparent: true,
    opacity: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dashMat = new THREE.LineDashedMaterial({
    color: INK_COLORS.ink,
    transparent: true,
    opacity: 0.45,
    dashSize: 0.08,
    gapSize: 0.06,
  });

  group.add(new THREE.Mesh(geometry, fillMat));
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, threshold), dashMat);
  lines.computeLineDistances();
  group.add(lines);
  return group;
}

/**
 * Reads stored theme from localStorage (defaults to 'light').
 */
export function getStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/**
 * Applies 'light' or 'dark' theme to documentElement and persists to localStorage.
 */
export function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  window.dispatchEvent(new CustomEvent('analytica:themechange', { detail: { theme: normalized } }));
  return normalized;
}

function updateThemeButton(btn, theme) {
  if (!btn) return;
  if (theme === 'dark') {
    btn.textContent = '☀️ লাইট';
    btn.title = 'লাইট মোড চালু করুন';
    btn.setAttribute('aria-label', 'লাইট মোড চালু করুন');
  } else {
    btn.textContent = '🌙 ডার্ক';
    btn.title = 'ডার্ক মোড চালু করুন';
    btn.setAttribute('aria-label', 'ডার্ক মোড চালু করুন');
  }
}

/**
 * Initializes the complete Analytica 3D Physics Lab shell:
 * - 52px Top Header ("← ল্যাব হাব", Bangla title, Light/Dark toggle, Reset button)
 * - Responsive 70%/30% Desktop & 50vh/bottom Mobile layout
 * - Three.js Scene, PerspectiveCamera, WebGLRenderer, OrbitControls, Inkworks flat toon lights
 * - ResizeObserver & animation loop helpers
 *
 * @param {object} [config]
 */
export function initLabShell(config = {}) {
  const {
    title = document.title || 'অ্যানালিটিকা ৩ডি ফিজিক্স ল্যাব',
    hubHref = new URL('../index.html', import.meta.url).href,
    resetLabel = '↺ রিসেট',
    stageHint = 'ড্র্যাগ: ঘোরান · স্ক্রল: জুম · ডাবল-ক্লিক: রিসেট ক্যামেরা',
    mount = document.body,
    onReset = null,
    onThemeChange = null,
    camera: camCfg = {},
    controls: ctrlCfg = {},
  } = config;

  let currentTheme = applyTheme(getStoredTheme());
  if (typeof onThemeChange === 'function') {
    onThemeChange(currentTheme);
  }

  document.body.classList.add('is-lab-page');

  // Reuse existing shell elements if already declared in HTML, otherwise create them
  let header = mount.querySelector(':scope > .lab-header');
  if (!header) {
    header = document.createElement('header');
    header.className = 'lab-header';
    header.innerHTML = `
      <div class="lab-header-left">
        <a class="btn-hub" href="${hubHref}">← ল্যাব হাব</a>
        <h1 class="lab-title"></h1>
      </div>
      <div class="lab-header-actions">
        <button type="button" class="btn-header btn-theme" data-role="theme-toggle"></button>
        <button type="button" class="btn-header btn-reset" data-role="reset-btn"></button>
      </div>
    `;
    mount.prepend(header);
  }

  const titleEl = header.querySelector('.lab-title');
  if (titleEl) titleEl.textContent = title;

  const hubLink = header.querySelector('.btn-hub');
  if (hubLink) {
    hubLink.textContent = '← ল্যাব হাব';
    hubLink.setAttribute('href', hubHref);
  }

  const themeBtn = header.querySelector('[data-role="theme-toggle"], .btn-theme');
  const resetBtn = header.querySelector('[data-role="reset-btn"], .btn-reset');
  if (resetBtn) resetBtn.textContent = resetLabel;
  updateThemeButton(themeBtn, currentTheme);

  let workspace = mount.querySelector(':scope > .lab-workspace');
  if (!workspace) {
    workspace = document.createElement('main');
    workspace.className = 'lab-workspace';
    mount.appendChild(workspace);
  }

  let stage = workspace.querySelector(':scope > .lab-stage');
  if (!stage) {
    stage = document.createElement('section');
    stage.className = 'lab-stage';
    stage.setAttribute('aria-label', '৩ডি সিমুলেশন ক্যানভাস');
    workspace.appendChild(stage);
  }

  let canvas = stage.querySelector(':scope > .lab-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'lab-canvas';
    stage.prepend(canvas);
  }

  let hud = stage.querySelector(':scope > .stage-hud');
  if (!hud) {
    hud = document.createElement('div');
    hud.className = 'stage-hud';
    hud.innerHTML = `
      <div class="stage-hud-top"></div>
      <div class="stage-hud-bottom">
        <span class="stage-hint">${stageHint}</span>
      </div>
    `;
    stage.appendChild(hud);
  }

  let panel = workspace.querySelector(':scope > .lab-panel');
  if (!panel) {
    panel = document.createElement('aside');
    panel.className = 'lab-panel';
    panel.setAttribute('aria-label', 'নিয়ন্ত্রণ ও ফলাফল প্যানেল');
    workspace.appendChild(panel);
  }

  // ---------- Three.js Scene, Camera, Renderer, Controls ----------
  const {
    fov = 36,
    near = 0.05,
    far = 200,
    position: initialCamPos = [4.2, 3.0, 5.8],
    target: initialTarget = [0, 0, 0],
  } = camCfg;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  camera.position.set(initialCamPos[0], initialCamPos[1], initialCamPos[2]);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = ctrlCfg.enableDamping ?? true;
  controls.dampingFactor = ctrlCfg.dampingFactor ?? 0.08;
  controls.enablePan = ctrlCfg.enablePan ?? true;
  controls.enableZoom = ctrlCfg.enableZoom ?? true;
  controls.minDistance = ctrlCfg.minDistance ?? 1.2;
  controls.maxDistance = ctrlCfg.maxDistance ?? 40;
  controls.minPolarAngle = ctrlCfg.minPolarAngle ?? 0;
  controls.maxPolarAngle = ctrlCfg.maxPolarAngle ?? Math.PI * 0.92;
  controls.target.set(initialTarget[0], initialTarget[1], initialTarget[2]);
  controls.update();

  // Inkworks flat cel/toon lighting (bright hemisphere + key directional, zero dark shadows)
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb8c2d4, 1.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(5, 8, 6);
  keyLight.castShadow = false;
  scene.add(keyLight);

  // ---------- Resize Handling ----------
  function resize() {
    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  window.addEventListener('resize', resize);

  // ---------- Camera & Lab Reset ----------
  function resetCamera(pos = initialCamPos, target = initialTarget) {
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
  }

  const handleCanvasDblClick = () => resetCamera();
  canvas.addEventListener('dblclick', handleCanvasDblClick);

  const handleResetClick = () => {
    resetCamera();
    if (typeof onReset === 'function') {
      onReset();
    }
  };
  if (resetBtn) {
    resetBtn.addEventListener('click', handleResetClick);
  }

  // ---------- Theme Toggle ----------
  function setTheme(nextTheme) {
    currentTheme = applyTheme(nextTheme);
    updateThemeButton(themeBtn, currentTheme);
    if (typeof onThemeChange === 'function') {
      onThemeChange(currentTheme);
    }
    return currentTheme;
  }

  function toggleTheme() {
    return setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  const handleThemeClick = () => toggleTheme();
  if (themeBtn) {
    themeBtn.addEventListener('click', handleThemeClick);
  }

  // ---------- Render Loop ----------
  let rafId = null;
  let lastTime = performance.now();
  let startTime = lastTime;

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startLoop(onFrame) {
    stopLoop();
    lastTime = performance.now();
    startTime = lastTime;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      const elapsed = (now - startTime) / 1000;
      lastTime = now;

      if (typeof onFrame === 'function') {
        onFrame(dt, elapsed);
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);
  }

  function dispose() {
    stopLoop();
    resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('dblclick', handleCanvasDblClick);
    if (resetBtn) resetBtn.removeEventListener('click', handleResetClick);
    if (themeBtn) themeBtn.removeEventListener('click', handleThemeClick);
    controls.dispose();
    renderer.dispose();
  }

  return {
    THREE,
    OrbitControls,
    scene,
    camera,
    renderer,
    controls,
    canvas,
    header,
    workspace,
    stage,
    hudTop: hud.querySelector('.stage-hud-top'),
    hudBottom: hud.querySelector('.stage-hud-bottom'),
    panel,
    hemiLight,
    keyLight,
    get theme() {
      return currentTheme;
    },
    setTheme,
    toggleTheme,
    resetCamera,
    resize,
    startLoop,
    stopLoop,
    createInkPart,
    createInkGhost,
    createToonMaterial,
    dispose,
  };
}
