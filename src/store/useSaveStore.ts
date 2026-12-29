import { create } from 'zustand';
import {
  EventRecord,
  GameSettings,
  SaveData,
  clearSave,
  createDefaultSave,
  loadSave,
  migrateSaveData,
  persistSave
} from '../db/indexedDb';
import {
  VehicleCustomizations,
  VehicleId,
  VehicleUpgrades,
  getUpgradeCost,
  getVehicleSpec
} from '../game/config/vehicles';
import { ACHIEVEMENTS } from '../game/config/achievements';

export function xpForLevel(level: number): number {
  return 500 + (level - 1) * 350;
}

interface SaveStoreState extends SaveData {
  loaded: boolean;
  lastSavedAt: number | null;
  hydrate: () => Promise<void>;
  saveNow: () => Promise<boolean>;
  resetAllProgress: () => Promise<void>;
  exportJson: () => string;
  importJson: (json: string) => Promise<{ ok: boolean; error?: string }>;
  selectVehicle: (id: VehicleId) => void;
  buyVehicle: (id: VehicleId) => boolean;
  updateCustomization: (id: VehicleId, patch: Partial<VehicleCustomizations>) => void;
  upgradePart: (id: VehicleId, part: keyof VehicleUpgrades) => boolean;
  updateSettings: (patch: Partial<GameSettings>) => void;
  addRewards: (credits: number, xp: number) => { leveledUp: boolean; newLevel: number };
  recordEventResult: (eventId: string, result: {
    timeSec?: number;
    driftScore?: number;
    position?: number;
    medal?: 'bronze' | 'silver' | 'gold';
  }) => void;
  unlockAchievement: (id: string) => boolean;
  markCollectible: (id: string) => boolean;
  claimDailyChallenge: (id: string, credits: number, xp: number) => boolean;
  syncDriveTelemetry: (deltaKm: number, topSpeedKmh: number, driftPts: number) => void;
  saveLastPosition: (x: number, y: number, z: number, yaw: number) => void;
  setPlayerName: (name: string) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function extractSaveData(s: SaveStoreState): SaveData {
  return {
    version: s.version,
    updatedAt: Date.now(),
    playerName: s.playerName,
    credits: s.credits,
    xp: s.xp,
    level: s.level,
    selectedVehicle: s.selectedVehicle,
    ownedVehicles: s.ownedVehicles,
    customizations: s.customizations,
    upgrades: s.upgrades,
    records: s.records,
    achievements: s.achievements,
    collectiblesFound: s.collectiblesFound,
    totalDistanceKm: s.totalDistanceKm,
    totalDriftPoints: s.totalDriftPoints,
    highestSpeedKmh: s.highestSpeedKmh,
    racesCompleted: s.racesCompleted,
    totalUpgradesInstalled: s.totalUpgradesInstalled,
    dailyDate: s.dailyDate,
    dailyDistanceKm: s.dailyDistanceKm,
    dailyDriftPoints: s.dailyDriftPoints,
    dailyTopSpeedKmh: s.dailyTopSpeedKmh,
    dailyClaimed: s.dailyClaimed,
    lastPosition: s.lastPosition,
    settings: s.settings
  };
}

function scheduleAutoSave(get: () => SaveStoreState) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const data = extractSaveData(get());
    void persistSave(data).then((ok) => {
      if (ok) get().saveLastPosition(data.lastPosition.x, data.lastPosition.y, data.lastPosition.z, data.lastPosition.yaw);
    });
  }, 600);
}

const medalRank = { bronze: 1, silver: 2, gold: 3 };

