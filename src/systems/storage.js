import { createDefaultSettings, createInitialRunState, store } from './state.js';

const SAVE_KEY = 'nutriverse_school_save_v1';
const SAVE_BAK_KEY = 'nutriverse_school_save_v1_bak';
const SETTINGS_KEY = 'nutriverse_settings_v1';
const ACTIVE_TAB_KEY = 'nutriverse_active_tab_v1';
const TAB_ID = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export function claimActiveTab() {
  try {
    localStorage.setItem(ACTIVE_TAB_KEY, TAB_ID);
  } catch {
    // Ignore storage errors
  }
}

export function isActiveTab() {
  try {
    const owner = localStorage.getItem(ACTIVE_TAB_KEY);
    return !owner || owner === TAB_ID;
  } catch {
    return true;
  }
}

export function hasSavedSchoolRun() {
  const data = loadSchoolRun();
  return Boolean(data);
}

export function saveSchoolRun({ background = false } = {}) {
  try {
    if (background && !isActiveTab()) {
      return false;
    }
    claimActiveTab();
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev) {
      localStorage.setItem(SAVE_BAK_KEY, prev);
    }
    const payload = JSON.stringify({
      ...store.run,
      savedAt: Date.now()
    });
    localStorage.setItem(SAVE_KEY, payload);
    return true;
  } catch (err) {
    console.warn('Không thể lưu tiến trình:', err);
    return false;
  }
}

export function loadSchoolRun() {
  for (const key of [SAVE_KEY, SAVE_BAK_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && (parsed.version === 1 || parsed.version === 2) && parsed.missionId) {
        return parsed;
      }
    } catch {
      // Fallback to backup
    }
  }
  return null;
}

export function resetSchoolRun() {
  claimActiveTab();
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(SAVE_BAK_KEY);
  } catch {
    // Ignore storage errors
  }
  const fresh = createInitialRunState();
  store.setRunState(fresh);
  return fresh;
}

export function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(store.settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return createDefaultSettings();
    const parsed = JSON.parse(raw);
    return {
      ...createDefaultSettings(),
      ...parsed
    };
  } catch {
    return createDefaultSettings();
  }
}
