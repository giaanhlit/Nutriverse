import * as THREE from 'three';
import { BADGES, GAME_CURRENT_DATE, MISSION_CONFIG } from '../config.js';
import {
  formatDateVN,
  getConditionLabel,
  getProductById,
  getProductIcon,
  getResolvedInstance,
  getStorageLabel
} from '../data/products.js';
import { audio } from '../systems/audio.js';
import { addToCart, checkoutCart, getCartTotal, hasSkuInBag, removeFromCart } from '../systems/economy.js';
import {
  buildQuestionForProduct,
  canAnswerQuizForProduct,
  claimNutriSeal,
  hasAnsweredProductInCurrentMission,
  INTRO_DIALOGUES,
  isDetectiveMission,
  submitQuizAnswer
} from '../systems/missions.js';
import { getLevelInfo } from '../systems/progression.js';
import { store } from '../systems/state.js';
import {
  hasSavedSchoolRun,
  loadSchoolRun,
  resetSchoolRun,
  saveSchoolRun,
  saveSettings
} from '../systems/storage.js';
import { createNutriSealMesh } from '../world/characters.js';

const $ = (id) => document.getElementById(id);

export class UIManager {
  constructor({ controller, scanner, world = null }) {
    this.controller = controller;
    this.scanner = scanner;
    this.world = world;

    this.dialogueTimerId = null;
    this.dialogueCountdownId = null;
    this.introQueue = [];
    this.introActive = false;
    this.quizAutoCloseTimer = null;
    this.scannerClosing = false;
    this.smartListCollapsed = false;
    this.quizAttempts = new Map();

    this.sealRenderer = null;
    this.sealScene = null;
    this.sealCamera = null;
    this.sealMesh = null;

    this._bindAllUI();
    this._bindStoreEvents();
  }

  _bindStoreEvents() {
    store.on('stateChanged', () => this.renderHUD());
    store.on('settingsChanged', () => this.renderSettings());

    store.on('missionCompleted', ({ completedId, nextId }) => {
      audio.playMissionComplete();
      if (completedId === 'two_milks' && nextId) {
        this._queueMissionNoticeAfterScanner(nextId);
      } else if (nextId && nextId !== 'claim_seal') {
        this._queueMissionNoticeAfterScanner(nextId);
      }
    });

    store.on('smartCartCompleted', () => {
      audio.playMissionComplete();
      this._closeAllGameplayModals();
      this._setGameplayPaused(true);
      $('smart-complete-modal').classList.remove('hidden');
    });

    store.on('badgeAwarded', (badge) => {
      audio.playBadgeReward();
      this._showScannerToast(`🏅 Huy hiệu mới: ${badge.name}!`, 'success');
    });

    store.on('expChanged', ({ netGain, deducted }) => {
      if (netGain > 0) audio.playReward();
      if (deducted > 0) audio.playWrongProduct();
    });
  }

  _queueMissionNoticeAfterScanner(missionId) {
    this.pendingMissionNoticeId = missionId;
    if (!this.scanner.isOpen) {
      const id = this.pendingMissionNoticeId;
      this.pendingMissionNoticeId = null;
      this.showMissionModal(id);
    }
  }

