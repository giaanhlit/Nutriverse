import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

THREE.Cache.enabled = true;

export const KAYKIT_ASSET_KEYS = [
  // Furniture & Store Appliances
  'fridge_A_decorated',
  'fridge_B',
  'kitchencounter_straight_A',
  'kitchencounter_straight_A_decorated',
  'kitchencounter_straight_B',
  'kitchencounter_outercorner_backsplash',
  'table_round_A_decorated',
  'table_round_B',
  'chair_A',
  'chair_B',
  'chair_stool',
  // Canteen Props & Crates
  'crate',
  'crate_buns',
  'crate_cheese',
  'crate_tomatoes',
  'crate_carrots',
  'menu',
  'shelf_papertowel_decorated',
  'dishrack_plates',
  'plate',
  'bowl',
  // Food Bits
  'food_ingredient_cheese',
  'food_ingredient_cheese_slice',
  'food_ingredient_bun',
  'food_ingredient_tomato_slices',
  'bowl_small'
];

export const REBUILD_GLB_PATHS = {
  // Characters & Trophy
  char_bibi: './assets/models/rebuild/characters/bibi.glb',
  char_professor: './assets/models/rebuild/characters/professor_nutri.glb',
  char_mr_germ: './assets/models/rebuild/characters/mr_germ.glb',
  char_cashier: './assets/models/rebuild/characters/cashier.glb',
  nutri_seal: './assets/models/rebuild/characters/nutri_seal.glb',
  nutri_pedestal: './assets/models/rebuild/characters/nutri_pedestal.glb',

  // Props & Fixtures
  shelf_standard: './assets/models/rebuild/props/shelf_standard.glb',
  shelf_chilled: './assets/models/rebuild/props/shelf_chilled.glb',
  checkout_pos: './assets/models/rebuild/props/checkout_pos.glb',
  shopping_basket: './assets/models/rebuild/props/shopping_basket.glb',
  entrance_arch: './assets/models/rebuild/props/entrance_arch.glb',
  campus_bench: './assets/models/rebuild/props/campus_bench.glb',
  campus_planter: './assets/models/rebuild/props/campus_planter.glb',
  campus_signpost: './assets/models/rebuild/props/campus_signpost.glb',

  // 24 Packaging Silhouettes
  pack_gable_milk: './assets/models/rebuild/products/pack_gable_milk.glb',
  pack_brick_tetra: './assets/models/rebuild/products/pack_brick_tetra.glb',
  pack_straw_pouch: './assets/models/rebuild/products/pack_straw_pouch.glb',
  pack_tall_milk_bottle: './assets/models/rebuild/products/pack_tall_milk_bottle.glb',
  pack_yogurt_cup: './assets/models/rebuild/products/pack_yogurt_cup.glb',
  pack_yogurt_drink_bottle: './assets/models/rebuild/products/pack_yogurt_drink_bottle.glb',
  pack_yogurt_round_pot: './assets/models/rebuild/products/pack_yogurt_round_pot.glb',
  pack_yogurt_jar: './assets/models/rebuild/products/pack_yogurt_jar.glb',
  pack_cheese_tray: './assets/models/rebuild/products/pack_cheese_tray.glb',
  pack_tall_snack_box: './assets/models/rebuild/products/pack_tall_snack_box.glb',
  pack_coconut_bottle: './assets/models/rebuild/products/pack_coconut_bottle.glb',
  pack_fluted_juice_bottle: './assets/models/rebuild/products/pack_fluted_juice_bottle.glb',
  pack_soda_can: './assets/models/rebuild/products/pack_soda_can.glb',
  pack_carafe_juice: './assets/models/rebuild/products/pack_carafe_juice.glb',
  pack_pet_water: './assets/models/rebuild/products/pack_pet_water.glb',
  pack_citrus_bottle: './assets/models/rebuild/products/pack_citrus_bottle.glb',
  pack_hex_honey_bottle: './assets/models/rebuild/products/pack_hex_honey_bottle.glb',
  pack_watermelon_jug: './assets/models/rebuild/products/pack_watermelon_jug.glb',
  pack_square_tea_bottle: './assets/models/rebuild/products/pack_square_tea_bottle.glb',
  pack_pear_bottle: './assets/models/rebuild/products/pack_pear_bottle.glb',
  pack_bakery_bag: './assets/models/rebuild/products/pack_bakery_bag.glb',
  pack_granola_bar: './assets/models/rebuild/products/pack_granola_bar.glb',
  pack_fruit_clamshell: './assets/models/rebuild/products/pack_fruit_clamshell.glb',
  pack_zip_pouch: './assets/models/rebuild/products/pack_zip_pouch.glb'
};

