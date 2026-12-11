import { BADGES, LEVELS } from '../config.js';
import { store } from './state.js';
import { saveSchoolRun, saveSettings } from './storage.js';

export function getLevelInfo(exp) {
  let current = LEVELS[0];
  let next = LEVELS[1] || null;

  for (let i = 0; i < LEVELS.length; i++) {
    if (exp >= LEVELS[i].minExp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }

  const prevMin = current.minExp;
  const nextMin = next ? next.minExp : current.minExp + 60;
  const pct = next
    ? Math.min(100, Math.max(0, ((exp - prevMin) / (nextMin - prevMin)) * 100))
    : 100;

  return {
    level: current.level,
    title: current.title,
    exp,
    nextMinExp: next ? next.minExp : null,
    progressPct: Math.round(pct)
  };
}

export function awardExp(awardKey, amount) {
  if (amount <= 0) return { awarded: false, netGain: 0 };
  if (store.run.awardedKeys.includes(awardKey)) {
    return { awarded: false, netGain: 0 };
  }

  let netGain = 0;
  let absorbedByPenalty = 0;

  store.updateRun((run) => {
    run.awardedKeys.push(awardKey);
    if (run.pendingPenalty > 0) {
      absorbedByPenalty = Math.min(run.pendingPenalty, amount);
      run.pendingPenalty -= absorbedByPenalty;
      netGain = amount - absorbedByPenalty;
    } else {
      netGain = amount;
    }
    run.exp += netGain;
  });

  saveSchoolRun();
  store.emit('expChanged', { exp: store.run.exp, netGain, absorbedByPenalty });
  return { awarded: true, netGain, absorbedByPenalty };
}

export function applyPenalty(penaltyKey, amount) {
  if (amount <= 0) return { applied: false };
  if (store.run.awardedKeys.includes(penaltyKey)) {
    return { applied: false };
  }

  let deducted = 0;
  let pendingAdded = 0;

  store.updateRun((run) => {
    run.awardedKeys.push(penaltyKey);
    if (run.exp >= amount) {
      deducted = amount;
      run.exp -= amount;
    } else {
      deducted = run.exp;
      pendingAdded = amount - run.exp;
      run.exp = 0;
      run.pendingPenalty += pendingAdded;
    }
  });

  saveSchoolRun();
  store.emit('expChanged', { exp: store.run.exp, deducted, pendingAdded });
  return { applied: true, deducted, pendingAdded };
}

export function awardBadge(badgeId) {
  const badge = BADGES[badgeId];
  if (!badge) return false;

  const badgeKey = `badge_${badgeId}`;
  if (store.run.awardedKeys.includes(badgeKey) || store.run.badges.includes(badgeId)) {
    return false;
  }

  store.updateRun((run) => {
    run.awardedKeys.push(badgeKey);
    run.badges.push(badgeId);
  });

  saveSchoolRun();
  store.emit('badgeAwarded', badge);
  return true;
}

export function recordIndependentBestSummary() {
  const levelInfo = getLevelInfo(store.run.exp);
  store.updateSettings((s) => {
    const prevExp = s.bestSummary?.exp || 0;
    if (store.run.exp >= prevExp) {
      s.bestSummary = {
        exp: store.run.exp,
        level: levelInfo.level,
        badges: [...store.run.badges],
        completedAt: Date.now()
      };
    }
  });
  saveSettings();
}