export const useSaveStore = create<SaveStoreState>((set, get) => ({
  ...createDefaultSave(),
  loaded: false,
  lastSavedAt: null,

  hydrate: async () => {
    const data = await loadSave();
    set({ ...data, loaded: true, lastSavedAt: data.updatedAt });
  },

  saveNow: async () => {
    const data = extractSaveData(get());
    const ok = await persistSave(data);
    if (ok) set({ lastSavedAt: data.updatedAt });
    return ok;
  },

  resetAllProgress: async () => {
    await clearSave();
    const fresh = createDefaultSave();
    await persistSave(fresh);
    set({ ...fresh, loaded: true, lastSavedAt: fresh.updatedAt });
  },

  exportJson: () => JSON.stringify(extractSaveData(get()), null, 2),

  importJson: async (json: string) => {
    try {
      const parsed = JSON.parse(json);
      const migrated = migrateSaveData(parsed);
      await persistSave(migrated);
      set({ ...migrated, loaded: true, lastSavedAt: migrated.updatedAt });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid save file' };
    }
  },

  selectVehicle: (id) => {
    if (!get().ownedVehicles.includes(id)) return;
    set({ selectedVehicle: id });
    scheduleAutoSave(get);
  },

  buyVehicle: (id) => {
    const spec = getVehicleSpec(id);
    const s = get();
    if (s.ownedVehicles.includes(id)) {
      set({ selectedVehicle: id });
      scheduleAutoSave(get);
      return true;
    }
    if (s.credits < spec.price) return false;
    set({
      credits: s.credits - spec.price,
      ownedVehicles: [...s.ownedVehicles, id],
      selectedVehicle: id
    });
    if (get().ownedVehicles.length >= 2) {
      get().unlockAchievement('collector');
    }
    void get().saveNow();
    return true;
  },

  updateCustomization: (id, patch) => {
    set((s) => ({
      customizations: {
        ...s.customizations,
        [id]: { ...s.customizations[id], ...patch }
      }
    }));
    scheduleAutoSave(get);
  },

  upgradePart: (id, part) => {
    const s = get();
    const current = s.upgrades[id][part];
    if (current >= 5) return false;
    const cost = getUpgradeCost(part, current);
    if (s.credits < cost) return false;
    const nextCount = s.totalUpgradesInstalled + 1;
    set({
      credits: s.credits - cost,
      totalUpgradesInstalled: nextCount,
      upgrades: {
        ...s.upgrades,
        [id]: { ...s.upgrades[id], [part]: current + 1 }
      }
    });
    if (nextCount >= 3) get().unlockAchievement('tuner');
    void get().saveNow();
    return true;
  },

  updateSettings: (patch) => {
    set((s) => ({
      settings: {
        ...s.settings,
        ...patch,
        keybinds: patch.keybinds ? { ...s.settings.keybinds, ...patch.keybinds } : s.settings.keybinds
      }
    }));
    scheduleAutoSave(get);
  },

  addRewards: (credits, xp) => {
    let curLevel = get().level;
    let curXp = get().xp + Math.max(0, Math.round(xp));
    let leveledUp = false;
    while (curXp >= xpForLevel(curLevel)) {
      curXp -= xpForLevel(curLevel);
      curLevel += 1;
      leveledUp = true;
    }
    set((s) => ({
      credits: s.credits + Math.max(0, Math.round(credits)),
      xp: curXp,
      level: curLevel
    }));
    void get().saveNow();
    return { leveledUp, newLevel: curLevel };
  },

  recordEventResult: (eventId, result) => {
    set((s) => {
      const prev: EventRecord = s.records[eventId] ?? { completions: 0 };
      const bestTimeSec =
        result.timeSec !== undefined
          ? prev.bestTimeSec === undefined
            ? result.timeSec
            : Math.min(prev.bestTimeSec, result.timeSec)
          : prev.bestTimeSec;
      const bestDriftScore =
        result.driftScore !== undefined
          ? prev.bestDriftScore === undefined
            ? result.driftScore
            : Math.max(prev.bestDriftScore, result.driftScore)
          : prev.bestDriftScore;
      const bestPosition =
        result.position !== undefined
          ? prev.bestPosition === undefined
            ? result.position
            : Math.min(prev.bestPosition, result.position)
          : prev.bestPosition;
      const medal =
        result.medal && (!prev.medal || medalRank[result.medal] > medalRank[prev.medal])
          ? result.medal
          : prev.medal;
      return {
        racesCompleted: s.racesCompleted + 1,
        records: {
          ...s.records,
          [eventId]: { bestTimeSec, bestDriftScore, bestPosition, medal, completions: prev.completions + 1 }
        }
      };
    });
    void get().saveNow();
  },

  unlockAchievement: (id) => {
    const s = get();
    if (s.achievements.includes(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    set({
      achievements: [...s.achievements, id],
      credits: s.credits + def.rewardCredits
    });
    void get().saveNow();
    return true;
  },

  markCollectible: (id) => {
    const s = get();
    if (s.collectiblesFound.includes(id)) return false;
    const next = [...s.collectiblesFound, id];
    set({
      collectiblesFound: next,
      credits: s.credits + 1500
    });
    if (next.length >= 5) get().unlockAchievement('explorer');
    void get().saveNow();
    return true;
  },

  claimDailyChallenge: (id, credits, xp) => {
    const s = get();
    if (s.dailyClaimed.includes(id)) return false;
    set({ dailyClaimed: [...s.dailyClaimed, id] });
    get().addRewards(credits, xp);
    return true;
  },

  syncDriveTelemetry: (deltaKm, topSpeedKmh, driftPts) => {
    const s = get();
    const nextTop = Math.max(s.highestSpeedKmh, topSpeedKmh);
    const nextDailyTop = Math.max(s.dailyTopSpeedKmh, topSpeedKmh);
    set({
      totalDistanceKm: s.totalDistanceKm + deltaKm,
      dailyDistanceKm: s.dailyDistanceKm + deltaKm,
      highestSpeedKmh: nextTop,
      dailyTopSpeedKmh: nextDailyTop,
      totalDriftPoints: s.totalDriftPoints + driftPts,
      dailyDriftPoints: s.dailyDriftPoints + driftPts
    });
    if (nextTop >= 200) get().unlockAchievement('speed_200');
    if (nextTop >= 280) get().unlockAchievement('speed_280');
    if (!s.achievements.includes('first_drive') && deltaKm > 0.01) {
      get().unlockAchievement('first_drive');
    }
    scheduleAutoSave(get);
  },

  saveLastPosition: (x, y, z, yaw) => {
    set({ lastPosition: { x, y, z, yaw } });
  },

  setPlayerName: (name) => {
    set({ playerName: name.trim().slice(0, 20) || 'Driver' });
    scheduleAutoSave(get);
  }
}));
