// NutriVerse 5-Bus Web Audio Engine
// BGM: Original seamless instrumental loops (assets/audio/bgm/*.m4a)
// SFX: Curated & MIT-licensed from DevsDaddy/Unity-UI-Audio-Collection (assets/audio/sfx/*)

const AUDIO_MANIFEST = {
  bgm: {
    menu: './assets/audio/bgm/bgm_menu.m4a',
    school: './assets/audio/bgm/bgm_school.m4a'
  },
  sfx: {
    ui_click_1: './assets/audio/sfx/ui_click_1.m4a',
    ui_click_2: './assets/audio/sfx/ui_click_2.m4a',
    ui_modal_open: './assets/audio/sfx/ui_modal_open.m4a',
    ui_modal_close: './assets/audio/sfx/ui_modal_close.m4a',
    game_scanner_open: './assets/audio/sfx/game_scanner_open.m4a',
    game_npc_talk: './assets/audio/sfx/game_npc_talk.m4a',
    game_add_cart_1: './assets/audio/sfx/game_add_cart_1.m4a',
    game_add_cart_2: './assets/audio/sfx/game_add_cart_2.m4a',
    game_collect: './assets/audio/sfx/game_collect.mp3',
    feedback_correct: './assets/audio/sfx/feedback_correct.mp3',
    feedback_wrong_quiz: './assets/audio/sfx/feedback_wrong_quiz.m4a',
    feedback_wrong_product: './assets/audio/sfx/feedback_wrong_product.m4a',
    reward_coin: './assets/audio/sfx/reward_coin.m4a',
    reward_purchase: './assets/audio/sfx/reward_purchase.m4a',
    reward_exp: './assets/audio/sfx/reward_exp.m4a',
    reward_badge: './assets/audio/sfx/reward_badge.m4a',
    reward_mission: './assets/audio/sfx/reward_mission.m4a',
    reward_seal_fanfare: './assets/audio/sfx/reward_seal_fanfare.m4a',
    reward_seal_confetti: './assets/audio/sfx/reward_seal_confetti.m4a'
  }
};

// Headroom multiplier per bus so hierarchy stays balanced:
// BGM stays softer than interactive UI/Gameplay; Feedback & Rewards cut through clearly.
const BUS_HEADROOM = {
  music: 0.72,
  ui: 0.62,
  gameplay: 0.78,
  feedback: 0.98,
  reward: 0.92
};

