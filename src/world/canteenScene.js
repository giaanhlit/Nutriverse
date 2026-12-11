import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PRODUCTS, SHELVES_META, WIDE_SHAPES, getResolvedInstance } from '../data/products.js';
import { getMissionTargetGuide } from '../systems/missions.js';
import { cloneKayKitAsset, cloneRebuildAsset, groundAndScaleAsset } from './assetRegistry.js';
import {
  animateCharacters,
  createBibiCharacter,
  createCashierCharacter,
  createMrGermCharacter,
  createNutriPedestalMesh,
  createNutriSealMesh,
  createProfessorNutriCharacter
} from './characters.js';
import { createProductMesh } from './productFactory.js';

const LEGACY_FURNITURE_PREFIXES = [
  'Canteen_Plant_',
  'Counter_Main_',
  'Counter_Side_Prep',
  'Drink_Dispenser_Machine',
  'Ice_Cream_Freezer',
  'Kettle_Urn',
  'Oven_Microwave',
  'Round_Table_',
  'Stool_',
  'Tall_Drink_Cooler',
  'Warmer_Cabinet'
];

function makeDarkWoodFloorTextures(maxAniso = 4) {
  const size = 512;
  const colorC = document.createElement('canvas');
  colorC.width = colorC.height = size;
  const ctx = colorC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = size;
  const rCtx = roughC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = bumpC.height = size;
  const bCtx = bumpC.getContext('2d');

  const plankPalettes = [
    ['#5e3d28', '#4f321f'],
    ['#523421', '#452a19'],
    ['#68452e', '#583823'],
    ['#4b2f1e', '#3e2516']
  ];

  const cols = 4;
  const plankW = size / cols;
  const plankH = 256;

  ctx.fillStyle = '#2d1a0f';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);

  for (let c = 0; c < cols; c++) {
    const stagger = (c % 2) * (plankH * 0.5);
    for (let row = -1; row < 3; row++) {
      const x = c * plankW;
      const y = row * plankH + stagger;
      const [baseCol, grainCol] = plankPalettes[(c * 3 + Math.abs(row)) % plankPalettes.length];

      ctx.fillStyle = baseCol;
      ctx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      const rVal = 112 + ((c * 17 + Math.abs(row) * 23) % 30);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      bCtx.fillStyle = '#d8d8d8';
      bCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, plankW - 4, plankH - 4);
      ctx.clip();

      ctx.strokeStyle = grainCol;
      ctx.globalAlpha = 0.28;
      for (let g = 0; g < 14; g++) {
        const gx = x + 6 + g * ((plankW - 12) / 14);
        ctx.lineWidth = 1.2 + (g % 2) * 0.8;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        const wave = ((c + g) % 3 - 1) * 5;
        ctx.bezierCurveTo(gx + wave, y + plankH * 0.33, gx - wave, y + plankH * 0.66, gx, y + plankH);
        ctx.stroke();

        bCtx.strokeStyle = '#bcbcbc';
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(gx, y + 2);
        bCtx.lineTo(gx, y + plankH - 2);
        bCtx.stroke();
      }

      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#8b6043';
      ctx.beginPath();
      ctx.ellipse(x + plankW * (0.35 + ((c + Math.abs(row)) % 3) * 0.15), y + plankH * 0.45, 7, 18, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const map = new THREE.CanvasTexture(colorC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = Math.min(8, maxAniso);

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = Math.min(8, maxAniso);

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = Math.min(8, maxAniso);

  return { map, roughnessMap, bumpMap };
}

function makeStonePaverTexture(maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4ab9d';
  ctx.fillRect(0, 0, 256, 256);
  const tones = ['#dad1c3', '#cfc5b5', '#d5ccbd', '#c7bdad'];
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = tones[(r * 3 + col) % tones.length];
      ctx.beginPath();
      ctx.roundRect(col * 64 + 3, r * 64 + 3, 58, 58, 6);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeCampusLawnTexture(maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7e9c6a';
  ctx.fillRect(0, 0, 512, 512);
  const patches = ['#72905f', '#89a575', '#8f9e6b', '#6d885b'];
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = patches[i % patches.length];
    ctx.globalAlpha = 0.28;
    const x = (i * 97) % 512;
    const y = (i * 173) % 512;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + (i % 18), 10 + (i % 12), (i % 5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeSkyDomeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#7faec9');
  g.addColorStop(0.32, '#a7cde0');
  g.addColorStop(0.55, '#dcece7');
  g.addColorStop(0.7, '#eef2ec');
  g.addColorStop(1.0, '#dce5db');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyPlanarXZUVs(geometry, scale = 0.45) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * scale, pos.getZ(i) * scale);
  }
  uv.needsUpdate = true;
}

function makeWallStripeTexture(baseColor, stripeColor, maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.3;
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 28, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(20, 45, 70, 0.34)');
  g.addColorStop(0.65, 'rgba(20, 45, 70, 0.12)');
  g.addColorStop(1, 'rgba(20, 45, 70, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(title, subtitle, bg, border, maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 180, 28);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 72 : 96);
  if (subtitle) {
    ctx.font = '800 24px Nunito, sans-serif';
    ctx.fillStyle = '#fff9d6';
    ctx.fillText(subtitle, 256, 134);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeShelfBackTexture(topHex, bottomHex, accentHex, motif = 'slats', maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(1.0, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Soft LED cove light wash bands under the top cornice and each shelf tier
  for (const bandY of [48, 178, 308]) {
    const wash = ctx.createLinearGradient(0, bandY, 0, bandY + 110);
    wash.addColorStop(0.0, 'rgba(255, 255, 255, 0.20)');
    wash.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, bandY, 512, 110);
  }

  ctx.save();
  ctx.strokeStyle = accentHex;
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 3;

  if (motif === 'chevron') {
    for (let y = 24; y < 512; y += 56) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 64) {
        const py = y + ((x / 64) % 2 === 0 ? 0 : 18);
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
  } else if (motif === 'arch') {
    for (let col = 0; col < 4; col++) {
      const cx = col * 128 + 64;
      ctx.beginPath();
      ctx.roundRect(cx - 46, 28, 92, 456, 46);
      ctx.stroke();
    }
  } else if (motif === 'lattice') {
    for (let i = -512; i < 1024; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();
    }
  } else {
    // Vertical ribbed fluted slats
    for (let x = 20; x < 512; x += 32) {
      ctx.fillRect(x, 18, 6, 476);
    }
  }
  ctx.restore();

  // Subtle recessed inner frame molding
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 488);

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makePosterTexture(title, body, bg, accent, emoji = '✨', maxAniso = 4) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 512);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 16;
  ctx.strokeRect(12, 12, 360, 488);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(32, 32, 320, 78, 22);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 192, 72);

  ctx.font = '68px sans-serif';
  ctx.fillText(emoji, 192, 175);

  ctx.fillStyle = '#1f2d3d';
  ctx.font = '800 28px Nunito, sans-serif';
  const lines = body.split('\n');
  lines.forEach((line, i) => {
    ctx.fillText(line, 192, 265 + i * 58);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export class CanteenWorld {
  constructor(canvas, store) {
    this.canvas = canvas;
    this.store = store;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.03;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.contactShadowTex = makeContactShadowTexture();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe4eeea);
    this.scene.fog = new THREE.Fog(0xe4eeea, 24, 62);

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(62, 24, 16),
      new THREE.MeshBasicMaterial({ map: makeSkyDomeTexture(), side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 0.56;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.set(0, 1.56, 5.8);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);
    this.raycaster.far = 4.2;

    this.pickables = [];
    this.productMeshes = new Map();
    this.instanceContacts = new Map();
    this.instanceNodes = [];
    this.highlightRings = new Map();
    this.shelfGroups = {};
    this.colliders = [];
    this.characters = {};
    this.pathDots = [];
    this.mission0Ring = null;
    this.sealPedestalGroup = null;
    this.sealFloatingEmblem = null;
    this.sealCollectAnim = null;
    this.worldBuilt = false;

    this._centerNDC = new THREE.Vector2(0, 0);

    this._setupLighting();
    this._buildPathDots();
    this._setupResize();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0xfffdf6, 0x8e7259, 1.08);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e8, 1.48);
    sun.position.set(5, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 26;
    sun.shadow.normalBias = 0.024;
    sun.shadow.bias = -0.0002;
    sun.shadow.radius = 3;
    sun.shadow.intensity = 0.44;
    this.scene.add(sun);

    for (const [lx, ly, lz, inten] of [
      [0, 2.85, 3.6, 19],
      [0, 2.85, 0.6, 18],
      [-1.1, 2.85, -3.2, 18]
    ]) {
      const fill = new THREE.PointLight(0xfff8ee, inten, 14, 1.7);
      fill.position.set(lx, ly, lz);
      this.scene.add(fill);
    }
  }

  /** Must be called AFTER preloadAllRebuildAssets() finishes so every KayKit + Blender asset is cached. */
  buildRebuiltWorld() {
    if (this.worldBuilt) return;
    this.worldBuilt = true;
    this._buildExteriorCampus();
    this._buildRebuiltFurnitureAndProps();
    this._buildShelves();
    this._buildCharactersAndPedestal();
    this.rebuildProductInstances();
  }

  async loadCanteenGLB(onProgress) {
    const loader = new GLTFLoader();
    try {
      const res = await fetch('./assets/models/phong_canteen_10x15_blender.glb');
      if (!res.ok) throw new Error(`HTTP ${res.status} loading canteen GLB`);
      const buf = await res.arrayBuffer();
      onProgress?.(0.8);
      const gltf = await loader.parseAsync(buf, './assets/models/');
      onProgress?.(1.0);
      const woodFloor = makeDarkWoodFloorTextures(this.maxAniso);
      const stonePaverTex = makeStonePaverTexture(this.maxAniso);
      const wallTex = makeWallStripeTexture('#fff3da', '#ffe1b3', this.maxAniso);

      const root = gltf.scene;
      root.traverse((child) => {
        const meshName = child.name || '';
        if (LEGACY_FURNITURE_PREFIXES.some((prefix) => meshName.startsWith(prefix))) {
          // Hide old furniture geometry so rebuilt KayKit & Blender props own the scene!
          child.visible = false;
          return;
        }
        if (!child.isMesh) return;

        child.castShadow = true;
        child.receiveShadow = true;
        const matName = child.material?.name || '';

        if (matName === 'Glass_Tint') {
          child.material = new THREE.MeshPhysicalMaterial({
            color: 0xe6f4f8,
            transparent: true,
            opacity: 0.28,
            roughness: 0.12
          });
        } else if (matName === 'Floor_Tile') {
          applyPlanarXZUVs(child.geometry, 0.52);
          child.material = new THREE.MeshStandardMaterial({
            map: woodFloor.map,
            roughnessMap: woodFloor.roughnessMap,
            bumpMap: woodFloor.bumpMap,
            bumpScale: 0.012,
            roughness: 0.90,
            metalness: 0.04
          });
          child.castShadow = false;
        } else if (matName === 'Yard_Paving') {
          applyPlanarXZUVs(child.geometry, 0.65);
          child.material = new THREE.MeshStandardMaterial({
            map: stonePaverTex,
            roughness: 0.82,
            metalness: 0.02
          });
          child.castShadow = false;
        } else if (matName === 'Wall_Cream') {
          child.material = new THREE.MeshStandardMaterial({
            map: wallTex,
            roughness: 0.86
          });
        } else if (matName === 'Wall_Orange') {
          child.material = new THREE.MeshStandardMaterial({
            color: 0xff9466,
            roughness: 0.65
          });
        } else if (matName === 'Ceiling_Gray') {
          child.material = new THREE.MeshStandardMaterial({
            color: 0xf2f8fc,
            roughness: 0.88
          });
        }
      });
      this.scene.add(root);
      this._registerGLBColliders();
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch (err) {
      console.warn('Không tải được GLB kiến trúc phòng, dùng sàn dự phòng:', err);
      this._buildFallbackRoom();
    }
  }

  _registerGLBColliders() {
    this.colliders.push(
      { minX: -4.45, maxX: -0.85, minZ: -2.45, maxZ: -1.72 }, // Checkout front counters
      { minX: -4.96, maxX: -3.72, minZ: -6.16, maxZ: -2.24 }, // Counter back wall
      { minX: -1.68, maxX: -0.98, minZ: -4.2, maxZ: -2.4 },   // Counter return
      { minX: -1.8, maxX: -0.92, minZ: -6.62, maxZ: -4.25 },  // Prep counter
      { minX: -4.58, maxX: -3.12, minZ: -1.66, maxZ: -0.84 }, // KayKit fridge_B
      { minX: -4.54, maxX: -3.06, minZ: -7.35, maxZ: -6.48 }, // KayKit fridge_A_decorated
      { minX: 1.78, maxX: 3.3, minZ: -3.35, maxZ: -1.9 },     // Round table 1 + chairs
      { minX: 1.78, maxX: 3.3, minZ: -6.05, maxZ: -4.6 },     // Round table 2 + chairs
      { minX: 3.95, maxX: 4.95, minZ: -7.32, maxZ: -6.38 },   // Corner plant 1
      { minX: 3.95, maxX: 4.95, minZ: 6.23, maxZ: 7.17 },     // Corner plant 2
      { minX: -5.03, maxX: -4.07, minZ: 6.25, maxZ: 7.15 },   // Corner plant 3
      { minX: 3.99, maxX: 4.91, minZ: -0.83, maxZ: 0.03 }     // Corner plant 4
    );
  }

  _buildFallbackRoom() {
    const woodFloor = makeDarkWoodFloorTextures(this.maxAniso);
    const geo = new THREE.PlaneGeometry(10, 15);
    geo.rotateX(-Math.PI / 2);
    applyPlanarXZUVs(geo, 0.52);
    const floor = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: woodFloor.map,
        roughnessMap: woodFloor.roughnessMap,
        bumpMap: woodFloor.bumpMap,
        bumpScale: 0.012,
        roughness: 0.90
      })
    );
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  _buildExteriorCampus() {
    const ext = new THREE.Group();
    ext.name = 'School_Campus_Exterior';

    const lawnGeo = new THREE.PlaneGeometry(110, 110);
    lawnGeo.rotateX(-Math.PI / 2);
    const lawn = new THREE.Mesh(
      lawnGeo,
      new THREE.MeshStandardMaterial({
        map: makeCampusLawnTexture(this.maxAniso),
        roughness: 0.95,
        metalness: 0
      })
    );
    lawn.position.y = -0.11;
    lawn.receiveShadow = true;
    ext.add(lawn);

    const paverTex = makeStonePaverTexture(this.maxAniso);
    const makeWalkway = (w, d, x, z) => {
      const g = new THREE.BoxGeometry(w, 0.06, d);
      applyPlanarXZUVs(g, 0.65);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.85 }));
      m.position.set(x, -0.08, z);
      m.receiveShadow = true;
      ext.add(m);
    };
    makeWalkway(2.8, 15.0, 0, -15.2);
    makeWalkway(3.6, 16.0, 7.0, 0.0);
    makeWalkway(3.2, 9.0, 0, 18.0);

    // Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a573e, roughness: 0.85 });
    const leafShades = [0x5d8254, 0x6f9462, 0x4e7048, 0x88a16b];
    const addRoundTree = (x, z, scale = 1, kind = 'round', shadeIdx = 0) => {
      const tree = new THREE.Group();
      tree.position.set(x, -0.1, z);
      const leafMat = new THREE.MeshStandardMaterial({
        color: kind === 'blossom' ? 0xeaa99d : leafShades[shadeIdx % leafShades.length],
        roughness: 0.82
      });
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 1.45 * scale, 10),
        trunkMat
      );
      trunk.position.y = 0.72 * scale;
      trunk.castShadow = true;
      tree.add(trunk);

      if (kind === 'cypress') {
        for (const [cy, cr, ch] of [[1.65, 0.85, 1.3], [2.35, 0.68, 1.1], [2.95, 0.44, 0.9]]) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(cr * scale, ch * scale, 10), leafMat);
          cone.position.y = cy * scale;
          cone.castShadow = true;
          tree.add(cone);
        }
      } else {
        for (const [ox, oy, oz, or] of [[0, 1.85, 0, 0.88], [-0.45, 1.6, 0.28, 0.62], [0.48, 1.62, -0.22, 0.64], [0.12, 2.28, 0.14, 0.56]]) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(or * scale, 1), leafMat);
          puff.position.set(ox * scale, oy * scale, oz * scale);
          puff.castShadow = true;
          tree.add(puff);
        }
      }
      ext.add(tree);
    };

    for (const [tx, tz, sc, k, idx] of [
      [-4.2, -10.8, 1.05, 'round', 0], [3.9, -11.2, 1.15, 'blossom', 1],
      [-7.2, -13.5, 1.25, 'cypress', 2], [6.8, -14.2, 1.15, 'round', 3],
      [-2.8, -16.8, 1.3, 'cypress', 0], [3.4, -17.4, 1.2, 'round', 1],
      [10.8, -5.2, 1.1, 'round', 2], [11.4, -0.8, 1.25, 'blossom', 0],
      [10.6, 4.4, 1.15, 'cypress', 1], [12.8, 8.8, 1.2, 'round', 3],
      [-8.4, 4.5, 1.2, 'round', 1], [-8.2, -3.5, 1.25, 'cypress', 2],
      [-6.8, 11.2, 1.1, 'blossom', 0], [7.2, 11.5, 1.1, 'round', 3]
    ]) {
      addRoundTree(tx, tz, sc, k, idx);
    }

    // Rebuilt Blender Campus Planter Boxes
    for (const [px, pz, rotY] of [
      [-3.1, -8.35, 0], [3.1, -8.35, 0],
      [5.85, -4.4, Math.PI / 2], [5.85, 2.8, Math.PI / 2],
      [-4.8, 10.6, 0], [4.8, 10.6, 0]
    ]) {
      const p = cloneRebuildAsset('campus_planter');
      if (p) {
        p.position.set(px, -0.1, pz);
        p.rotation.y = rotY;
        ext.add(p);
      }
    }

    // Rebuilt Blender Campus Park Benches
    for (const [bx, bz, rotY] of [
      [-2.3, -11.8, 0.35], [2.4, -12.6, -0.35],
      [7.9, -1.6, -Math.PI / 2], [7.9, 5.2, -Math.PI / 2]
    ]) {
      const b = cloneRebuildAsset('campus_bench');
      if (b) {
        b.position.set(bx, -0.1, bz);
        b.rotation.y = rotY;
        ext.add(b);
      }
    }

    // Rebuilt Blender Campus Signpost (shows School / Street / Home landmarks!)
    const sign = cloneRebuildAsset('campus_signpost', { cloneMaterials: true });
    if (sign) {
      const tex = makeSignTexture('VƯỜN TRƯỜNG NUTRI', 'School • Street (Khóa) • Home (Khóa)', '#3b7a57', '#ffd166', this.maxAniso);
      sign.traverse((c) => {
        if (c.isMesh && (c.name.startsWith('Sign_Header') || c.material?.name?.startsWith('Mat_HeaderSign'))) {
          c.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52 });
        }
      });
      sign.position.set(2.55, -0.1, -9.85);
      sign.rotation.y = -0.28;
      ext.add(sign);
    }

    // Low perimeter fence
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.72 });
    const addFenceRun = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const posts = Math.max(2, Math.floor(len / 2.2) + 1);
      const angle = Math.atan2(x2 - x1, z2 - z1);
      for (let i = 0; i < posts; i++) {
        const t = i / (posts - 1);
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.11), fenceMat);
        p.position.set(THREE.MathUtils.lerp(x1, x2, t), 0.32, THREE.MathUtils.lerp(z1, z2, t));
        ext.add(p);
      }
      for (const ry of [0.24, 0.56]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, len), fenceMat);
        rail.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2);
        rail.rotation.y = angle;
        ext.add(rail);
      }
    };
    addFenceRun(-12, -19.5, 14, -19.5);
    addFenceRun(14, -19.5, 14, 18);
    addFenceRun(-12, -19.5, -12, 18);

    // Distant classroom building, hills & clouds
    const school = new THREE.Group();
    school.position.set(0, -0.1, -27.5);
    const bBody = new THREE.Mesh(new THREE.BoxGeometry(17, 5.2, 6), new THREE.MeshStandardMaterial({ color: 0xf7ebd2, roughness: 0.85 }));
    bBody.position.y = 2.6;
    school.add(bBody);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 2.6, 4), new THREE.MeshStandardMaterial({ color: 0xd17b5c, roughness: 0.78 }));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.55);
    roof.position.y = 6.45;
    school.add(roof);
    const winMat = new THREE.MeshStandardMaterial({ color: 0xaed2e4, roughness: 0.3 });
    for (let wx = -6; wx <= 6; wx += 3) {
      for (const wy of [1.6, 3.6]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 0.12), winMat);
        win.position.set(wx, wy, 3.02);
        school.add(win);
      }
    }
    ext.add(school);

    const hillMat = new THREE.MeshStandardMaterial({ color: 0x8ea77a, roughness: 0.95 });
    for (const [hx, hz, hr, sy] of [[-26, -34, 14, 0.28], [22, -32, 15, 0.3], [28, 6, 16, 0.25], [-28, 8, 16, 0.24]]) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 16, 10), hillMat);
      hill.scale.set(1.4, sy, 1.1);
      hill.position.set(hx, -0.6, hz);
      ext.add(hill);
    }

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf7faf8, transparent: true, opacity: 0.82 });
    for (const [cx, cy, cz] of [[-14, 15, -24], [12, 16, -22], [20, 14, 4]]) {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      for (const [px, py, pr] of [[0, 0, 2.2], [-1.8, -0.3, 1.5], [1.9, -0.2, 1.6]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), cloudMat);
        puff.scale.set(1.3, 0.65, 0.8);
        puff.position.set(px, py, 0);
        cg.add(puff);
      }
      ext.add(cg);
    }

    this.scene.add(ext);
  }

  _placeKayKitFurniture(key, { x, y = 0, z, rotY = 0, scale = [0.5, 0.5, 0.5], tintColor = null, checkout = false }) {
    const obj = cloneKayKitAsset(key, { tintColor });
    if (!obj) return null;
    obj.scale.set(...scale);
    obj.rotation.y = rotY;
    groundAndScaleAsset(obj, { scale: 1 });
    obj.position.x += x;
    obj.position.y += y;
    obj.position.z += z;
    obj.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        if (checkout) {
          c.layers.enable(1);
          c.userData.checkoutTrigger = true;
          this.pickables.push(c);
        }
      }
    });
    this.scene.add(obj);
    return obj;
  }

  _buildRebuiltFurnitureAndProps() {
    // 1. Rebuilt Blender Welcome Entrance Arch at Z = 7.1
    const arch = cloneRebuildAsset('entrance_arch', { cloneMaterials: true });
    if (arch) {
      const archTex = makeSignTexture('NHÀ ĂN NUTRI SCHOOL', 'Explore Smart • Choose Safe', '#22b573', '#ffd166', this.maxAniso);
      arch.traverse((c) => {
        if (c.isMesh && (c.name.startsWith('Sign_Header') || c.material?.name?.startsWith('Mat_HeaderSign'))) {
          c.material = new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.45 });
        }
      });
      arch.position.set(0, 0, 7.1);
      this.scene.add(arch);
    }

    // 2. Real KayKit Restaurant Bits Counters (Flat-top Checkout + Clean Prep Zone)
    for (const cx of [-3.85, -2.65, -1.45]) {
      this._placeKayKitFurniture('kitchencounter_straight_B', {
        x: cx,
        z: -2.08,
        rotY: 0,
        scale: [0.58, 0.90, 0.36],
        tintColor: cx === -2.65 ? '#dff6eb' : '#eef9f4',
        checkout: true
      });
    }
    for (const cz of [-5.45, -4.15, -2.85]) {
      this._placeKayKitFurniture(cz === -5.45 ? 'kitchencounter_straight_A_decorated' : 'kitchencounter_straight_B', {
        x: -4.34,
        z: cz,
        rotY: Math.PI / 2,
        scale: cz === -5.45 ? [0.52, 0.52, 0.48] : [0.62, 0.90, 0.52],
        tintColor: cz === -5.45 ? null : '#eef9f4'
      });
    }
    this._placeKayKitFurniture('kitchencounter_outercorner_backsplash', {
      x: -1.34,
      z: -2.88,
      rotY: -Math.PI / 2,
      scale: [0.38, 0.84, 0.38]
    });
    for (const cz of [-4.15, -5.50]) {
      this._placeKayKitFurniture('kitchencounter_straight_B', {
        x: -1.34,
        z: cz,
        rotY: -Math.PI / 2,
        scale: [0.60, 0.90, 0.38],
        tintColor: '#eef9f4'
      });
    }

    // 3. Rebuilt Blender POS Terminal + Barcode Scanner + Striped Awning (placed left so Cô Thu Ngân stays in full view!)
    const pos = cloneRebuildAsset('checkout_pos', { cloneMaterials: true });
    if (pos) {
      const payTex = makeSignTexture('QUẦY THANH TOÁN', 'Nhấn E gặp Cô Thu Ngân', '#ff9f1c', '#ffffff', this.maxAniso);
      pos.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = true;
          c.layers.enable(1);
          c.userData.checkoutTrigger = true;
          this.pickables.push(c);
          if (c.name.startsWith('Sign_Header') || c.material?.name?.startsWith('Mat_HeaderSign')) {
            c.material = new THREE.MeshStandardMaterial({ map: payTex, roughness: 0.45 });
          }
        }
      });
      pos.position.set(-3.08, 0.90, -2.06);
      this.scene.add(pos);
    }

    // Proportional KayKit countertop props (tucked neatly out of cashier sightline)
    this._placeKayKitFurniture('menu', { x: -1.56, y: 0.90, z: -2.02, rotY: 0.18, scale: [0.24, 0.24, 0.24] });
    this._placeKayKitFurniture('dishrack_plates', { x: -4.25, y: 0.90, z: -3.20, rotY: Math.PI / 2, scale: [0.20, 0.20, 0.20] });
    this._placeKayKitFurniture('shelf_papertowel_decorated', { x: -4.45, y: 1.35, z: -4.25, rotY: Math.PI / 2, scale: [0.24, 0.24, 0.24] });
    this._placeKayKitFurniture('crate_buns', { x: -1.32, y: 0.90, z: -5.45, rotY: 0.25, scale: [0.18, 0.18, 0.18] });
    this._placeKayKitFurniture('crate_cheese', { x: -1.32, y: 0.90, z: -4.25, rotY: -0.2, scale: [0.18, 0.18, 0.18] });

    // Clean non-overlapping Blender Shopping Baskets at Entrance & Checkout
    for (const [bx, by, bz, ry] of [
      [-1.14, 0.90, -2.02, 0.15],
      [1.45, 0.0, 6.25, -0.25],
      [1.45, 0.165, 6.25, -0.18],
      [-1.50, 0.0, 6.25, 0.2]
    ]) {
      const basket = cloneRebuildAsset('shopping_basket');
      if (basket) {
        basket.position.set(bx, by, bz);
        basket.rotation.y = ry;
        this.scene.add(basket);
      }
    }

    // 4. Real KayKit Fridges & Coolers
    this._placeKayKitFurniture('fridge_B', { x: -3.85, z: -1.25, rotY: Math.PI / 2, scale: [0.48, 0.48, 0.46] });
    this._placeKayKitFurniture('fridge_A_decorated', { x: -3.80, z: -6.92, rotY: 0, scale: [0.50, 0.52, 0.48] });

    // 5. Clean Proportional KayKit Round Canteen Dining Tables + Chairs + Plates
    const diningSets = [
      { tableKey: 'table_round_B', x: 2.54, z: -2.62, chairKey: 'chair_A' },
      { tableKey: 'table_round_B', x: 2.54, z: -5.32, chairKey: 'chair_B' }
    ];
    for (const set of diningSets) {
      this._placeKayKitFurniture(set.tableKey, { x: set.x, z: set.z, scale: [0.42, 0.76, 0.42] });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const cx = set.x + Math.cos(a) * 0.70;
        const cz = set.z + Math.sin(a) * 0.70;
        this._placeKayKitFurniture(i === 2 ? 'chair_stool' : set.chairKey, {
          x: cx,
          z: cz,
          rotY: Math.atan2(set.x - cx, set.z - cz),
          scale: i === 2 ? [0.56, 0.85, 0.56] : [0.54, 0.54, 0.54]
        });
      }
      this._placeKayKitFurniture('plate', { x: set.x - 0.18, y: 0.76, z: set.z + 0.12, scale: [0.22, 0.22, 0.22] });
      this._placeKayKitFurniture('bowl', { x: set.x + 0.20, y: 0.76, z: set.z - 0.10, scale: [0.22, 0.22, 0.22] });
      this._placeKayKitFurniture('menu', { x: set.x + 0.02, y: 0.76, z: set.z + 0.02, rotY: 0.3, scale: [0.22, 0.22, 0.22] });
    }

    // 6. Stylized Potted Canteen Corner Plants
    const potMat = new THREE.MeshStandardMaterial({ color: 0xd97d54, roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b945e, roughness: 0.65 });
    for (const [px, pz] of [[4.45, -6.85], [4.45, 6.7], [-4.55, 6.7], [4.45, -0.4]]) {
      const pGrp = new THREE.Group();
      pGrp.position.set(px, 0, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.42, 14), potMat);
      pot.position.y = 0.21;
      pot.castShadow = true;
      pGrp.add(pot);
      for (let l = 0; l < 5; l++) {
        const a = (l / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), leafMat);
        frond.scale.set(0.75, 1.5, 0.75);
        frond.position.set(Math.cos(a) * 0.14, 0.58 + (l % 2) * 0.12, Math.sin(a) * 0.14);
        frond.rotation.z = -Math.cos(a) * 0.35;
        frond.rotation.x = Math.sin(a) * 0.35;
        pGrp.add(frond);
      }
      this.scene.add(pGrp);
    }

    // 7. Mint-Sage Wainscot Molding, Overhead Bunting & Educational Posters
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.05, 14.6), new THREE.MeshStandardMaterial({ color: 0xc2e9dc, roughness: 0.72 }));
    wainscot.position.set(-4.88, 0.525, 0);
    wainscot.receiveShadow = true;
    this.scene.add(wainscot);

    const molding = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 14.6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    molding.position.set(-4.87, 1.06, 0);
    this.scene.add(molding);

    const flagColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93];
    for (const bz of [5.4, 2.2, -1.0]) {
      for (let i = 0; i < 9; i++) {
        const fx = -2.0 + i * 0.5;
        const sag = Math.sin((i / 8) * Math.PI) * 0.18;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.22, 3),
          new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], roughness: 0.55 })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(fx, 3.12 - sag, bz);
        this.scene.add(flag);
      }
    }

    for (const p of [
      { z: 1.5, title: '1. XEM BAO BÌ', body: 'Tránh hộp móp\nTránh túi phồng\nTránh đồ rách & mốc', bg: '#fff9e6', accent: '#22b573', emoji: '📦' },
      { z: 4.5, title: '2. XEM HẠN DÙNG', body: 'Tìm NSX và HSD\nSo với ngày hôm nay\nHết hạn: Không mua!', bg: '#eaf6ff', accent: '#3ba3ff', emoji: '📅' },
      { z: -4.2, title: '3. BẢO QUẢN ĐÚNG', body: 'Sữa tươi -> Tủ mát\nBánh khô -> Nơi mát\nLuôn giữ thực phẩm sạch', bg: '#fff0f5', accent: '#ff9f1c', emoji: '❄️' }
    ]) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 1.35, 1.05),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 })
      );
      frame.position.set(-4.86, 1.98, p.z);
      this.scene.add(frame);

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(0.99, 1.29),
        new THREE.MeshStandardMaterial({
          map: makePosterTexture(p.title, p.body, p.bg, p.accent, p.emoji, this.maxAniso),
          roughness: 0.55
        })
      );
      art.rotation.y = Math.PI / 2;
      art.position.set(-4.842, 1.98, p.z);
      this.scene.add(art);
    }
  }

  _buildShelves() {
    const zoneThemes = {
      shelf_milk_yogurt: {
        // Kệ 1 (West chilled): Cool Sea-Blue Slate + Glacier Sky + Brushed Silver
        frame: 0x1f5870,
        roof: 0x4f95b0,
        base: 0x194559,
        plinth: 0x263842,
        plank: 0x386e82,
        back: 0x568699,
        rail: 0x163c4d,
        metal: 0xd2e3eb,
        backTop: '#6ca2b8',
        backBot: '#46768a',
        backAccent: '#e2f6ff',
        backMotif: 'chevron',
        ledColor: 0xe6f9ff,
        lightColor: 0xedfaff,
        signBg: '#1d4d63',
        signBorder: '#8fe0f5',
        roughnessFrame: 0.34,
        roughnessPlank: 0.44,
        sub: '❄️ TỦ MÁT 2–6°C • NHẤN E'
      },
      shelf_drinks_1: {
        // Kệ 3 (East drinks 1): Terracotta Coral + Sunset Apricot + Warm Brushed Brass
        frame: 0xa34942,
        roof: 0xe09168,
        base: 0x7c342e,
        plinth: 0x3d2320,
        plank: 0xb56259,
        back: 0xb86d65,
        rail: 0x702d28,
        metal: 0xebc678,
        backTop: '#cc847b',
        backBot: '#a2564e',
        backAccent: '#fff0d6',
        backMotif: 'slats',
        ledColor: 0xfff5e6,
        lightColor: 0xfff7eb,
        signBg: '#8c3b35',
        signBorder: '#ffe099',
        roughnessFrame: 0.46,
        roughnessPlank: 0.54,
        sub: '🧃 NƯỚC TRÁI CÂY • NHẤN E'
      },
      shelf_drinks_2: {
        // Kệ 4 (East drinks 2): Botanical Olive + Soft Pistachio-Sage + Satin Warm Gold
        frame: 0x566934,
        roof: 0x99b06a,
        base: 0x3f4f24,
        plinth: 0x29331c,
        plank: 0x6e8246,
        back: 0x7e9156,
        rail: 0x3b4a21,
        metal: 0xe6cb7a,
        backTop: '#93a66b',
        backBot: '#687b42',
        backAccent: '#f8f5d6',
        backMotif: 'lattice',
        ledColor: 0xfdfbe8,
        lightColor: 0xfffbeb,
        signBg: '#4a5c2b',
        signBorder: '#f8e59b',
        roughnessFrame: 0.46,
        roughnessPlank: 0.54,
        sub: '🥤 ĐỒ UỐNG TƯƠI • NHẤN E'
      },
      shelf_snacks: {
        // Kệ 2 (West snacks): Muted Plum-Lavender + Dusty Rose-Mauve + Warm Champagne Gold
        frame: 0x58427a,
        roof: 0xb87898,
        base: 0x412f5e,
        plinth: 0x2d243b,
        plank: 0x6b558a,
        back: 0x7c669c,
        rail: 0x3c2a57,
        metal: 0xe8c474,
        backTop: '#8e78ad',
        backBot: '#675185',
        backAccent: '#ffebf5',
        backMotif: 'arch',
        ledColor: 0xfff5e4,
        lightColor: 0xfff6e8,
        signBg: '#4d386d',
        signBorder: '#f4cf7a',
        roughnessFrame: 0.46,
        roughnessPlank: 0.54,
        sub: '🥐 BÁNH & ĐỒ ĂN NHẸ • NHẤN E'
      }
    };

    for (const shelf of Object.values(SHELVES_META)) {
      const t = zoneThemes[shelf.id] || zoneThemes.shelf_drinks_1;
      const assetKey = shelf.isChilled ? 'shelf_chilled' : 'shelf_standard';
      const group = cloneRebuildAsset(assetKey, { cloneMaterials: true }) || new THREE.Group();
      group.position.set(...shelf.position);
      group.rotation.y = shelf.rotationY;

      // Dedicated multi-layer materials per shelf (Primary Frame + Contrasting Roof/Inlays + Base + Plinth + Plank + Rail + Metal + Gradient Back + LED)
      const frameMat = new THREE.MeshStandardMaterial({
        color: t.frame,
        roughness: t.roughnessFrame,
        metalness: shelf.isChilled ? 0.14 : 0.05
      });
      const roofMat = new THREE.MeshStandardMaterial({
        color: t.roof,
        roughness: 0.38,
        metalness: 0.08
      });
      const baseMat = new THREE.MeshStandardMaterial({
        color: t.base,
        roughness: 0.46,
        metalness: 0.06
      });
      const plinthMat = new THREE.MeshStandardMaterial({
        color: t.plinth,
        roughness: 0.36,
        metalness: 0.32
      });
      const backMat = new THREE.MeshStandardMaterial({
        color: t.back,
        roughness: 0.64,
        metalness: 0.02
      });
      const backArtTex = makeShelfBackTexture(t.backTop, t.backBot, t.backAccent, t.backMotif, this.maxAniso);
      const backArtMat = new THREE.MeshStandardMaterial({
        map: backArtTex,
        emissive: shelf.isChilled ? 0x194252 : 0x000000,
        emissiveIntensity: shelf.isChilled ? 0.08 : 0,
        roughness: 0.62,
        metalness: 0.02
      });
      const plankMat = new THREE.MeshStandardMaterial({
        color: t.plank,
        roughness: t.roughnessPlank,
        metalness: 0.04
      });
      const railMat = new THREE.MeshStandardMaterial({
        color: t.rail,
        roughness: 0.40,
        metalness: 0.06
      });
      const metalMat = new THREE.MeshStandardMaterial({
        color: t.metal,
        roughness: 0.26,
        metalness: 0.68
      });
      const ledMat = new THREE.MeshStandardMaterial({
        color: t.ledColor,
        emissive: t.ledColor,
        emissiveIntensity: 1.15,
        roughness: 0.20,
        metalness: 0.0
      });

      const signTex = makeSignTexture(shelf.title, t.sub, t.signBg, t.signBorder, this.maxAniso);
      group.traverse((c) => {
        if (!c.isMesh) return;
        c.castShadow = true;
        c.receiveShadow = true;
        const mName = c.material?.name || '';
        const nName = c.name || '';
        if (!mName.startsWith('Mat_Glass') && !mName.startsWith('Mat_LED')) {
          c.layers.enable(1);
          c.userData.isShelfOccluder = true;
          this.pickables.push(c);
        }

        if (nName === 'Sign_Header' || mName.startsWith('Mat_HeaderSign')) {
          c.material = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
        } else if (nName === 'Back_PanelArt' || mName.startsWith('Mat_BackArt')) {
          c.material = backArtMat;
          c.castShadow = false;
        } else if (mName.startsWith('Mat_Frame')) {
          c.material = frameMat;
        } else if (mName.startsWith('Mat_Roof')) {
          c.material = roofMat;
        } else if (mName.startsWith('Mat_Base')) {
          c.material = baseMat;
        } else if (mName.startsWith('Mat_Plinth')) {
          c.material = plinthMat;
        } else if (mName.startsWith('Mat_Back')) {
          c.material = backMat;
        } else if (mName.startsWith('Mat_Plank')) {
          c.material = plankMat;
        } else if (mName.startsWith('Mat_Rail')) {
          c.material = railMat;
        } else if (mName.startsWith('Mat_TrimMetal')) {
          c.material = metalMat;
        } else if (mName.startsWith('Mat_LED')) {
          c.material = ledMat;
          c.castShadow = false;
        } else if (mName.startsWith('Mat_Glass')) {
          c.material = new THREE.MeshPhysicalMaterial({
            color: 0x8ec8d6,
            transparent: true,
            opacity: 0.34,
            roughness: 0.16
          });
        }
      });

      // Soft integrated downward showcase illumination across all 3 tiers (zero harsh glare, keeps true product colors)
      for (const lx of [-0.72, 0.72]) {
        const shelfLight = new THREE.PointLight(t.lightColor, 1.75, 2.85, 1.85);
        shelfLight.position.set(lx, 1.98, 0.22);
        shelfLight.castShadow = false;
        group.add(shelfLight);
      }

      this.scene.add(group);
      this.shelfGroups[shelf.id] = group;

      const width = 2.85;
      const depth = 0.72;
      const rotated = Math.abs(Math.sin(shelf.rotationY)) > 0.5;
      const hx = (rotated ? depth : width) * 0.54;
      const hz = (rotated ? width : depth) * 0.54;
      this.colliders.push({
        minX: shelf.position[0] - hx,
        maxX: shelf.position[0] + hx,
        minZ: shelf.position[2] - hz,
        maxZ: shelf.position[2] + hz
      });
    }

    this.mission0Ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 36),
      new THREE.MeshBasicMaterial({ color: 0x22b573, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    this.mission0Ring.rotation.x = -Math.PI / 2;
    this.mission0Ring.position.set(-1.35, 0.02, 1.65);
    this.scene.add(this.mission0Ring);
  }

  _buildCharactersAndPedestal() {
    const bibi = createBibiCharacter();
    bibi.position.set(-1.15, 0, 5.1);
    bibi.rotation.y = 0.45;
    this.scene.add(bibi);

    const professor = createProfessorNutriCharacter();
    professor.position.set(1.15, 0, 4.95);
    professor.rotation.y = -0.45;
    this.scene.add(professor);

    const cashier = createCashierCharacter();
    cashier.position.set(-2.05, 0, -2.72);
    cashier.rotation.y = 0.16;
    this.scene.add(cashier);

    const mrGerm = createMrGermCharacter();
    mrGerm.position.set(-2.1, 0, 0.45);
    mrGerm.rotation.y = 1.2;
    this.scene.add(mrGerm);

    this.characters = { bibi, professor, cashier, mrGerm };
    for (const npc of [bibi, professor, cashier, mrGerm]) {
      npc.traverse((c) => {
        if (c.isMesh) this.pickables.push(c);
      });
    }

    // Rebuilt Nutri Seal Reward Pedestal + Emblem
    const ped = createNutriPedestalMesh();
    ped.position.set(0.45, 0, -5.85);

    const emblem = createNutriSealMesh();
    emblem.position.set(0, 1.38, 0);
    ped.add(emblem);
    this.sealFloatingEmblem = emblem;

    ped.traverse((c) => {
      if (c.isMesh) {
        c.layers.enable(1);
        c.userData.sealTrigger = true;
        this.pickables.push(c);
      }
    });

    this.scene.add(ped);
    this.sealPedestalGroup = ped;
    this.colliders.push({ minX: -0.2, maxX: 1.1, minZ: -6.5, maxZ: -5.2 });
  }

  rebuildProductInstances() {
    for (const node of this.instanceNodes) {
      node.parent?.remove(node);
      node.traverse((c) => {
        if (c.isMesh) {
          if (c.geometry && !c.userData?.isSharedGeometry && !c.userData?.isSharedKayKitGeometry) {
            c.geometry.dispose();
          }
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          for (const m of mats) {
            if (m && !c.userData?.isSharedMaterial && !c.userData?.isSharedKayKitMaterial) {
              m.dispose();
            }
          }
        }
      });
    }
    this.instanceNodes = [];
    this.productMeshes.clear();
    this.instanceContacts.clear();
    this.highlightRings.clear();
    this.pickables = this.pickables.filter((m) => !m.userData?.instanceId);

    const instancesMap = this.store.run.instances || {};
    const bySku = new Map();
    for (const inst of Object.values(instancesMap)) {
      if (!inst?.skuId) continue;
      if (!bySku.has(inst.skuId)) bySku.set(inst.skuId, []);
      bySku.get(inst.skuId).push(inst);
    }

    // Pre-compute bay spacing per (shelfId, tier) so enlarged products never overlap neighbors or posts
    const tierSlots = new Map();
    for (const sku of PRODUCTS) {
      const key = `${sku.shelfId}__${sku.tier}`;
      if (!tierSlots.has(key)) tierSlots.set(key, []);
      tierSlots.get(key).push(sku.slotX);
    }
    for (const arr of tierSlots.values()) arr.sort((a, b) => a - b);

    for (const sku of PRODUCTS) {
      const shelf = SHELVES_META[sku.shelfId];
      const shelfGroup = this.shelfGroups[sku.shelfId];
      if (!shelf || !shelfGroup) continue;

      const list = (bySku.get(sku.id) || []).slice().sort((a, b) => a.slotIndex - b.slotIndex);
      if (list.length === 0) continue;

      const tierSurfaceY = shelf.tiers[sku.tier];
      const isWide = WIDE_SHAPES.has(sku.shape);

      const slots = tierSlots.get(`${sku.shelfId}__${sku.tier}`) || [sku.slotX];
      const slotIdx = slots.indexOf(sku.slotX);
      const leftDist = slotIdx > 0 ? Math.abs(sku.slotX - slots[slotIdx - 1]) : 99;
      const rightDist = slotIdx < slots.length - 1 ? Math.abs(slots[slotIdx + 1] - sku.slotX) : 99;
      const minNeighborDist = Math.min(leftDist, rightDist);
      const maxClusterHalfW = Math.min(minNeighborDist * 0.46, 1.34 - Math.abs(sku.slotX));

      // Build resolved instance meshes first so we measure true footprint (itemW, itemD)
      const built = [];
      let maxItemW = 0.08;
      let maxItemD = 0.08;
      for (const inst of list) {
        const resolved = getResolvedInstance(inst.instanceId, instancesMap);
        if (!resolved) continue;
        const mesh = createProductMesh(resolved, this.maxAniso);
        const box = new THREE.Box3().setFromObject(mesh);
        const sz = box.getSize(new THREE.Vector3());
        maxItemW = Math.max(maxItemW, sz.x);
        maxItemD = Math.max(maxItemD, sz.z);
        built.push({ inst, resolved, mesh, minY: box.min.y, w: sz.x, d: sz.z });
      }
      if (built.length === 0) continue;

      const frontDz = Math.min(0.165, 0.285 - maxItemD * 0.5);
      const backDzRaw = Math.max(-0.115, -0.275 + maxItemD * 0.5);
      const backDz = Math.min(backDzRaw, frontDz - maxItemD - 0.015);

      let offsets;
      if (isWide) {
        const backDx = Math.min(
          Math.max(0.14, maxItemW * 0.58 + 0.015),
          Math.max(0.11, maxClusterHalfW - maxItemW * 0.50)
        );
        offsets = [
          { dx: 0, dz: frontDz, ry: 0 },
          { dx: -backDx, dz: backDz, ry: 0.05 },
          { dx: backDx, dz: backDz, ry: -0.05 }
        ];
      } else {
        const dx = Math.min(
          Math.max(0.085, maxItemW * 0.55 + 0.014),
          Math.max(0.068, maxClusterHalfW - maxItemW * 0.50)
        );
        offsets = [
          { dx: -dx, dz: frontDz, ry: 0.03 },
          { dx: dx, dz: frontDz, ry: -0.03 },
          { dx: -dx, dz: backDz, ry: 0.04 },
          { dx: dx, dz: backDz, ry: -0.04 }
        ];
      }

      built.forEach(({ inst, resolved, mesh, minY, w, d }, idx) => {
        const off = offsets[idx % offsets.length];
        const onShelf = resolved.status === 'on_shelf';

        mesh.position.set(sku.slotX + off.dx, tierSurfaceY - minY + 0.002, off.dz);
        mesh.rotation.y = off.ry;
        mesh.visible = onShelf;
        shelfGroup.add(mesh);
        this.instanceNodes.push(mesh);
        this.productMeshes.set(inst.instanceId, mesh);

        mesh.traverse((c) => {
          if (c.isMesh) {
            c.layers.enable(1);
            c.userData.productId = inst.instanceId;
            c.userData.instanceId = inst.instanceId;
            c.userData.skuId = sku.id;
            this.pickables.push(c);
          }
        });

        const contact = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(0.18, w * 1.25), Math.max(0.16, d * 1.25)),
          new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, opacity: 0.5, depthWrite: false })
        );
        contact.rotation.x = -Math.PI / 2;
        contact.position.set(sku.slotX + off.dx, tierSurfaceY + 0.002, off.dz);
        contact.visible = onShelf;
        shelfGroup.add(contact);
        this.instanceNodes.push(contact);
        this.instanceContacts.set(inst.instanceId, contact);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.13, 0.175, 24),
          new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(sku.slotX + off.dx, tierSurfaceY + 0.006, off.dz);
        ring.visible = false;
        shelfGroup.add(ring);
        this.instanceNodes.push(ring);
        this.highlightRings.set(inst.instanceId, ring);
      });
    }
  }

  syncInstanceVisibility() {
    const instancesMap = this.store.run.instances || {};
    for (const [instanceId, mesh] of this.productMeshes.entries()) {
      const onShelf = instancesMap[instanceId]?.status === 'on_shelf';
      mesh.visible = onShelf;
      const contact = this.instanceContacts.get(instanceId);
      if (contact) contact.visible = onShelf;
    }
  }

  _buildPathDots() {
    const dotGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 12; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat.clone());
      dot.position.set(0, 0.02, 0);
      dot.visible = false;
      this.scene.add(dot);
      this.pathDots.push(dot);
    }
  }

  _getTargetWorldPos() {
    const guide = getMissionTargetGuide();
    if (!guide) return null;
    if (guide.type === 'shelf') {
      const shelf = SHELVES_META[guide.shelfId];
      if (!shelf) return null;
      return new THREE.Vector3(
        shelf.position[0] + Math.sin(shelf.rotationY) * 1.35,
        0,
        shelf.position[2] + Math.cos(shelf.rotationY) * 1.35
      );
    }
    if (guide.type === 'checkout') return new THREE.Vector3(-2.55, 0, -1.05);
    if (guide.type === 'seal') return new THREE.Vector3(0.45, 0, -4.6);
    return null;
  }

  updateGuidanceAndHighlights(elapsed) {
    const run = this.store.run;
    const isM0 = run.missionId === 'two_milks';
    if (this.mission0Ring) {
      this.mission0Ring.visible = isM0;
      const distToZone = Math.hypot(
        this.camera.position.x - this.mission0Ring.position.x,
        this.camera.position.z - this.mission0Ring.position.z
      );
      if (isM0 && distToZone <= 1.35 && !run.mission0InZone) {
        this.store.updateRun((r) => {
          r.mission0InZone = true;
        });
      }
      this.mission0Ring.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.05);
    }

    this.syncInstanceVisibility();

    for (const [instanceId, ring] of this.highlightRings.entries()) {
      let show = false;
      if (isM0 && run.mission0InZone) {
        const onShelf = run.instances?.[instanceId]?.status === 'on_shelf';
        show = onShelf && (instanceId === run.mission0Pair.safeId || instanceId === run.mission0Pair.unsafeId);
      }
      ring.visible = show;
      if (show) {
        const pulse = 1 + Math.sin(elapsed * 5) * 0.12;
        ring.scale.set(pulse, pulse, 1);
      }
    }

    if (this.sealFloatingEmblem && !this.sealCollectAnim) {
      this.sealFloatingEmblem.rotation.y = elapsed * 1.4;
      this.sealFloatingEmblem.position.set(0, 1.38 + Math.sin(elapsed * 2.4) * 0.08, 0);
      this.sealFloatingEmblem.scale.setScalar(1);
      this.sealFloatingEmblem.visible = run.missionId === 'claim_seal' && !run.sealClaimed;
    }

    const target = this._getTargetWorldPos();
    if (!target || this.store.screen !== 'playing') {
      this.pathDots.forEach((d) => (d.visible = false));
      return;
    }

    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const dist = Math.hypot(target.x - px, target.z - pz);

    if (dist < 1.2) {
      this.pathDots.forEach((d) => (d.visible = false));
      return;
    }

    const dotCount = Math.min(this.pathDots.length, Math.max(2, Math.floor(dist / 0.72)));
    for (let i = 0; i < this.pathDots.length; i++) {
      const dot = this.pathDots[i];
      if (i < dotCount) {
        const t = (i + 1) / (dotCount + 1);
        dot.visible = true;
        dot.position.set(THREE.MathUtils.lerp(px, target.x, t), 0.025, THREE.MathUtils.lerp(pz, target.z, t));
        const wave = 0.55 + 0.45 * Math.sin(elapsed * 6 - i * 0.7);
        dot.material.opacity = wave;
        dot.scale.setScalar(0.8 + wave * 0.35);
      } else {
        dot.visible = false;
      }
    }
  }

  getTargetedInteractable() {
    this.raycaster.setFromCamera(this._centerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length === 0) return null;

    let hitObj = null;
    for (const h of hits) {
      let vis = true;
      let cur = h.object;
      while (cur) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        cur = cur.parent;
      }
      if (vis) {
        hitObj = h.object;
        break;
      }
    }
    if (!hitObj) return null;

    // Shelf structural back/posts occlude anything behind them (from 3d-virtual-store pattern)
    if (hitObj.userData.isShelfOccluder) return null;

    if (hitObj.userData.instanceId) {
      return { type: 'product', id: hitObj.userData.instanceId, instanceId: hitObj.userData.instanceId, skuId: hitObj.userData.skuId };
    }
    if (hitObj.userData.productId) {
      return { type: 'product', id: hitObj.userData.productId };
    }
    if (hitObj.userData.checkoutTrigger || hitObj.userData.npcId === 'cashier') {
      return { type: 'checkout', id: 'cashier' };
    }
    if (hitObj.userData.sealTrigger) {
      if (this.store.run.sealClaimed) return null;
      return { type: 'seal', id: 'nutri_seal' };
    }
    if (hitObj.userData.npcId) {
      return { type: 'npc', id: hitObj.userData.npcId };
    }
    return null;
  }

  playSealCollectEffect(onComplete) {
    if (this.sealCollectAnim || !this.sealFloatingEmblem || !this.sealPedestalGroup) {
      onComplete?.();
      return;
    }
    this.sealFloatingEmblem.visible = true;
    const startWorld = new THREE.Vector3();
    this.sealFloatingEmblem.getWorldPosition(startWorld);
    this.scene.attach(this.sealFloatingEmblem);

    const sparkles = [];
    const sparkColors = [0xffd166, 0x22b573, 0x6ce5e8, 0xfff3b0];
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: sparkColors[i % sparkColors.length], transparent: true, opacity: 1 });
      const sp = new THREE.Mesh(sparkGeo, mat);
      sp.position.copy(startWorld);
      const angle = (i / 24) * Math.PI * 2;
      const elev = ((i % 5) - 2) * 0.45 + 0.9;
      sp.userData.vel = new THREE.Vector3(Math.cos(angle) * (1.2 + (i % 3) * 0.45), elev, Math.sin(angle) * (1.2 + (i % 3) * 0.45));
      this.scene.add(sp);
      sparkles.push(sp);
    }

    this.sealCollectAnim = { startTime: performance.now(), duration: 0.75, startWorld, sparkles, onComplete };
  }

  _updateSealCollectEffect(delta) {
    const anim = this.sealCollectAnim;
    if (!anim) return;
    const elapsedSec = (performance.now() - anim.startTime) / 1000;
    const p = Math.min(1, elapsedSec / anim.duration);

    for (const sp of anim.sparkles) {
      sp.position.addScaledVector(sp.userData.vel, delta);
      sp.userData.vel.y -= 1.8 * delta;
      sp.rotation.x += delta * 6;
      sp.rotation.y += delta * 8;
      sp.material.opacity = Math.max(0, 1 - p * 1.1);
      sp.scale.setScalar(Math.max(0.01, 1.1 - p * 0.9));
    }

    const forward = new THREE.Vector3(0, 0, -0.55).applyQuaternion(this.camera.quaternion);
    const targetWorld = this.camera.position.clone().add(forward);

    if (p < 0.35) {
      const k = p / 0.35;
      this.sealFloatingEmblem.position.copy(anim.startWorld);
      this.sealFloatingEmblem.position.y += Math.sin(k * Math.PI) * 0.25;
      this.sealFloatingEmblem.rotation.y += delta * 10;
      this.sealFloatingEmblem.scale.setScalar(1 + k * 0.35);
    } else {
      const k = (p - 0.35) / 0.65;
      const eased = k * k * (3 - 2 * k);
      this.sealFloatingEmblem.position.lerpVectors(anim.startWorld, targetWorld, eased);
      this.sealFloatingEmblem.rotation.y += delta * 14;
      this.sealFloatingEmblem.scale.setScalar(Math.max(0.05, 1.35 * (1 - eased * 0.88)));
    }

    if (p >= 1) {
      this.sealFloatingEmblem.visible = false;
      this.sealPedestalGroup.add(this.sealFloatingEmblem);
      this.sealFloatingEmblem.position.set(0, 1.38, 0);
      this.sealFloatingEmblem.scale.setScalar(1);
      for (const sp of anim.sparkles) {
        this.scene.remove(sp);
        sp.material.dispose();
      }
      if (anim.sparkles[0]) anim.sparkles[0].geometry.dispose();
      const cb = anim.onComplete;
      this.sealCollectAnim = null;
      cb?.();
    }
  }

  update(elapsed, delta, activeSpeakerId = null) {
    animateCharacters(this.characters, elapsed, activeSpeakerId);
    this.updateGuidanceAndHighlights(elapsed);
    this._updateSealCollectEffect(delta);
    this.renderer.render(this.scene, this.camera);
  }

  renderMenuOrbit(elapsed) {
    const angle = elapsed * 0.2;
    this.camera.position.set(Math.sin(angle) * 2.4, 2.05, 4.8 + Math.cos(angle) * 0.8);
    this.camera.lookAt(0, 1.15, -1.5);
    animateCharacters(this.characters, elapsed, null);
    this.pathDots.forEach((d) => (d.visible = false));
    this.renderer.render(this.scene, this.camera);
  }

  _setupResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }
}