const kaykitCache = new Map();
const rebuildCache = new Map();
const materialBaselines = new WeakMap();

let sharedAtlasTexture = null;
let sharedKayKitMaterial = null;
let preloadPromise = null;

function captureBaseline(material) {
  if (!material || materialBaselines.has(material)) return materialBaselines.get(material);
  const baseline = {
    color: material.color ? material.color.clone() : new THREE.Color(0xffffff),
    roughness: material.roughness ?? 0.55,
    metalness: material.metalness ?? 0.04,
    emissive: material.emissive ? material.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: material.emissiveIntensity ?? 0,
    opacity: material.opacity ?? 1,
    transparent: Boolean(material.transparent)
  };
  materialBaselines.set(material, baseline);
  return baseline;
}

export function hasKayKitAsset(key) {
  return kaykitCache.has(key);
}

export function hasRebuildAsset(key) {
  return rebuildCache.has(key);
}

export function getSharedKayKitMaterial() {
  return sharedKayKitMaterial;
}

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadWithRetry(fn, retries = 2, delayMs = 350) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await waitMs(delayMs * (attempt + 1));
      }
    }
  }
  throw lastErr;
}

async function runWithConcurrency(items, limit, worker) {
  if (!items.length) return;
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index];
      index += 1;
      await worker(current);
    }
  });
  await Promise.all(workers);
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

async function fetchArrayBufferWithRetry(url, retries = 2, delayMs = 350) {
  return loadWithRetry(async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    return await res.arrayBuffer();
  }, retries, delayMs);
}

async function fetchJsonWithRetry(url, retries = 2, delayMs = 350) {
  return loadWithRetry(async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    return await res.json();
  }, retries, delayMs);
}

export async function preloadAllRebuildAssets(maxAniso = 4, onProgress = null) {
  const totalCount = KAYKIT_ASSET_KEYS.length + Object.keys(REBUILD_GLB_PATHS).length;
  if (kaykitCache.size === KAYKIT_ASSET_KEYS.length && rebuildCache.size === Object.keys(REBUILD_GLB_PATHS).length) {
    onProgress?.(1);
    return true;
  }
  if (preloadPromise) return preloadPromise;

  preloadPromise = (async () => {
    try {
      const texLoader = new THREE.TextureLoader();
      sharedAtlasTexture = await loadWithRetry(() => texLoader.loadAsync('./assets/kaykit/restaurantbits_texture.png'));
      sharedAtlasTexture.flipY = false;
      sharedAtlasTexture.colorSpace = THREE.SRGBColorSpace;
      sharedAtlasTexture.anisotropy = Math.min(8, maxAniso);
      sharedAtlasTexture.needsUpdate = true;

      sharedKayKitMaterial = new THREE.MeshStandardMaterial({
        map: sharedAtlasTexture,
        roughness: 0.62,
        metalness: 0.04
      });

      const gltfParser = new GLTFLoader();

      let loaded = 0;
      const tick = () => {
        loaded += 1;
        onProgress?.(loaded / totalCount);
      };

      const tasks = [
        ...KAYKIT_ASSET_KEYS.map((key) => ({ kind: 'kaykit', key })),
        ...Object.entries(REBUILD_GLB_PATHS).map(([key, url]) => ({ kind: 'rebuild', key, url }))
      ];

      await runWithConcurrency(tasks, 8, async (task) => {
        if (task.kind === 'kaykit') {
          if (!kaykitCache.has(task.key)) {
            const [gltfJson, binBuf] = await Promise.all([
              fetchJsonWithRetry(`./assets/kaykit/${task.key}.gltf`),
              fetchArrayBufferWithRetry(`./assets/kaykit/${task.key}.bin`)
            ]);
            if (Array.isArray(gltfJson.buffers) && gltfJson.buffers[0]) {
              gltfJson.buffers[0].uri = `data:application/octet-stream;base64,${arrayBufferToBase64(binBuf)}`;
            }
            if (Array.isArray(gltfJson.images)) {
              for (const img of gltfJson.images) {
                img.uri = TINY_PNG_DATA_URI;
              }
            }
            const gltf = await gltfParser.parseAsync(JSON.stringify(gltfJson), './assets/kaykit/');
            const root = gltf.scene;
            root.traverse((child) => {
              if (child.isMesh) {
                child.material = sharedKayKitMaterial;
                child.castShadow = true;
                child.receiveShadow = true;
                child.userData.isSharedGeometry = true;
                child.userData.isSharedMaterial = true;
              }
            });
            kaykitCache.set(task.key, root);
          }
          tick();
        } else {
          if (!rebuildCache.has(task.key)) {
            const glbBuf = await fetchArrayBufferWithRetry(task.url);
            const basePath = task.url.slice(0, task.url.lastIndexOf('/') + 1);
            const gltf = await gltfParser.parseAsync(glbBuf, basePath);
            const root = gltf.scene;
            root.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                for (const m of mats) captureBaseline(m);
                child.userData.isSharedGeometry = true;
                child.userData.isSharedMaterial = true;
              }
            });
            rebuildCache.set(task.key, root);
          }
          tick();
        }
      });

      return true;
    } catch (err) {
      preloadPromise = null;
      throw err;
    }
  })();

  return preloadPromise;
}

