import { STARTING_COINS } from '../config.js';
import {
  generateInitialShelfInstances,
  generateRandomSmartCartTargets,
  getProductById
} from '../data/products.js';

export function createInitialRunState() {
  const instances = generateInitialShelfInstances();
  return {
    version: 2,
    introDone: false,
    missionId: 'two_milks',
    mission0Pair: {
      safeId: 'milk_fresh_a__1',
      unsafeId: 'milk_fresh_b__1'
    },
    mission0Inspected: [],
    mission0InZone: false,
    detectiveProgress: {
      packaging_detective: 0,
      expiry_expert: 0,
      storage_master: 0
    },
    answeredProducts: {
      packaging_detective: [],
      expiry_expert: [],
      storage_master: []
    },
    instances,
    smartCartTargets: generateRandomSmartCartTargets(STARTING_COINS, instances),
    cart: [], // { uid, instanceId, skuId, unitLabel, price, reservedCoins, rejected, rejectReason }
    bag: [],  // { instanceId, skuId, unitLabel, mfgDate, expDate, packagingCondition, price, purchasedAt }
    coins: STARTING_COINS,
    exp: 0,
    pendingPenalty: 0,
    awardedKeys: [],
    badges: [],
    history: [], // { productId, timestamp, condition, safe }
    checkoutWrongCount: 0,
    checkoutGuideActive: false,
    sealClaimed: false,
    playerPos: [0, 0, 5.8],
    playerYaw: 0
  };
}

export function createDefaultSettings() {
  return {
    musicEnabled: true,
    musicVolume: 0.65,
    sfxEnabled: true,
    uiVolume: 0.75,
    gameplayVolume: 0.85,
    feedbackVolume: 0.95,
    rewardVolume: 0.9,
    sensitivity: 1.0,
    bestSummary: null
  };
}

class GameStore {
  constructor() {
    this.run = createInitialRunState();
    this.settings = createDefaultSettings();
    this.listeners = new Map();
    this.screen = 'loading'; // 'loading' | 'menu' | 'submenu' | 'playing' | 'paused' | 'scanner' | 'modal'
  }

  on(event, fn) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload, this);
    }
  }

  setRunState(nextRun) {
    const base = createInitialRunState();
    const dp = {
      ...base.detectiveProgress,
      ...(nextRun?.detectiveProgress || {})
    };
    for (const k of Object.keys(dp)) {
      dp[k] = Math.min(3, Math.max(0, Number(dp[k]) || 0));
    }

    // Merge saved per-instance states onto full generated instance map (supports v1 save migration cleanly)
    const instances = { ...base.instances };
    if (nextRun?.instances && typeof nextRun.instances === 'object') {
      for (const [id, inst] of Object.entries(nextRun.instances)) {
        if (inst && inst.skuId && instances[id]) {
          instances[id] = { ...instances[id], ...inst };
        }
      }
    }

    // Normalize Mission 0 pair IDs if migrating from v1
    const rawPair = nextRun?.mission0Pair || base.mission0Pair;
    const normPairId = (id) => (id && !id.includes('__') && instances[`${id}__1`] ? `${id}__1` : id);
    const mission0Pair = {
      safeId: normPairId(rawPair.safeId) || base.mission0Pair.safeId,
      unsafeId: normPairId(rawPair.unsafeId) || base.mission0Pair.unsafeId
    };
    const mission0Inspected = Array.isArray(nextRun?.mission0Inspected)
      ? nextRun.mission0Inspected.map(normPairId)
      : [];

    // Normalize cart & bag entries to instance-based objects
    const normBag = Array.isArray(nextRun?.bag)
      ? nextRun.bag.map((b) => {
          if (typeof b === 'string') {
            const instId = b.includes('__') ? b : `${b}__1`;
            const inst = instances[instId] || instances[`${b}__2`];
            const sku = getProductById(b);
            if (inst) inst.status = 'purchased';
            return {
              instanceId: inst?.instanceId || instId,
              skuId: sku?.id || b,
              unitLabel: inst?.unitLabel || 'Hộp #1',
              mfgDate: inst?.mfgDate || sku?.mfgDate || '2026-12-01',
              expDate: inst?.expDate || sku?.expDate || '2026-12-25',
              packagingCondition: inst?.packagingCondition || 'intact',
              price: sku?.price || 0,
              purchasedAt: Date.now()
            };
          }
          return b;
        })
      : [];

    const normCart = Array.isArray(nextRun?.cart)
      ? nextRun.cart.map((c) => {
          const instId = c.instanceId || (c.productId?.includes('__') ? c.productId : `${c.productId}__1`);
          const skuId = c.skuId || c.productId?.split('__')[0];
          const inst = instances[instId];
          if (inst && inst.status === 'on_shelf') inst.status = 'in_cart';
          return {
            ...c,
            instanceId: instId,
            skuId,
            unitLabel: c.unitLabel || inst?.unitLabel || 'Hộp #1'
          };
        })
      : [];

    this.run = {
      ...base,
      ...nextRun,
      version: 2,
      instances,
      mission0Pair,
      mission0Inspected,
      cart: normCart,
      bag: normBag,
      smartCartTargets:
        Array.isArray(nextRun?.smartCartTargets) && nextRun.smartCartTargets.length === 4
          ? [...nextRun.smartCartTargets]
          : base.smartCartTargets,
      detectiveProgress: dp,
      answeredProducts: {
        ...base.answeredProducts,
        ...(nextRun?.answeredProducts || {})
      }
    };
    this.emit('stateChanged', this.run);
  }

  updateRun(mutator) {
    mutator(this.run);
    this.emit('stateChanged', this.run);
  }

  updateSettings(mutator) {
    mutator(this.settings);
    this.emit('settingsChanged', this.settings);
  }
}

export const store = new GameStore();
