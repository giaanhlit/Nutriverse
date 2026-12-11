import * as THREE from 'three';
import { MISSION_CONFIG } from './config.js';
import { PRODUCTS, getProductById } from './data/products.js';
import { audio } from './systems/audio.js';
import { FirstPersonController } from './systems/controls.js';
import { hasSkuInBag } from './systems/economy.js';
import { claimNutriSeal } from './systems/missions.js';
import { NutriScanner360 } from './systems/scanner.js';
import { store } from './systems/state.js';
import { claimActiveTab, isActiveTab, loadSettings, saveSchoolRun } from './systems/storage.js';
import { UIManager } from './ui/uiManager.js';
import { preloadAllRebuildAssets } from './world/assetRegistry.js';
import { CanteenWorld } from './world/canteenScene.js';

function isWebGLAvailable() {
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

async function bootstrap() {
  const settings = loadSettings();
  store.updateSettings((s) => Object.assign(s, settings));
  audio.applySettings(store.settings);
  audio.preloadAll();

  const retryBtn = document.getElementById('btn-loading-retry');
  retryBtn?.addEventListener('click', () => window.location.reload());

  if (!isWebGLAvailable()) {
    const bar = document.getElementById('loading-bar');
    const txt = document.getElementById('loading-text');
    const errBox = document.getElementById('loading-error');
    const errMsg = document.getElementById('loading-error-msg');
    if (bar) bar.style.width = '100%';
    if (txt) txt.classList.add('hidden');
    if (errMsg) {
      errMsg.textContent = 'Trình duyệt hoặc thiết bị hiện tại chưa bật đồ họa 3D (WebGL). Vui lòng dùng Chrome, Safari, Edge hoặc Firefox bản mới nhất nhé!';
    }
    if (errBox) errBox.classList.remove('hidden');
    return;
  }

  // Unlock & start gentle Menu track cleanly across desktop + iOS/Android autoplay policies
  const unlockMenuAudio = () => {
    audio.ensureContext();
    if (store.settings.musicEnabled && (store.screen === 'menu' || store.screen === 'submenu')) {
      audio.setMusicTrack('menu');
      audio.startMusic('menu');
    }
    if (audio.ctx && audio.ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlockMenuAudio);
      window.removeEventListener('touchend', unlockMenuAudio);
      window.removeEventListener('click', unlockMenuAudio);
      window.removeEventListener('keydown', unlockMenuAudio);
    }
  };
  window.addEventListener('pointerdown', unlockMenuAudio);
  window.addEventListener('touchend', unlockMenuAudio);
  window.addEventListener('click', unlockMenuAudio);
  window.addEventListener('keydown', unlockMenuAudio);

  const canvas = document.getElementById('game-canvas');
  const scannerCanvas = document.getElementById('scanner-canvas');

  const world = new CanteenWorld(canvas, store);
  const controller = new FirstPersonController(world.camera, canvas, store);
  const scanner = new NutriScanner360(scannerCanvas);
  const ui = new UIManager({ controller, scanner, world });

  controller.bindMobileControls({
    joystickZone: document.getElementById('joystick-zone'),
    joystickKnob: document.getElementById('joystick-knob'),
    touchLookZone: document.getElementById('touch-look-zone'),
    crouchBtn: document.getElementById('btn-mobile-crouch'),
    interactBtn: document.getElementById('btn-mobile-interact')
  });

  controller.onStep = () => audio.playFootstep();

  controller.onPostureChange = (crouching) => {
    document.getElementById('posture-text').textContent = crouching ? 'Đang ngồi' : 'Đang đứng';
    document.getElementById('btn-mobile-crouch').textContent = crouching ? '🧍 Đứng' : '🧎 Ngồi';
  };

  controller.onPointerLockChange = (locked) => {
    const hint = document.getElementById('pointer-hint');
    if (controller.isMobile) {
      hint.classList.add('hidden');
    } else {
      hint.classList.toggle('hidden', locked || store.screen !== 'playing');
    }
  };

  controller.onEscape = () => {
    if (store.screen === 'playing') {
      ui.openPauseModal();
    }
  };

  let currentTarget = null;
  let isCollectingSeal = false;

  controller.onInteract = () => {
    if (store.screen !== 'playing' || !currentTarget || isCollectingSeal) return;
    if (currentTarget.type === 'product') {
      ui.openScanner(currentTarget.id, { readOnly: false });
    } else if (currentTarget.type === 'checkout') {
      ui.openCheckoutModal();
    } else if (currentTarget.type === 'seal') {
      if (store.run.sealClaimed) return;
      if (store.run.missionId === 'claim_seal') {
        isCollectingSeal = true;
        claimNutriSeal();
        audio.playNutriSealVictory();
        ui.updateInteractTarget(null);
        world.playSealCollectEffect(() => {
          isCollectingSeal = false;
          ui.openSummaryModal();
        });
      } else {
        audio.playWrongProduct();
        ui.showDialogue({
          speaker: 'Giáo sư Nutri',
          avatar: '👨‍🔬',
          text: 'Đây là Bục Dấu ấn NUTRI! Con hãy hoàn thành Giỏ hàng thông minh rồi quay lại nhận thưởng nhé!'
        });
      }
    } else if (currentTarget.type === 'npc') {
      audio.playInteract();
      const cfg = MISSION_CONFIG[store.run.missionId];
      if (currentTarget.id === 'bibi' || currentTarget.id === 'professor') {
        if (store.run.missionId === 'smart_cart') {
          const missingNames = store.run.smartCartTargets
            .filter((skuId) => !hasSkuInBag(store.run.bag, skuId))
            .map((skuId) => getProductById(skuId)?.name || skuId);
          if (currentTarget.id === 'bibi') {
            ui.showDialogue({
              speaker: 'Bibi',
              avatar: '🌱',
              text:
                missingNames.length > 0
                  ? `Trong danh sách còn: ${missingNames.join(', ')}. Cùng loại nhưng mỗi hộp có NSX, HSD và vỏ khác nhau, con nhớ xoay kiểm tra kỹ từng hộp nhé!`
                  : 'Tuyệt lắm! Con đã mua đủ 4 món an toàn, tới Cô Thu Ngân hoặc Bục Dấu ấn nào!'
            });
          } else {
            ui.showDialogue({
              speaker: 'Giáo sư Nutri',
              avatar: '👨‍🔬',
              text:
                missingNames.length > 0
                  ? `Cố lên! Còn ${missingNames.length} món nữa (${missingNames.join(', ')}). Đừng lấy vội hộp đầu tiên — hãy dùng Nutri Scanner kiểm tra kỹ cả vỏ và HSD từng hộp nhé!`
                  : 'Giỏ hàng đã hoàn tất! Tiến tới Bục Dấu ấn NUTRI nhận phần thưởng thôi!'
            });
          }
        } else if (currentTarget.id === 'bibi') {
          ui.showDialogue({
            speaker: 'Bibi',
            avatar: '🌱',
            text: `Cố lên bạn nhỏ! Nhiệm vụ hiện tại là "${cfg?.title}": ${cfg?.shortDesc}`
          });
        } else {
          ui.showDialogue({
            speaker: 'Giáo sư Nutri',
            avatar: '👨‍🔬',
            text: 'Nhớ xoay sản phẩm 360 độ để xem mặt sau: kiểm tra bao bì, NSX/HSD và biểu tượng bảo quản nhé!'
          });
        }
      } else if (currentTarget.id === 'mr_germ') {
        ui.showDialogue({
          speaker: 'Mr. Germ',
          avatar: '👾',
          text: 'Hihi! Hộp bị phồng hay hết hạn trông cũng vui mà? Đừng nghe tớ xúi dại nha!'
        });
      }
    }
  };

  try {
    ui.showLoading(12, 'Đang tải bộ mô hình 3D NutriVerse & KayKit...');
    await preloadAllRebuildAssets(world.maxAniso, (ratio) => {
      ui.showLoading(12 + Math.round(ratio * 48), 'Đang tải bộ mô hình 3D NutriVerse & KayKit...');
    });
    world.buildRebuiltWorld();

    ui.showLoading(60, 'Đang hoàn thiện không gian Nhà ăn 3D...');
    await world.loadCanteenGLB((ratio) => {
      ui.showLoading(60 + Math.round(ratio * 35), 'Đang hoàn thiện không gian Nhà ăn 3D...');
    });

    controller.setColliders(world.colliders);
    ui.showLoading(100, 'Sẵn sàng khám phá!');
    setTimeout(() => ui.hideLoadingShowMenu(), 250);
  } catch (err) {
    console.error('[NutriVerse Boot] Resource load error:', err);
    ui.showLoadingError('Không thể tải đầy đủ mô hình 3D hoặc dữ liệu trò chơi. Vui lòng kiểm tra kết nối mạng rồi bấm Tải lại nhé!');
    return;
  }

  window.addEventListener('pointerdown', claimActiveTab);
  window.addEventListener('keydown', claimActiveTab);
  window.addEventListener('focus', claimActiveTab);

  // Periodic autosave during active play (only if this tab is visible & active owner)
  setInterval(() => {
    if (store.screen === 'playing' && !document.hidden && isActiveTab()) {
      store.updateRun((r) => {
        r.playerPos = [
          Number(controller.camera.position.x.toFixed(2)),
          0,
          Number(controller.camera.position.z.toFixed(2))
        ];
        r.playerYaw = Number(controller.yaw.toFixed(3));
      });
      saveSchoolRun({ background: true });
    }
  }, 5000);

  // Expose debug helper only on localhost or explicit ?debug=1
  const host = window.location.hostname;
  const allowDebug =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    new URLSearchParams(window.location.search).get('debug') === '1';
  if (allowDebug) {
    window.__NUTRIVERSE_DEBUG__ = {
      store,
      world,
      controller,
      scanner,
      ui,
      audio,
      products: PRODUCTS,
      getProductById,
      lookAtProduct(productId) {
        const mesh = world.productMeshes.get(productId);
        if (!mesh) return false;
        const wp = mesh.getWorldPosition(new THREE.Vector3());
        const shelfPos = mesh.parent.position;
        const rotY = mesh.parent.rotation.y;
        const nx = Math.sin(rotY);
        const nz = Math.cos(rotY);
        controller.camera.position.set(wp.x + nx * 1.25, wp.y, wp.z + nz * 1.25);
        const dx = wp.x - controller.camera.position.x;
        const dz = wp.z - controller.camera.position.z;
        controller.yaw = Math.atan2(-dx, -dz);
        const horiz = Math.hypot(dx, dz);
        controller.pitch = Math.atan2(wp.y - controller.camera.position.y, horiz);
        controller._applyCameraRotation();
        return { shelfPos: shelfPos.toArray(), worldPos: wp.toArray() };
      }
    };
  }

  const timer = new THREE.Timer();
  timer.connect(document);

  const speakerLookup = {
    Bibi: 'bibi',
    'Giáo sư Nutri': 'professor',
    'Mr. Germ': 'mr_germ',
    'Cô Thu Ngân': 'cashier'
  };
  const dialogueBannerEl = document.getElementById('dialogue-banner');
  const dialogueSpeakerEl = document.getElementById('dialogue-speaker');

  world.renderer.setAnimationLoop(() => {
    timer.update();
    const delta = Math.min(timer.getDelta(), 0.05);
    const elapsed = timer.getElapsed();

    if (store.screen === 'menu' || store.screen === 'submenu') {
      world.renderMenuOrbit(elapsed);
    } else {
      controller.update(delta);
      if (store.screen === 'playing') {
        currentTarget = world.getTargetedInteractable();
        ui.updateInteractTarget(currentTarget);
      } else {
        currentTarget = null;
        ui.updateInteractTarget(null);
      }
      const activeSpeakerId =
        dialogueBannerEl && !dialogueBannerEl.classList.contains('hidden')
          ? speakerLookup[dialogueSpeakerEl?.textContent?.trim()] || null
          : null;
      world.update(elapsed, delta, activeSpeakerId);
      scanner.render(delta);
      ui.renderSealPreview(delta);
    }
  });
}

bootstrap();