function clamp01(v, fallback = 0.7) {
  const num = Number(v);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

function perceptualGain(sliderVal, headroom) {
  const v = clamp01(sliderVal, 0);
  if (v <= 0.001) return 0;
  // Quadratic curve feels linear on volume sliders
  return v * v * headroom;
}

class GameAudioSystem {
  constructor() {
    this.ctx = null;
    this.masterLimiter = null;

    // 5 logical audio buses + dedicated MusicDuck sub-bus
    this.buses = {
      music: null,
      musicDuck: null,
      ui: null,
      gameplay: null,
      feedback: null,
      reward: null
    };

    this.volumes = {
      music: 0.65,
      ui: 0.75,
      gameplay: 0.85,
      feedback: 0.95,
      reward: 0.9
    };

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.desiredTrack = 'menu';

    // Asset cache
    this.rawCache = new Map();
    this.rawInflight = new Map();
    this.buffers = new Map();
    this.decodeInflight = new Map();
    this.preloadStarted = false;

    // BGM playback state (never overlaps duplicate tracks)
    this.currentBgm = null; // { track, source, gain }
    this.fadingBgm = []; // old sources currently ramping down
    this.bgmTransitionToken = 0;
    this.bgmStarting = false;

    // Ducking state
    this.timedDuckUntil = 0;
    this.timedDuckLevel = 1.0;
    this.timedDuckTimer = null;
    this.dialogueDuckActive = false;

    // Anti-spam cooldowns & concurrency limits
    this.lastPlayedAt = new Map();
    this.activeFeedbackVoice = null;
    this.clickToggle = 0;
    this.cartToggle = 0;
    this.noiseBuffer = null;

    // Diagnostic log (last 30 audio events for QA verification)
    this.eventLog = [];

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => this._handleVisibilityChange());
    }
  }

  _handleVisibilityChange() {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildGraphIfNeeded() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;

    this.ctx = new AC();

    // Master safety compressor/limiter prevents clipping when sounds stack
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -3.0;
    limiter.knee.value = 6.0;
    limiter.ratio.value = 8.0;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;
    limiter.connect(this.ctx.destination);
    this.masterLimiter = limiter;

    const musicBus = this.ctx.createGain();
    const musicDuckBus = this.ctx.createGain();
    musicBus.connect(musicDuckBus);
    musicDuckBus.connect(limiter);

    const uiBus = this.ctx.createGain();
    const gameplayBus = this.ctx.createGain();
    const feedbackBus = this.ctx.createGain();
    const rewardBus = this.ctx.createGain();

    uiBus.connect(limiter);
    gameplayBus.connect(limiter);
    feedbackBus.connect(limiter);
    rewardBus.connect(limiter);

    this.buses = {
      music: musicBus,
      musicDuck: musicDuckBus,
      ui: uiBus,
      gameplay: gameplayBus,
      feedback: feedbackBus,
      reward: rewardBus
    };

    // Short filtered noise buffer for subtle footstep texture
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = nb.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    this.noiseBuffer = nb;

    this._syncAllBusGains(true);
    this._applyDuckGain(true);
    return true;
  }

  _unlockContextOnly() {
    if (!this._buildGraphIfNeeded()) return null;
    if (this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    this.preloadAll();
    return this.ctx;
  }

  ensureContext() {
    const ctx = this._unlockContextOnly();
    if (!ctx) return null;
    if (this.musicEnabled && !this.currentBgm && !this.bgmStarting) {
      this.startMusic(this.desiredTrack);
    }
    return ctx;
  }

  preloadAll() {
    if (this.preloadStarted) {
      if (this.ctx) {
        this._decodeCachedManifest();
      }
      return;
    }
    this.preloadStarted = true;

    const entries = [
      ...Object.entries(AUDIO_MANIFEST.sfx).map(([k, url]) => [`sfx:${k}`, url]),
      ...Object.entries(AUDIO_MANIFEST.bgm).map(([k, url]) => [`bgm:${k}`, url])
    ];

    entries.forEach(([cacheKey, url]) => {
      this._fetchRaw(cacheKey, url).then((ab) => {
        if (ab && this.ctx) {
          this._decodeKey(cacheKey, url);
        }
      });
    });
  }

  _decodeCachedManifest() {
    Object.entries(AUDIO_MANIFEST.sfx).forEach(([k, url]) => {
      this._decodeKey(`sfx:${k}`, url);
    });
    Object.entries(AUDIO_MANIFEST.bgm).forEach(([k, url]) => {
      this._decodeKey(`bgm:${k}`, url);
    });
  }

  _fetchRaw(cacheKey, url) {
    if (this.rawCache.has(cacheKey)) {
      return Promise.resolve(this.rawCache.get(cacheKey));
    }
    if (this.rawInflight.has(cacheKey)) {
      return this.rawInflight.get(cacheKey);
    }
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        return res.arrayBuffer();
      })
      .then((ab) => {
        this.rawCache.set(cacheKey, ab);
        this.rawInflight.delete(cacheKey);
        return ab;
      })
      .catch((err) => {
        console.warn('[NutriVerse Audio] Failed to fetch:', url, err);
        this.rawInflight.delete(cacheKey);
        return null;
      });
    this.rawInflight.set(cacheKey, p);
    return p;
  }

  async _decodeKey(cacheKey, url) {
    if (this.buffers.has(cacheKey)) return this.buffers.get(cacheKey);
    if (this.decodeInflight.has(cacheKey)) return this.decodeInflight.get(cacheKey);
    if (!this.ctx) return null;

    const task = (async () => {
      const raw = await this._fetchRaw(cacheKey, url);
      if (!raw || !this.ctx) return null;
      try {
        // Slice creates a detached copy because decodeAudioData detaches the ArrayBuffer
        const decoded = await this.ctx.decodeAudioData(raw.slice(0));
        this.buffers.set(cacheKey, decoded);
        const totalExpected = Object.keys(AUDIO_MANIFEST.sfx).length + Object.keys(AUDIO_MANIFEST.bgm).length;
        if (this.buffers.size === totalExpected && !this._loggedAllDecoded) {
          this._loggedAllDecoded = true;
          console.info(`[NutriVerse Audio] All ${this.buffers.size}/${totalExpected} audio buffers decoded.`);
        }
        return decoded;
      } catch (err) {
        console.warn('[NutriVerse Audio] Decode failed:', cacheKey, err);
        return null;
      } finally {
        this.decodeInflight.delete(cacheKey);
      }
    })();

    this.decodeInflight.set(cacheKey, task);
    return task;
  }

  _recordEvent(event, bus, detail = '') {
    this.eventLog.push({
      t: Date.now(),
      event,
      bus,
      detail
    });
    if (this.eventLog.length > 30) {
      this.eventLog.shift();
    }
  }

  _syncBusGain(busName, immediate = false) {
    const node = this.buses[busName];
    if (!node || !this.ctx) return;

    const enabled = busName === 'music' ? this.musicEnabled : this.sfxEnabled;
    const headroom = BUS_HEADROOM[busName] ?? 0.8;
    const target = enabled ? perceptualGain(this.volumes[busName], headroom) : 0;

    const now = this.ctx.currentTime;
    if (immediate) {
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(target, now);
    } else {
      node.gain.setTargetAtTime(target, now, 0.035);
    }
  }

  _syncAllBusGains(immediate = false) {
    ['music', 'ui', 'gameplay', 'feedback', 'reward'].forEach((b) => {
      this._syncBusGain(b, immediate);
    });
  }

  applySettings(settings = {}) {
    if ('musicEnabled' in settings) this.musicEnabled = Boolean(settings.musicEnabled);
    if ('sfxEnabled' in settings) this.sfxEnabled = Boolean(settings.sfxEnabled);
    if ('musicVolume' in settings) this.volumes.music = clamp01(settings.musicVolume, 0.65);
    if ('uiVolume' in settings) this.volumes.ui = clamp01(settings.uiVolume, 0.75);
    if ('gameplayVolume' in settings) this.volumes.gameplay = clamp01(settings.gameplayVolume, 0.85);
    if ('feedbackVolume' in settings) this.volumes.feedback = clamp01(settings.feedbackVolume, 0.95);
    if ('rewardVolume' in settings) this.volumes.reward = clamp01(settings.rewardVolume, 0.9);
    this._syncAllBusGains(false);
  }

  setBusVolume(busName, value) {
    if (!(busName in this.volumes)) return;
    this.volumes[busName] = clamp01(value, this.volumes[busName]);
    this._syncBusGain(busName, false);
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    this._syncBusGain('music', false);
    if (this.musicEnabled && this.ctx) {
      if (!this.currentBgm) {
        this.startMusic(this.desiredTrack);
      }
    } else if (!this.musicEnabled) {
      this.stopMusic();
    }
  }

  setMusicVolume(vol) {
    this.setBusVolume('music', vol);
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    ['ui', 'gameplay', 'feedback', 'reward'].forEach((b) => this._syncBusGain(b, false));
  }

  setMusicTrack(track) {
    const normalized = track === 'school' ? 'school' : 'menu';
    if (this.desiredTrack === normalized && this.currentBgm?.track === normalized) {
      return;
    }
    this.desiredTrack = normalized;
    if (this.musicEnabled && this.ctx) {
      this.startMusic(normalized);
    }
  }

  async startMusic(track = this.desiredTrack) {
    const normalized = track === 'school' ? 'school' : 'menu';
    this.desiredTrack = normalized;
    if (!this.musicEnabled) return;

    const ctx = this._unlockContextOnly();
    if (!ctx) return;

    if (this.currentBgm?.track === normalized) {
      return;
    }

    const token = ++this.bgmTransitionToken;
    this.bgmStarting = true;
    try {
      const url = AUDIO_MANIFEST.bgm[normalized];
      const buffer = await this._decodeKey(`bgm:${normalized}`, url);

      // Abort if another track switch or mute occurred while decoding
      if (!buffer || !this.musicEnabled || this.bgmTransitionToken !== token || this.desiredTrack !== normalized) {
        return;
      }
      if (this.currentBgm?.track === normalized) {
        return;
      }

      const now = this.ctx.currentTime;
      const fadeSec = 0.75;

      // Smoothly fade out any existing BGM source so tracks NEVER overlap chaotically
      if (this.currentBgm) {
        const prev = this.currentBgm;
        this.currentBgm = null;
        this._fadeOutBgmEntry(prev, fadeSec);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const entryGain = this.ctx.createGain();
      entryGain.gain.setValueAtTime(0.0001, now);
      entryGain.gain.linearRampToValueAtTime(1.0, now + fadeSec);

      src.connect(entryGain);
      entryGain.connect(this.buses.music);
      src.start(now);

      this.currentBgm = {
        track: normalized,
        source: src,
        gain: entryGain
      };

      src.onended = () => {
        if (this.currentBgm?.source === src) {
          this.currentBgm = null;
        }
      };

      this._recordEvent('bgmStart', 'music', normalized);
      console.info(`[NutriVerse Audio] BGM playing track="${normalized}"`, {
        busGains: Object.fromEntries(
          Object.entries(this.buses).map(([k, n]) => [k, n ? Number(n.gain.value.toFixed(3)) : null])
        )
      });
    } finally {
      if (this.bgmTransitionToken === token) {
        this.bgmStarting = false;
      }
    }
  }

  _fadeOutBgmEntry(entry, fadeSec = 0.5) {
    if (!entry || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      entry.gain.gain.cancelScheduledValues(now);
      entry.gain.gain.setValueAtTime(entry.gain.gain.value || 1.0, now);
      entry.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      entry.source.stop(now + fadeSec + 0.05);
    } catch {
      // ignore if already stopped
    }
  }

  stopMusic() {
    this.bgmTransitionToken += 1;
    if (this.currentBgm) {
      const prev = this.currentBgm;
      this.currentBgm = null;
      this._fadeOutBgmEntry(prev, 0.25);
    }
  }

  // Smooth music ducking (targets musicDuck sub-bus so user slider stays untouched)
  _applyDuckGain(immediate = false) {
    if (!this.ctx || !this.buses.musicDuck) return;
    const now = performance.now();
    const timedActive = now < this.timedDuckUntil;
    let target = 1.0;
    if (this.dialogueDuckActive) target = Math.min(target, 0.52);
    if (timedActive) target = Math.min(target, this.timedDuckLevel);

    const t = this.ctx.currentTime;
    if (immediate) {
      this.buses.musicDuck.gain.setValueAtTime(target, t);
    } else {
      const tau = target < this.buses.musicDuck.gain.value ? 0.04 : 0.24;
      this.buses.musicDuck.gain.setTargetAtTime(target, t, tau);
    }
  }

  duckMusicFor(durationMs = 1600, level = 0.38) {
    if (!this.ctx) return;
    this.timedDuckUntil = Math.max(this.timedDuckUntil, performance.now() + durationMs);
    this.timedDuckLevel = Math.min(this.timedDuckLevel, clamp01(level, 0.38));
    this._applyDuckGain(false);

    clearTimeout(this.timedDuckTimer);
    this.timedDuckTimer = setTimeout(() => {
      if (performance.now() >= this.timedDuckUntil - 20) {
        this.timedDuckLevel = 1.0;
      }
      this._applyDuckGain(false);
    }, Math.max(80, this.timedDuckUntil - performance.now() + 25));
  }

  setDialogueDuck(active) {
    this.dialogueDuckActive = Boolean(active);
    this._applyDuckGain(false);
  }

  _canPlay(cooldownKey, cooldownMs) {
    if (!this.sfxEnabled) return false;
    const now = performance.now();
    const prev = this.lastPlayedAt.get(cooldownKey) || 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayedAt.set(cooldownKey, now);
    return true;
  }

  async _playClip(
    sfxKey,
    busName,
    { gain = 1.0, rate = 1.0, jitterRate = 0, delaySec = 0, stopActiveFeedback = false, trackAsFeedback = false } = {}
  ) {
    if (!this.sfxEnabled) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;

    const url = AUDIO_MANIFEST.sfx[sfxKey];
    if (!url) return null;

    let buffer = this.buffers.get(`sfx:${sfxKey}`);
    if (!buffer) {
      buffer = await this._decodeKey(`sfx:${sfxKey}`, url);
    }
    if (!buffer || !this.sfxEnabled || !this.ctx) return null;

    if (stopActiveFeedback && this.activeFeedbackVoice) {
      try {
        this.activeFeedbackVoice.stop();
      } catch {
        // ignore
      }
      this.activeFeedbackVoice = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const pitchOffset = jitterRate > 0 ? (Math.random() * 2 - 1) * jitterRate : 0;
    src.playbackRate.value = Math.max(0.65, Math.min(1.45, rate + pitchOffset));

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.value = Math.max(0, gain);

    const bus = this.buses[busName] || this.buses.ui;
    src.connect(voiceGain);
    voiceGain.connect(bus);

    const startAt = this.ctx.currentTime + Math.max(0, delaySec);
    src.start(startAt);

    if (trackAsFeedback) {
      this.activeFeedbackVoice = src;
      src.onended = () => {
        if (this.activeFeedbackVoice === src) {
          this.activeFeedbackVoice = null;
        }
      };
    }

    return src;
  }

  // ==================== UI Bus ====================
  playClick() {
    if (!this._canPlay('ui_click', 45)) return;
    this.clickToggle = (this.clickToggle + 1) % 2;
    const key = this.clickToggle === 0 ? 'ui_click_1' : 'ui_click_2';
    this._recordEvent('playClick', 'ui', key);
    this._playClip(key, 'ui', { gain: 0.72, jitterRate: 0.04 });
  }

  playUiToggle() {
    this.playClick();
  }

  playModalOpen() {
    if (!this._canPlay('ui_modal_open', 85)) return;
    this._recordEvent('playModalOpen', 'ui', 'ui_modal_open');
    this._playClip('ui_modal_open', 'ui', { gain: 0.76, jitterRate: 0.03 });
  }

  playModalClose() {
    if (!this._canPlay('ui_modal_close', 85)) return;
    this._recordEvent('playModalClose', 'ui', 'ui_modal_close');
    this._playClip('ui_modal_close', 'ui', { gain: 0.68, jitterRate: 0.03 });
  }

  // ==================== Gameplay Bus ====================
  playOpenScanner() {
    if (!this._canPlay('game_scanner_open', 120)) return;
    this._recordEvent('playOpenScanner', 'gameplay', 'game_scanner_open');
    this._playClip('game_scanner_open', 'gameplay', { gain: 0.85 });
  }

  playInteract() {
    if (!this._canPlay('game_npc_talk', 140)) return;
    this._recordEvent('playInteract', 'gameplay', 'game_npc_talk');
    this._playClip('game_npc_talk', 'gameplay', { gain: 0.82, jitterRate: 0.04 });
  }

  playAddToCart() {
    if (!this._canPlay('game_add_cart', 100)) return;
    this.cartToggle = (this.cartToggle + 1) % 2;
    const key = this.cartToggle === 0 ? 'game_add_cart_1' : 'game_add_cart_2';
    this._recordEvent('playAddToCart', 'gameplay', key);
    this._playClip(key, 'gameplay', { gain: 0.9, jitterRate: 0.04 });
  }

  playCollect() {
    if (!this._canPlay('game_collect', 180)) return;
    this._recordEvent('playCollect', 'gameplay', 'game_collect');
    this._playClip('game_collect', 'gameplay', { gain: 0.86 });
  }

  playFootstep() {
    if (!this._canPlay('game_footstep', 150)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.buses.gameplay) return;

    // Gentle wooden canteen floor step (subtle, organic, low volume)
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    const baseHz = 118 + Math.random() * 24;
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);
    og.gain.setValueAtTime(0.085, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(og);
    og.connect(this.buses.gameplay);
    osc.start(now);
    osc.stop(now + 0.07);

    if (this.noiseBuffer) {
      const ns = ctx.createBufferSource();
      ns.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640 + Math.random() * 140;
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.04, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      ns.connect(bp);
      bp.connect(ng);
      ng.connect(this.buses.gameplay);
      ns.start(now);
    }
  }

  // ==================== Feedback Bus (Right / Wrong) ====================
  playCorrectAnswer() {
    if (!this._canPlay('feedback_correct', 160)) return;
    this._recordEvent('playCorrectAnswer', 'feedback', 'feedback_correct');
    this.duckMusicFor(1100, 0.55);
    this._playClip('feedback_correct', 'feedback', {
      gain: 0.96,
      stopActiveFeedback: true,
      trackAsFeedback: true
    });
  }

  playCorrect() {
    this.playCorrectAnswer();
  }

  playWrongAnswer() {
    // Anti-spam cooldown (650ms) + single active error voice prevents overlapping spam clicks
    if (!this._canPlay('feedback_wrong_quiz', 650)) return;
    this._recordEvent('playWrongAnswer', 'feedback', 'feedback_wrong_quiz');
    this.duckMusicFor(1800, 0.34);
    this._playClip('feedback_wrong_quiz', 'feedback', {
      gain: 1.08,
      stopActiveFeedback: true,
      trackAsFeedback: true
    });
  }

  playWrongProduct() {
    if (!this._canPlay('feedback_wrong_product', 450)) return;
    this._recordEvent('playWrongProduct', 'feedback', 'feedback_wrong_product');
    this.duckMusicFor(1150, 0.45);
    this._playClip('feedback_wrong_product', 'feedback', {
      gain: 0.94,
      stopActiveFeedback: true,
      trackAsFeedback: true
    });
  }

  playWrong() {
    this.playWrongProduct();
  }

  // ==================== Reward Bus ====================
  playPurchase() {
    if (!this._canPlay('reward_purchase', 240)) return;
    this._recordEvent('playPurchase', 'reward', 'reward_purchase+reward_coin');
    this.duckMusicFor(1600, 0.48);
    this._playClip('reward_purchase', 'reward', { gain: 0.94 });
    this._playClip('reward_coin', 'reward', { gain: 0.72, delaySec: 0.09 });
  }

  playReward() {
    if (!this._canPlay('reward_exp', 200)) return;
    this._recordEvent('playReward', 'reward', 'reward_exp');
    this._playClip('reward_exp', 'reward', { gain: 0.88 });
  }

  playExp() {
    this.playReward();
  }

  playBadgeReward() {
    if (!this._canPlay('reward_badge', 250)) return;
    this._recordEvent('playBadgeReward', 'reward', 'reward_badge');
    this.duckMusicFor(1500, 0.46);
    this._playClip('reward_badge', 'reward', { gain: 0.96 });
  }

  playMissionComplete() {
    if (!this._canPlay('reward_mission', 320)) return;
    this._recordEvent('playMissionComplete', 'reward', 'reward_mission');
    this.duckMusicFor(1800, 0.4);
    this._playClip('reward_mission', 'reward', { gain: 0.98 });
  }

  playNutriSealVictory() {
    if (!this._canPlay('reward_seal', 500)) return;
    this._recordEvent('playNutriSealVictory', 'reward', 'reward_seal_fanfare+confetti');
    this.duckMusicFor(2600, 0.28);
    this._playClip('reward_seal_fanfare', 'reward', { gain: 1.0 });
    this._playClip('reward_seal_confetti', 'reward', { gain: 0.85, delaySec: 0.16 });
  }

  getDebugState() {
    const busGains = {};
    Object.entries(this.buses).forEach(([k, node]) => {
      busGains[k] = node ? Number(node.gain.value.toFixed(4)) : null;
    });
    return {
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled,
      desiredTrack: this.desiredTrack,
      activeBgmTrack: this.currentBgm?.track || null,
      volumes: { ...this.volumes },
      busGains,
      decodedCount: this.buffers.size,
      expectedCount: Object.keys(AUDIO_MANIFEST.sfx).length + Object.keys(AUDIO_MANIFEST.bgm).length,
      decodedKeys: Array.from(this.buffers.keys()).sort(),
      dialogueDuckActive: this.dialogueDuckActive,
      recentEvents: this.eventLog.slice(-15)
    };
  }
}

export const audio = new GameAudioSystem();