export function cloneKayKitAsset(key, { cloneGeometry = false, tintColor = null } = {}) {
  const cached = kaykitCache.get(key);
  if (!cached) return null;

  const clone = cached.clone(true);
  clone.traverse((child) => {
    if (!child.isMesh) return;
    if (cloneGeometry) {
      child.geometry = child.geometry.clone();
      child.userData.isSharedGeometry = false;
    } else {
      child.userData.isSharedGeometry = true;
    }
    if (tintColor !== null && tintColor !== undefined) {
      const tinted = sharedKayKitMaterial.clone();
      tinted.color.set(tintColor);
      child.material = tinted;
      child.userData.isSharedMaterial = false;
    } else {
      child.material = sharedKayKitMaterial;
      child.userData.isSharedMaterial = true;
    }
  });
  return clone;
}

export function cloneRebuildAsset(key, { cloneGeometry = false, cloneMaterials = false } = {}) {
  const cached = rebuildCache.get(key);
  if (!cached) return null;

  const clone = cached.clone(true);
  const matClones = new Map();

  clone.traverse((child) => {
    if (!child.isMesh) return;
    if (cloneGeometry) {
      child.geometry = child.geometry.clone();
      child.userData.isSharedGeometry = false;
    } else {
      child.userData.isSharedGeometry = true;
    }
    if (cloneMaterials) {
      const applyMatClone = (m) => {
        if (!m) return m;
        if (!matClones.has(m)) {
          const dup = m.clone();
          const b = captureBaseline(m);
          if (b) {
            dup.color.copy(b.color);
            dup.roughness = b.roughness;
            dup.metalness = b.metalness;
          }
          matClones.set(m, dup);
        }
        return matClones.get(m);
      };
      if (Array.isArray(child.material)) {
        child.material = child.material.map(applyMatClone);
      } else {
        child.material = applyMatClone(child.material);
      }
      child.userData.isSharedMaterial = false;
    } else {
      child.userData.isSharedMaterial = true;
    }
  });
  return clone;
}

/**
 * Normalize & ground an instantiated object cleanly so its bottom rests at y = 0.
 * Pattern adapted from mint-playground's mintModelLoader.ts.
 */
export function groundAndScaleAsset(root, { scale = 1, targetHeight = null } = {}) {
  if (!root) return root;
  root.updateMatrixWorld(true);
  if (targetHeight !== null) {
    const pre = new THREE.Box3().setFromObject(root);
    const sz = pre.getSize(new THREE.Vector3());
    if (sz.y > 0.001) {
      const s = targetHeight / sz.y;
      root.scale.multiplyScalar(s);
    }
  } else if (scale !== 1) {
    root.scale.multiplyScalar(scale);
  }
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.y -= box.min.y;
  root.position.z -= center.z;
  return root;
}