  _bindAllUI() {
    // Main Menu
    $('btn-world-school').addEventListener('click', () => {
      audio.playUiToggle();
      this.openSchoolSubmenu();
    });

    $('btn-world-street').addEventListener('click', () => {
      audio.playWrongProduct();
      this._showMenuToast('🔒 NUTRI STREET đang được hoàn thiện. Hãy khám phá NUTRI SCHOOL trước nhé!');
    });

    $('btn-world-home').addEventListener('click', () => {
      audio.playWrongProduct();
      this._showMenuToast('🔒 NUTRI HOME đang được hoàn thiện. Hãy khám phá NUTRI SCHOOL trước nhé!');
    });

    $('btn-how-to-play').addEventListener('click', () => {
      audio.playModalOpen();
      $('guide-modal').classList.remove('hidden');
    });

    $('btn-close-guide').addEventListener('click', () => this._closeGuide());
    $('btn-guide-ok').addEventListener('click', () => this._closeGuide());

    $('btn-submenu-back').addEventListener('click', () => {
      audio.playUiToggle();
      $('school-submenu').classList.add('hidden');
      $('main-menu').classList.remove('hidden');
      store.screen = 'menu';
    });

    // HUD buttons
    $('btn-hud-cart').addEventListener('click', () => this.openCartModal());
    $('btn-hud-bag').addEventListener('click', () => this.openBagModal());
    $('btn-hud-history').addEventListener('click', () => this.openHistoryModal());
    $('btn-hud-settings').addEventListener('click', () => this.openPauseModal());

    $('btn-hud-music').addEventListener('click', () => {
      store.updateSettings((s) => (s.musicEnabled = !s.musicEnabled));
      audio.setMusicEnabled(store.settings.musicEnabled);
      saveSettings();
    });
    $('btn-hud-sfx').addEventListener('click', () => {
      store.updateSettings((s) => (s.sfxEnabled = !s.sfxEnabled));
      audio.setSfxEnabled(store.settings.sfxEnabled);
      saveSettings();
    });

    // Dialogue skip
    $('btn-dialogue-skip').addEventListener('click', () => {
      audio.playUiToggle();
      this._advanceDialogue(true);
    });

    // Mission Notice Continue
    $('btn-mission-continue').addEventListener('click', () => {
      audio.playUiToggle();
      $('mission-modal').classList.add('hidden');
      this._setGameplayPaused(false);
    });

    // Scanner Controls
    $('btn-scanner-close').addEventListener('click', () => this.closeScanner());
    $('btn-scanner-reset').addEventListener('click', () => {
      audio.playUiToggle();
      this.scanner.resetView();
    });
    $('btn-scanner-add-cart').addEventListener('click', () => this._handleAddCartFromScanner());
    $('btn-scanner-quiz').addEventListener('click', () => this._openQuizInScanner());

    this.scanner.onInspectedChange = ({ pct, done, justCompleted, currentFace, visitedFaces }) => {
      const box = $('scanner-rotation-status');
      const txt = $('scanner-rotation-text');
      const bar = $('scanner-rotation-bar');
      if (bar) bar.style.width = `${pct}%`;

      const chips = $('scanner-face-compass')?.querySelectorAll('.face-chip') || [];
      chips.forEach((chip) => {
        const f = chip.dataset.face;
        chip.classList.toggle('active', f === currentFace);
        chip.classList.toggle('visited', Boolean(visitedFaces?.includes(f)));
      });

      if (done) {
        box.classList.add('done');
        txt.textContent = '✅ Đã xoay kiểm tra 360° hoàn tất!';
      } else {
        box.classList.remove('done');
        txt.textContent = `🔄 Đã xoay kiểm tra: ${pct}%`;
      }
      if (justCompleted) {
        audio.playCollect();
        if (store.run.missionId === 'two_milks') {
          const { safeId, unsafeId } = store.run.mission0Pair;
          const both =
            store.run.mission0Inspected.includes(safeId) &&
            store.run.mission0Inspected.includes(unsafeId);
          this._showScannerToast(
            both
              ? 'Tuyệt vời! Con đã kiểm tra đủ 2 hộp sữa. Hãy thêm hộp sữa AN TOÀN vào giỏ!'
              : 'Đã kiểm tra hộp này! Hãy nhớ kiểm tra luôn hộp sữa còn lại trên kệ nhé.',
            'info'
          );
        }
      }
    };

    // Cart & Checkout
    $('btn-cart-close').addEventListener('click', () => this.closeModal('cart-modal'));
    $('btn-cart-continue').addEventListener('click', () => this.closeModal('cart-modal'));
    $('btn-cart-goto-checkout').addEventListener('click', () => {
      $('cart-modal').classList.add('hidden');
      this.openCheckoutModal();
    });

    $('btn-checkout-close').addEventListener('click', () => this.closeModal('checkout-modal'));
    $('btn-checkout-back').addEventListener('click', () => {
      $('checkout-modal').classList.add('hidden');
      this.openCartModal();
    });
    $('btn-checkout-pay').addEventListener('click', () => this._handleCheckoutPay());

    // Bag & History (History hidden by default!)
    $('btn-bag-close').addEventListener('click', () => this.closeModal('bag-modal'));
    $('btn-history-close').addEventListener('click', () => this.closeModal('history-modal'));

    $('btn-toggle-smart-list').addEventListener('click', () => {
      audio.playUiToggle();
      this.smartListCollapsed = !this.smartListCollapsed;
      this.renderHUD();
    });

    // Smart Cart Complete -> Đi tìm dấu ấn
    $('btn-find-seal').addEventListener('click', () => {
      audio.playUiToggle();
      $('smart-complete-modal').classList.add('hidden');
      this.showMissionModal('claim_seal');
    });

    // Summary modal
    $('btn-summary-explore').addEventListener('click', () => {
      $('summary-modal').classList.add('hidden');
      this._setGameplayPaused(false);
    });
    $('btn-summary-menu').addEventListener('click', () => {
      $('summary-modal').classList.add('hidden');
      this.returnToMainMenu();
    });

    // Pause / Settings
    $('btn-settings-close').addEventListener('click', () => this.closeModal('settings-modal'));
    $('btn-resume-game').addEventListener('click', () => this.closeModal('settings-modal'));
    $('btn-open-guide-pause').addEventListener('click', () => {
      audio.playModalOpen();
      $('guide-modal').classList.remove('hidden');
    });
    $('btn-save-exit').addEventListener('click', () => {
      audio.playClick();
      this._savePlayerPose();
      saveSchoolRun();
      $('settings-modal').classList.add('hidden');
      this.returnToMainMenu();
    });

    $('toggle-music').addEventListener('change', (e) => {
      store.updateSettings((s) => (s.musicEnabled = e.target.checked));
      audio.setMusicEnabled(store.settings.musicEnabled);
      saveSettings();
    });
    $('range-music-volume').addEventListener('input', (e) => {
      const vol = parseFloat(e.target.value);
      store.updateSettings((s) => (s.musicVolume = vol));
      audio.setMusicVolume(vol);
      this._syncSettingReadouts();
      saveSettings();
    });
    $('toggle-sfx').addEventListener('change', (e) => {
      store.updateSettings((s) => (s.sfxEnabled = e.target.checked));
      audio.setSfxEnabled(store.settings.sfxEnabled);
      if (e.target.checked) audio.playClick();
      saveSettings();
    });

    const bindBusSlider = (id, key, busName, previewFn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const vol = parseFloat(e.target.value);
        store.updateSettings((s) => (s[key] = vol));
        audio.setBusVolume(busName, vol);
        this._syncSettingReadouts();
        saveSettings();
      });
      el.addEventListener('change', () => {
        if (store.settings.sfxEnabled && previewFn) previewFn();
      });
    };

    bindBusSlider('range-ui-volume', 'uiVolume', 'ui', () => audio.playClick());
    bindBusSlider('range-gameplay-volume', 'gameplayVolume', 'gameplay', () => audio.playAddToCart());
    bindBusSlider('range-feedback-volume', 'feedbackVolume', 'feedback', () => audio.playCorrectAnswer());
    bindBusSlider('range-reward-volume', 'rewardVolume', 'reward', () => audio.playReward());

    $('range-sensitivity').addEventListener('input', (e) => {
      store.updateSettings((s) => (s.sensitivity = parseFloat(e.target.value)));
      this._syncSettingReadouts();
      saveSettings();
    });
  }

  _showMenuToast(msg) {
    const el = $('menu-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._menuToastTimer);
    this._menuToastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  _closeGuide() {
    audio.playModalClose();
    $('guide-modal').classList.add('hidden');
  }

  showLoading(pct, text) {
    $('loading-bar').style.width = `${pct}%`;
    $('loading-text').textContent = text;
  }

  showLoadingError(message) {
    $('loading-text').classList.add('hidden');
    const errMsg = $('loading-error-msg');
    if (errMsg && message) errMsg.textContent = message;
    $('loading-error')?.classList.remove('hidden');
  }

  hideLoadingShowMenu() {
    $('loading-overlay').classList.add('hidden');
    $('main-menu').classList.remove('hidden');
    store.screen = 'menu';
    this.renderSettings();
  }

  openSchoolSubmenu() {
    $('main-menu').classList.add('hidden');
    const sub = $('school-submenu');
    sub.classList.remove('hidden');
    store.screen = 'submenu';

    const saved = loadSchoolRun();
    const preview = $('save-preview-box');
    const actions = $('school-submenu-actions');
    actions.innerHTML = '';

    if (saved && hasSavedSchoolRun()) {
      const cfg = MISSION_CONFIG[saved.missionId] || MISSION_CONFIG.two_milks;
      preview.classList.remove('hidden');
      preview.innerHTML = `💾 Tiến trình đã lưu: <strong>${cfg.title}</strong><br/>🪙 ${saved.coins} Food Coins • ⭐ ${saved.exp} EXP • 🏅 ${saved.badges?.length || 0} huy hiệu`;

      const btnContinue = document.createElement('button');
      btnContinue.className = 'btn btn-primary btn-lg';
      btnContinue.type = 'button';
      btnContinue.textContent = '▶ TIẾP TỤC';
      btnContinue.addEventListener('click', () => {
        audio.ensureContext();
        audio.setMusicTrack('school');
        audio.playUiToggle();
        store.setRunState(saved);
        this.enterNutriSchool(false);
      });

      const btnRestart = document.createElement('button');
      btnRestart.className = 'btn btn-accent';
      btnRestart.type = 'button';
      btnRestart.textContent = '🔄 BẮT ĐẦU LẠI (50 Food Coins)';
      btnRestart.addEventListener('click', () => {
        audio.ensureContext();
        audio.setMusicTrack('school');
        audio.playUiToggle();
        resetSchoolRun();
        this.enterNutriSchool(true);
      });

      actions.append(btnContinue, btnRestart);
    } else {
      preview.classList.add('hidden');
      const btnStart = document.createElement('button');
      btnStart.className = 'btn btn-primary btn-lg';
      btnStart.type = 'button';
      btnStart.textContent = '🚀 BẮT ĐẦU';
      btnStart.addEventListener('click', () => {
        audio.ensureContext();
        audio.setMusicTrack('school');
        audio.playUiToggle();
        resetSchoolRun();
        this.enterNutriSchool(true);
      });
      actions.appendChild(btnStart);
    }
  }

  enterNutriSchool(isNewRun) {
    $('school-submenu').classList.add('hidden');
    $('main-menu').classList.add('hidden');
    $('hud').classList.remove('hidden');

    if (this.controller.isMobile) {
      $('mobile-controls').classList.remove('hidden');
      $('pointer-hint').classList.add('hidden');
    } else {
      $('mobile-controls').classList.add('hidden');
      $('pointer-hint').classList.remove('hidden');
    }

    const [px, , pz] = store.run.playerPos || [0, 0, 5.8];
    this.controller.setPose(px, pz, store.run.playerYaw || 0);
    this.world?.rebuildProductInstances?.();
    this.smartListCollapsed = false;
    this._setGameplayPaused(false);
    this.renderHUD();
    this.renderSettings();

    if (isNewRun || !store.run.introDone) {
      this.startIntroSequence();
    }
  }

  returnToMainMenu() {
    this._closeAllGameplayModals();
    this._stopDialogue();
    $('hud').classList.add('hidden');
    $('main-menu').classList.remove('hidden');
    this.controller.setEnabled(false);
    store.screen = 'menu';
    audio.setMusicTrack('menu');
  }

  startIntroSequence() {
    this.introQueue = [...INTRO_DIALOGUES];
    this.introActive = true;
    this._advanceDialogue(false);
  }

  showDialogue({ speaker, avatar, text }) {
    this._stopDialogueTimers();
    audio.setDialogueDuck(true);
    const banner = $('dialogue-banner');
    $('dialogue-avatar').textContent = avatar || '🌱';
    $('dialogue-speaker').textContent = speaker;
    $('dialogue-text').textContent = text;
    banner.classList.remove('hidden');

    let left = 10;
    $('dialogue-timer').textContent = `${left}s`;
    this.dialogueCountdownId = setInterval(() => {
      left -= 1;
      if (left >= 0) $('dialogue-timer').textContent = `${left}s`;
    }, 1000);

    this.dialogueTimerId = setTimeout(() => {
      this._advanceDialogue(false);
    }, 10000);
  }

  _advanceDialogue(skipped) {
    this._stopDialogueTimers();
    if (this.introActive) {
      if (skipped && this.introQueue.length === 0) {
        this._finishIntro();
        return;
      }
      const next = this.introQueue.shift();
      if (next) {
        this.showDialogue(next);
      } else {
        this._finishIntro();
      }
    } else {
      audio.setDialogueDuck(false);
      $('dialogue-banner').classList.add('hidden');
    }
  }

  _finishIntro() {
    this.introActive = false;
    audio.setDialogueDuck(false);
    $('dialogue-banner').classList.add('hidden');
    store.updateRun((r) => {
      r.introDone = true;
    });
    saveSchoolRun();
    this.showMissionModal('two_milks');
  }

  _stopDialogueTimers() {
    clearTimeout(this.dialogueTimerId);
    clearInterval(this.dialogueCountdownId);
    this.dialogueTimerId = null;
    this.dialogueCountdownId = null;
  }

  _stopDialogue() {
    this._stopDialogueTimers();
    this.introActive = false;
    this.introQueue = [];
    audio.setDialogueDuck(false);
    $('dialogue-banner').classList.add('hidden');
  }

  showMissionModal(missionId) {
    const cfg = MISSION_CONFIG[missionId];
    if (!cfg) return;
    audio.playModalOpen();
    this._setGameplayPaused(true);
    $('mission-modal-badge').textContent = cfg.badgeLabel;
    $('mission-modal-title').textContent = cfg.title;
    $('mission-modal-art').textContent = cfg.art;
    $('mission-modal-body').textContent = cfg.modalBody;

    const modalList = $('mission-modal-list');
    if (missionId === 'smart_cart') {
      modalList.innerHTML = '';
      store.run.smartCartTargets.forEach((skuId, idx) => {
        const sku = getProductById(skuId);
        if (!sku) return;
        const card = document.createElement('div');
        card.className = 'mission-target-card';
        card.innerHTML = `
          <span class="mission-target-icon">${getProductIcon(sku)}</span>
          <span class="mission-target-name">${idx + 1}. ${sku.name}</span>
        `;
        modalList.appendChild(card);
      });
      modalList.classList.remove('hidden');
    } else {
      modalList.classList.add('hidden');
      modalList.innerHTML = '';
    }

    $('mission-modal-reward').textContent =
      cfg.rewardExp > 0
        ? `Phần thưởng: +${cfg.rewardExp} EXP${cfg.badgeId ? ' + Huy hiệu mới' : ''}`
        : 'Nhận Dấu ấn NUTRI danh giá!';
    $('mission-modal').classList.remove('hidden');
  }

  openScanner(productId, { readOnly = false } = {}) {
    clearTimeout(this.quizAutoCloseTimer);
    this.quizAutoCloseTimer = null;
    this.scannerClosing = false;

    const res = this.scanner.open(productId, { readOnly });
    if (!res) return;

    audio.playOpenScanner();
    this._setGameplayPaused(true);
    store.screen = 'scanner';

    const p = res.product;
    $('scanner-today-date').textContent = formatDateVN(GAME_CURRENT_DATE);
    $('scanner-product-name').textContent = `${p.name} (${p.unitLabel})`;
    $('scanner-product-meta').textContent = `${p.brand} • ${p.categoryLabel} • ${p.price} Food Coins`;
    $('scanner-mode-pill').textContent = readOnly ? '🎒 XEM TRONG TÚI ĐỒ' : '🔍 NUTRI SCANNER 360°';
    $('scanner-info-brand').textContent = `🏷️ ${p.brand} • ${p.unitLabel}`;
    $('scanner-info-price').textContent = `🪙 ${p.price} Food Coins`;
    $('scanner-info-category').textContent = `📂 Nhóm: ${p.categoryLabel}`;

    $('quiz-box').classList.add('hidden');
    $('quiz-feedback').classList.add('hidden');
    $('scanner-toast').classList.add('hidden');
    $('scanner-side-panel').classList.remove('hidden');

    const checklistEl = $('scanner-info-card').querySelector('.info-checklist');

    if (readOnly) {
      $('scanner-info-card').classList.add('hidden');
      $('bag-readonly-box').classList.remove('hidden');
      $('btn-scanner-add-cart').classList.add('hidden');
      $('btn-scanner-quiz').classList.add('hidden');
      $('bag-readonly-list').innerHTML = `
        <li><strong>Thương hiệu:</strong> ${p.brand}</li>
        <li><strong>Giá đã thanh toán:</strong> ${p.price} Food Coins</li>
        <li><strong>NSX:</strong> ${formatDateVN(p.mfgDate)}</li>
        <li><strong>HSD:</strong> ${formatDateVN(p.expDate)}</li>
        <li><strong>Bao bì:</strong> ${getConditionLabel(p.packagingCondition)}</li>
        <li><strong>Bảo quản:</strong> ${getStorageLabel(p.storageType)}</li>
      `;
    } else {
      $('scanner-info-card').classList.remove('hidden');
      $('bag-readonly-box').classList.add('hidden');
      $('btn-scanner-add-cart').classList.remove('hidden');
      $('btn-scanner-quiz').classList.add('hidden'); // Quiz auto-opens during detective missions

      const inDetective = isDetectiveMission(store.run.missionId);
      if (checklistEl) checklistEl.classList.toggle('hidden', inDetective);

      if (inDetective) {
        const targetId = p.instanceId || p.id;
        if (canAnswerQuizForProduct(targetId)) {
          this._openQuizInScanner();
        } else {
          this._showScannerToast(
            '✅ Con đã trả lời đúng câu hỏi cho hộp này trong nhiệm vụ hiện tại!',
            'info'
          );
        }
      }
    }

    $('scanner-modal').classList.remove('hidden');
    this.scanner.resize();
  }

  closeScanner() {
    if (this.scannerClosing || !this.scanner.isOpen) return;
    this.scannerClosing = true;
    clearTimeout(this.quizAutoCloseTimer);
    this.quizAutoCloseTimer = null;

    audio.playModalClose();
    this.scanner.close();
    $('scanner-modal').classList.add('hidden');
    if (this.pendingMissionNoticeId) {
      const id = this.pendingMissionNoticeId;
      this.pendingMissionNoticeId = null;
      this.showMissionModal(id);
    } else {
      this._setGameplayPaused(false);
    }
    this.scannerClosing = false;
  }

  _renderEducationalCard(el, detail, fallbackText = '') {
    if (!el) return;
    if (!detail) {
      el.textContent = fallbackText;
      return;
    }
    el.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'edu-fb-head';

    const icon = document.createElement('span');
    icon.className = 'edu-fb-icon';
    icon.textContent = detail.icon || (detail.kind === 'success' ? '🌟' : '⚠️');

    const title = document.createElement('strong');
    title.className = 'edu-fb-title';
    title.textContent = detail.title || '';
    head.append(icon, title);

    const explain = document.createElement('p');
    explain.className = 'edu-fb-explain';
    explain.textContent = detail.explanation || '';

    el.append(head, explain);

    if (detail.tip) {
      const tipBox = document.createElement('div');
      tipBox.className = 'edu-fb-tip';
      const tipIcon = document.createElement('span');
      tipIcon.textContent = detail.kind === 'success' ? '✨' : '💡';
      const tipText = document.createElement('span');
      tipText.textContent = detail.tip;
      tipBox.append(tipIcon, tipText);
      el.appendChild(tipBox);
    }
  }

  _showScannerToast(msg, type = 'error', detail = null) {
    const el = $('scanner-toast');
    if (detail) {
      this._renderEducationalCard(el, detail, msg);
      el.className = `scanner-toast edu-card-host ${type === 'error' ? '' : type}`;
    } else {
      el.textContent = msg;
      el.className = `scanner-toast ${type === 'error' ? '' : type}`;
    }
    el.classList.remove('hidden');
    el.classList.remove('pulse-shake');
    if (type === 'error') {
      void el.offsetWidth;
      el.classList.add('pulse-shake');
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  _handleAddCartFromScanner() {
    const p = this.scanner.activeProduct;
    if (!p) return;
    const res = addToCart(p.instanceId || p.id);
    if (res.ok) {
      audio.playAddToCart();
      this.world?.syncInstanceVisibility?.();
      this._showScannerToast(res.message, 'success');
      if (res.completedMission0) {
        setTimeout(() => {
          if (this.scanner.isOpen) this.closeScanner();
        }, 900);
      } else {
        setTimeout(() => {
          if (this.scanner.isOpen) this.closeScanner();
        }, 850);
      }
    } else {
      audio.playWrongProduct();
      this._showScannerToast(res.message, 'error', res.feedbackDetail || null);
    }
  }

  _openQuizInScanner() {
    const p = this.scanner.activeProduct;
    if (!p) return;
    const targetId = p.instanceId || p.id;
    if (!canAnswerQuizForProduct(targetId)) {
      this._showScannerToast('Con đã trả lời câu hỏi cho hộp này trong nhiệm vụ hiện tại rồi!', 'info');
      return;
    }

    const q = buildQuestionForProduct(targetId);
    if (!q) return;

    $('scanner-side-panel').classList.remove('hidden');
    $('bag-readonly-box').classList.add('hidden');
    $('quiz-box').classList.remove('hidden');
    $('quiz-mission-name').textContent = q.missionTitle;
    $('quiz-question').textContent = q.question;

    const fb = $('quiz-feedback');
    fb.classList.add('hidden');
    fb.innerHTML = '';

    const optsEl = $('quiz-options');
    optsEl.innerHTML = '';

    let resolvedCorrect = false;
    const attemptKey = `${store.run.missionId}:${targetId}`;

    q.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt-btn';
      btn.textContent = opt.text;
      btn.addEventListener('click', () => {
        if (resolvedCorrect || btn.disabled) return;
        const nextAttempt = (this.quizAttempts.get(attemptKey) || 0) + 1;
        const result = submitQuizAnswer(targetId, opt.id, nextAttempt);
        if (!result.ok) {
          this._showScannerToast(result.message, 'info');
          return;
        }

        this._renderEducationalCard(fb, result.feedbackDetail, result.feedback);
        fb.className = `quiz-feedback ${result.isCorrect ? 'ok' : 'err'}`;
        fb.classList.remove('hidden');

        if (result.isCorrect) {
          resolvedCorrect = true;
          this.quizAttempts.delete(attemptKey);
          optsEl.querySelectorAll('button').forEach((b, idx) => {
            b.disabled = true;
            if (q.options[idx].id === result.correctId) b.classList.add('correct');
          });
          audio.playCorrectAnswer();
          this.renderHUD();
          fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

          // Auto-close inspection after short praise feedback (never adds to cart!)
          clearTimeout(this.quizAutoCloseTimer);
          const openedProductId = p.id;
          this.quizAutoCloseTimer = setTimeout(() => {
            if (this.scanner.isOpen && this.scanner.activeProduct?.id === openedProductId) {
              this.closeScanner();
            }
          }, 1350);
        } else {
          // Wrong answer: record attempt, play clear warm warning SFX, highlight card, keep scanner open!
          this.quizAttempts.set(attemptKey, nextAttempt);
          btn.disabled = true;
          btn.classList.add('wrong');
          fb.classList.remove('pulse-shake');
          void fb.offsetWidth;
          fb.classList.add('pulse-shake');
          audio.playWrongAnswer();
          this.renderHUD();
          fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
      optsEl.appendChild(btn);
    });
  }

  openCartModal() {
    audio.playModalOpen();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);
    this._renderCartList();
    $('cart-modal').classList.remove('hidden');
  }

  _renderCartList() {
    $('cart-balance').textContent = store.run.coins;
    $('cart-total').textContent = getCartTotal();
    const list = $('cart-list');
    list.innerHTML = '';

    if (store.run.cart.length === 0) {
      list.innerHTML = '<div class="empty-box">Giỏ hàng chưa có sản phẩm nào. Hãy dùng Nutri Scanner (E) để chọn đồ ăn/uống an toàn nhé!</div>';
      return;
    }

    store.run.cart.forEach((entry) => {
      const p = getResolvedInstance(entry.instanceId || entry.productId, store.run.instances);
      if (!p) return;
      const row = document.createElement('div');
      row.className = `item-row ${entry.rejected ? 'rejected' : ''}`;
      row.innerHTML = `
        <div class="item-row-info">
          <strong>${p.name} (${p.unitLabel}) • ${p.brand}</strong>
          <small>${entry.rejected ? `Đã hoàn ${entry.price} Food Coins • ❌ Bị từ chối: ${entry.rejectReason}` : `HSD: ${formatDateVN(p.expDate)} • ${entry.price} Food Coins`}</small>
        </div>
      `;
      const btnRemove = document.createElement('button');
      btnRemove.className = 'btn btn-danger';
      btnRemove.type = 'button';
      btnRemove.textContent = entry.rejected ? 'Bỏ khỏi giỏ (đã hoàn tiền)' : 'Bỏ ra (+hoàn tiền)';
      btnRemove.addEventListener('click', () => {
        audio.playUiToggle();
        removeFromCart(entry.uid);
        this.world?.syncInstanceVisibility?.();
        this._renderCartList();
      });
      row.appendChild(btnRemove);
      list.appendChild(row);
    });
  }

  openCheckoutModal(customMsg) {
    audio.playModalOpen();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);
    const cashierEl = $('checkout-cashier-msg');
    cashierEl.textContent =
      customMsg || 'Chào con! Để cô kiểm tra từng món trong giỏ hàng và thanh toán bằng Food Coins nhé.';
    cashierEl.className = '';
    this._renderCheckoutList();
    $('checkout-modal').classList.remove('hidden');
  }

  _renderCheckoutList() {
    $('checkout-balance').textContent = store.run.coins;
    $('checkout-total').textContent = getCartTotal();
    const list = $('checkout-list');
    list.innerHTML = '';

    if (store.run.cart.length === 0) {
      list.innerHTML = '<div class="empty-box">Giỏ hàng đang trống. Con hãy thêm sản phẩm an toàn trên kệ nhé!</div>';
      $('btn-checkout-pay').disabled = true;
      return;
    }
    $('btn-checkout-pay').disabled = false;

    store.run.cart.forEach((entry) => {
      const p = getResolvedInstance(entry.instanceId || entry.productId, store.run.instances);
      if (!p) return;
      const row = document.createElement('div');
      row.className = `item-row ${entry.rejected ? 'rejected' : ''}`;
      row.innerHTML = `
        <div class="item-row-info">
          <strong>${p.name} (${p.unitLabel}) • ${p.brand}</strong>
          <small>Giá: ${entry.price} Food Coins${entry.rejected ? ` • ⚠️ ${entry.rejectReason} (Đã hoàn tiền)` : ` • HSD: ${formatDateVN(p.expDate)} • Chờ thanh toán`}</small>
        </div>
      `;
      const btnDel = document.createElement('button');
      btnDel.className = 'btn btn-ghost';
      btnDel.type = 'button';
      btnDel.textContent = entry.rejected ? 'Bỏ khỏi giỏ (đã hoàn tiền)' : 'Bỏ khỏi giỏ';
      btnDel.addEventListener('click', () => {
        audio.playUiToggle();
        removeFromCart(entry.uid);
        this.world?.syncInstanceVisibility?.();
        this._renderCheckoutList();
      });
      row.appendChild(btnDel);
      list.appendChild(row);
    });
  }

  _handleCheckoutPay() {
    const res = checkoutCart();
    const cashierEl = $('checkout-cashier-msg');
    if (res.rejectedItems?.length > 0 || !res.ok) {
      audio.playWrongProduct();
      if (res.feedbackDetail) {
        this._renderEducationalCard(cashierEl, res.feedbackDetail, res.message);
        cashierEl.className = 'edu-checkout-card edu-error pulse-shake';
      } else {
        cashierEl.textContent = res.message;
        cashierEl.className = '';
      }
    } else {
      audio.playPurchase();
      if (res.feedbackDetail) {
        this._renderEducationalCard(cashierEl, res.feedbackDetail, res.message);
        cashierEl.className = res.feedbackDetail.kind === 'success' ? 'edu-checkout-card edu-success' : '';
      } else {
        cashierEl.textContent = res.message;
        cashierEl.className = '';
      }
    }
    this._renderCheckoutList();
  }

  openBagModal() {
    audio.playModalOpen();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);
    const list = $('bag-list');
    list.innerHTML = '';

    if (store.run.bag.length === 0) {
      list.innerHTML = '<div class="empty-box">Túi đồ đang trống! Chỉ các sản phẩm an toàn đã thanh toán thành công tại quầy mới vào túi đồ.</div>';
    } else {
      store.run.bag.forEach((entry) => {
        const p = getResolvedInstance(entry, store.run.instances);
        if (!p) return;
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <div class="item-row-info">
            <strong>✅ ${p.name} (${p.unitLabel}) • ${p.brand}</strong>
            <small>${p.categoryLabel} • HSD: ${formatDateVN(p.expDate)} • Đã thanh toán ${p.price} Food Coins</small>
          </div>
        `;
        const btnView = document.createElement('button');
        btnView.className = 'btn btn-secondary';
        btnView.type = 'button';
        btnView.textContent = 'Xem 360°';
        btnView.addEventListener('click', () => {
          $('bag-modal').classList.add('hidden');
          this.openScanner(entry, { readOnly: true });
        });
        row.appendChild(btnView);
        list.appendChild(row);
      });
    }

    $('bag-modal').classList.remove('hidden');
  }

  openHistoryModal() {
    audio.playModalOpen();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);
    const list = $('history-list');
    list.innerHTML = '';

    if (store.run.history.length === 0) {
      list.innerHTML = '<div class="empty-box">Chưa có lịch sử kiểm tra. Hãy xoay sản phẩm 360° trong Nutri Scanner để ghi nhận nhé!</div>';
    } else {
      store.run.history.forEach((entry) => {
        const time = new Date(entry.timestamp).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit'
        });
        const row = document.createElement('div');
        row.className = 'item-row';
        const unitSuffix = entry.unitLabel ? ` (${entry.unitLabel})` : '';
        const expText = entry.expDate ? ` • HSD: ${formatDateVN(entry.expDate)}` : '';
        row.innerHTML = `
          <div class="item-row-info">
            <strong>🔍 ${entry.name}${unitSuffix} (${entry.brand})</strong>
            <small>${time}${expText} • ${getConditionLabel(entry.condition)} • ${entry.expired ? 'Đã hết hạn' : 'Còn hạn dùng'}</small>
          </div>
        `;
        list.appendChild(row);
      });
    }

    $('history-modal').classList.remove('hidden');
  }

  openSummaryModal() {
    claimNutriSeal();
    audio.playNutriSealVictory();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);

    const lvl = getLevelInfo(store.run.exp);
    $('summary-exp').textContent = `${store.run.exp} EXP`;
    $('summary-level').textContent = `Cấp ${lvl.level} • ${lvl.title}`;
    $('summary-coins').textContent = `${store.run.coins} Food Coins`;
    $('summary-bag').textContent = `${store.run.bag.length} sản phẩm`;
    $('summary-inspections').textContent = `${store.run.history.length} lượt`;

    const badgesEl = $('summary-badges');
    badgesEl.innerHTML = '';
    store.run.badges.forEach((bid) => {
      const b = BADGES[bid];
      if (!b) return;
      const chip = document.createElement('span');
      chip.className = 'badge-chip';
      chip.textContent = `${b.icon} ${b.name}`;
      badgesEl.appendChild(chip);
    });

    this._initSealPreview();
    $('summary-modal').classList.remove('hidden');
  }

  _initSealPreview() {
    if (this.sealRenderer) return;
    const canvas = $('seal-canvas');
    this.sealRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.sealRenderer.setSize(210, 210, false);
    this.sealScene = new THREE.Scene();
    this.sealCamera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
    this.sealCamera.position.set(0, 0, 1.55);

    this.sealScene.add(new THREE.HemisphereLight(0xffffff, 0xffe4a0, 1.4));
    const dir = new THREE.DirectionalLight(0xffffff, 2.0);
    dir.position.set(2, 3, 2);
    this.sealScene.add(dir);

    this.sealMesh = createNutriSealMesh();
    this.sealScene.add(this.sealMesh);
  }

  renderSealPreview(delta) {
    if ($('summary-modal').classList.contains('hidden') || !this.sealRenderer) return;
    this.sealMesh.rotation.y += delta * 1.6;
    this.sealRenderer.render(this.sealScene, this.sealCamera);
  }

  openPauseModal() {
    audio.playModalOpen();
    this._closeAllGameplayModals();
    this._setGameplayPaused(true);
    this.renderSettings();
    $('settings-modal').classList.remove('hidden');
  }

  closeModal(id) {
    audio.playModalClose();
    $(id).classList.add('hidden');
    this._setGameplayPaused(false);
  }

  _closeAllGameplayModals() {
    for (const id of [
      'scanner-modal',
      'cart-modal',
      'checkout-modal',
      'bag-modal',
      'history-modal',
      'mission-modal',
      'smart-complete-modal',
      'summary-modal',
      'settings-modal'
    ]) {
      $(id).classList.add('hidden');
    }
    this.scanner.close();
  }

  _setGameplayPaused(paused) {
    this.controller.setEnabled(!paused);
    store.screen = paused ? 'paused' : 'playing';
    if (!paused) {
      this._savePlayerPose();
    }
  }

  _savePlayerPose() {
    store.updateRun((r) => {
      r.playerPos = [
        Number(this.controller.camera.position.x.toFixed(2)),
        0,
        Number(this.controller.camera.position.z.toFixed(2))
      ];
      r.playerYaw = Number(this.controller.yaw.toFixed(3));
    });
  }

  renderHUD() {
    const run = store.run;
    $('hud-coins').textContent = run.coins;
    const lvl = getLevelInfo(run.exp);
    $('hud-level').textContent = `Cấp ${lvl.level} • ${lvl.title}`;
    $('hud-exp-text').textContent =
      run.pendingPenalty > 0 ? `${run.exp} EXP (nợ -${run.pendingPenalty})` : `${run.exp} EXP`;
    $('hud-exp-bar').style.width = `${lvl.progressPct}%`;

    $('hud-cart-count').textContent = run.cart.length;
    $('hud-bag-count').textContent = run.bag.length;
    $('hud-history-count').textContent = run.history.length;

    // Badges
    const bRow = $('hud-badges-row');
    bRow.innerHTML = '';
    run.badges.forEach((bid) => {
      const b = BADGES[bid];
      if (!b) return;
      const chip = document.createElement('span');
      chip.className = 'badge-chip';
      chip.textContent = `${b.icon} ${b.name}`;
      bRow.appendChild(chip);
    });

    // Mission Progress
    const cfg = MISSION_CONFIG[run.missionId] || MISSION_CONFIG.two_milks;
    $('hud-mission-title').textContent = cfg.title;
    $('hud-mission-desc').textContent = cfg.shortDesc;

    const progEl = $('hud-mission-progress');
    const smartList = $('hud-smart-checklist');
    const toggleListBtn = $('btn-toggle-smart-list');

    if (run.missionId === 'two_milks') {
      progEl.textContent = `${run.mission0Inspected.length}/2`;
      smartList.classList.add('hidden');
      toggleListBtn.classList.add('hidden');
    } else if (isDetectiveMission(run.missionId)) {
      const val = run.detectiveProgress[run.missionId] || 0;
      progEl.textContent = `${val}/${cfg.targetCount}`;
      smartList.classList.add('hidden');
      toggleListBtn.classList.add('hidden');
    } else if (run.missionId === 'smart_cart') {
      const boughtCount = run.smartCartTargets.filter((skuId) => hasSkuInBag(run.bag, skuId)).length;
      progEl.textContent = `${boughtCount}/4`;
      toggleListBtn.classList.remove('hidden');
      toggleListBtn.textContent = this.smartListCollapsed ? 'Mở rộng ▼' : 'Thu gọn ▲';
      smartList.classList.toggle('hidden', this.smartListCollapsed);
      smartList.innerHTML = '';
      // Show the 4 specific target product names & icons, NEVER revealing which shelf box is safe!
      run.smartCartTargets.forEach((skuId) => {
        const sku = getProductById(skuId);
        if (!sku) return;
        const done = hasSkuInBag(run.bag, skuId);
        const pill = document.createElement('div');
        pill.className = `smart-item-pill ${done ? 'done' : ''}`;
        pill.textContent = `${done ? '✅' : getProductIcon(sku)} ${sku.name}`;
        smartList.appendChild(pill);
      });
    } else {
      progEl.textContent = run.missionId === 'completed' ? '✅' : '0/1';
      smartList.classList.add('hidden');
      toggleListBtn.classList.add('hidden');
    }
  }

  _syncSettingReadouts() {
    const s = store.settings;
    const pct = (v, def) => `${Math.round((v ?? def) * 100)}%`;
    if ($('val-music-volume')) $('val-music-volume').textContent = pct(s.musicVolume, 0.65);
    if ($('val-ui-volume')) $('val-ui-volume').textContent = pct(s.uiVolume, 0.75);
    if ($('val-gameplay-volume')) $('val-gameplay-volume').textContent = pct(s.gameplayVolume, 0.85);
    if ($('val-feedback-volume')) $('val-feedback-volume').textContent = pct(s.feedbackVolume, 0.95);
    if ($('val-reward-volume')) $('val-reward-volume').textContent = pct(s.rewardVolume, 0.9);
    if ($('val-sensitivity')) $('val-sensitivity').textContent = `${Number(s.sensitivity || 1).toFixed(1)}x`;
  }

  renderSettings() {
    const s = store.settings;
    $('toggle-music').checked = s.musicEnabled;
    $('range-music-volume').value = String(s.musicVolume ?? 0.65);
    $('toggle-sfx').checked = s.sfxEnabled;
    if ($('range-ui-volume')) $('range-ui-volume').value = String(s.uiVolume ?? 0.75);
    if ($('range-gameplay-volume')) $('range-gameplay-volume').value = String(s.gameplayVolume ?? 0.85);
    if ($('range-feedback-volume')) $('range-feedback-volume').value = String(s.feedbackVolume ?? 0.95);
    if ($('range-reward-volume')) $('range-reward-volume').value = String(s.rewardVolume ?? 0.9);
    $('range-sensitivity').value = String(s.sensitivity || 1);
    this._syncSettingReadouts();

    const mBtn = $('btn-hud-music');
    mBtn.textContent = s.musicEnabled ? '🎵' : '🔇';
    mBtn.classList.toggle('muted', !s.musicEnabled);

    const sBtn = $('btn-hud-sfx');
    sBtn.textContent = s.sfxEnabled ? '🔊' : '🔈';
    sBtn.classList.toggle('muted', !s.sfxEnabled);
  }

  updateInteractTarget(target) {
    const crosshair = $('crosshair');
    const prompt = $('interact-prompt');
    const label = $('interact-label');
    const mobileBtn = $('btn-mobile-interact');

    if (!target || store.screen !== 'playing') {
      crosshair.classList.remove('targeted');
      prompt.classList.add('hidden');
      mobileBtn.classList.add('hidden');
      return;
    }

    // Once seal is claimed, pedestal is no longer interactable for pickup
    if (target.type === 'seal' && store.run.sealClaimed) {
      crosshair.classList.remove('targeted');
      prompt.classList.add('hidden');
      mobileBtn.classList.add('hidden');
      return;
    }

    crosshair.classList.add('targeted');
    prompt.classList.remove('hidden');
    if (this.controller.isMobile) mobileBtn.classList.remove('hidden');

    if (target.type === 'product') {
      const p = getResolvedInstance(target.instanceId || target.id, store.run.instances);
      label.textContent = `Kiểm tra: ${p ? `${p.name} (${p.unitLabel})` : 'Sản phẩm'}`;
      mobileBtn.textContent = '🔍 Kiểm tra';
    } else if (target.type === 'checkout') {
      label.textContent = 'Thanh toán với Cô Thu Ngân';
      mobileBtn.textContent = '🧾 Thanh toán';
    } else if (target.type === 'seal') {
      label.textContent =
        store.run.missionId === 'claim_seal'
          ? 'Nhặt Dấu ấn NUTRI!'
          : 'Bục Dấu ấn NUTRI (Hoàn thành nhiệm vụ để mở)';
      mobileBtn.textContent = '🏅 Nhặt Dấu ấn';
    } else if (target.type === 'npc') {
      const names = {
        bibi: 'Trò chuyện với Bibi',
        professor: 'Hỏi Giáo sư Nutri',
        mr_germ: 'Nói chuyện với Mr. Germ'
      };
      label.textContent = names[target.id] || 'Trò chuyện';
      mobileBtn.textContent = '💬 Nói chuyện';
    }
  }
}
