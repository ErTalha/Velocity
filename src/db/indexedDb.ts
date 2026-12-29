import {
  DEFAULT_UPGRADES,
  VehicleCustomizations,
  VehicleId,
  VehicleUpgrades,
  getDefaultCustomization
} from '../game/config/vehicles';
import { GraphicsOverrides, GraphicsPresetId } from '../game/config/graphics';
import { DifficultyId } from '../game/config/events';

export const SAVE_VERSION = 1;
const DB_NAME = 'velocity_unlimited_roads_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'primary_profile';
const FALLBACK_KEY = 'velocity_save_fallback_v1';

export type TransmissionMode = 'auto' | 'manual';
export type ControlScheme = 'buttons' | 'wheel';

export interface KeyBindings {
  accelerate: string[];
  brake: string[];
  left: string[];
  right: string[];
  handbrake: string[];
  nitro: string[];
  shiftUp: string[];
  shiftDown: string[];
  camera: string[];
  recover: string[];
  map: string[];
  pause: string[];
}

export const DEFAULT_KEYBINDS: KeyBindings = {
  accelerate: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
  nitro: ['ShiftLeft', 'ShiftRight'],
  shiftUp: ['KeyE'],
  shiftDown: ['KeyQ'],
  camera: ['KeyC'],
  recover: ['KeyR'],
  map: ['KeyM'],
  pause: ['Escape']
};

export interface GameSettings {
  graphicsPreset: GraphicsPresetId;
  graphicsOverrides: GraphicsOverrides;
  fov: number;
  cameraShake: boolean;
  showFps: boolean;
  transmission: TransmissionMode;
  difficulty: DifficultyId;
  unitSystem: 'kmh' | 'mph';
  // Audio
  masterVolume: number;
  engineVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  musicVolume: number;
  muted: boolean;
  // Mobile Controls
  controlScheme: ControlScheme;
  touchOpacity: number;
  touchScale: number;
  steerSensitivity: number;
  tiltSteering: boolean;
  autoAccelerate: boolean;
  // Desktop Keybinds
  keybinds: KeyBindings;
}

export interface EventRecord {
  bestTimeSec?: number;
  bestDriftScore?: number;
  bestPosition?: number;
  medal?: 'bronze' | 'silver' | 'gold';
  completions: number;
}

export interface SaveData {
  version: number;
  updatedAt: number;
  playerName: string;
  credits: number;
  xp: number;
  level: number;
  selectedVehicle: VehicleId;
  ownedVehicles: VehicleId[];
  customizations: Record<VehicleId, VehicleCustomizations>;
  upgrades: Record<VehicleId, VehicleUpgrades>;
  records: Record<string, EventRecord>;
  achievements: string[];
  collectiblesFound: string[];
  totalDistanceKm: number;
  totalDriftPoints: number;
  highestSpeedKmh: number;
  racesCompleted: number;
  totalUpgradesInstalled: number;
  dailyDate: string;
  dailyDistanceKm: number;
  dailyDriftPoints: number;
  dailyTopSpeedKmh: number;
  dailyClaimed: string[];
  lastPosition: { x: number; y: number; z: number; yaw: number };
  settings: GameSettings;
}

export function createDefaultSave(): SaveData {
  const today = new Date().toISOString().slice(0, 10);
  return {
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    playerName: 'Driver',
    credits: 18000,
    xp: 0,
    level: 1,
    selectedVehicle: 'veloce_rgt',
    ownedVehicles: ['veloce_rgt'],
    customizations: {
      veloce_rgt: getDefaultCustomization('veloce_rgt'),
      solis_apex: getDefaultCustomization('solis_apex'),
      atlas_dune: getDefaultCustomization('atlas_dune')
    },
    upgrades: {
      veloce_rgt: { ...DEFAULT_UPGRADES },
      solis_apex: { ...DEFAULT_UPGRADES },
      atlas_dune: { ...DEFAULT_UPGRADES }
    },
    records: {},
    achievements: [],
    collectiblesFound: [],
    totalDistanceKm: 0,
    totalDriftPoints: 0,
    highestSpeedKmh: 0,
    racesCompleted: 0,
    totalUpgradesInstalled: 0,
    dailyDate: today,
    dailyDistanceKm: 0,
    dailyDriftPoints: 0,
    dailyTopSpeedKmh: 0,
    dailyClaimed: [],
    lastPosition: { x: -16, y: 0.28, z: 118, yaw: Math.PI / 2 },
    settings: {
      graphicsPreset: 'auto',
      graphicsOverrides: {},
      fov: 66,
      cameraShake: true,
      showFps: false,
      transmission: 'auto',
      difficulty: 'medium',
      unitSystem: 'kmh',
      masterVolume: 0.75,
      engineVolume: 0.65,
      sfxVolume: 0.75,
      ambienceVolume: 0.45,
      musicVolume: 0.25,
      muted: false,
      controlScheme: 'buttons',
      touchOpacity: 0.85,
      touchScale: 1.0,
      steerSensitivity: 1.0,
      tiltSteering: false,
      autoAccelerate: false,
      keybinds: { ...DEFAULT_KEYBINDS }
    }
  };
}

export function migrateSaveData(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<SaveData>;

  const mergedCustomizations: Record<VehicleId, VehicleCustomizations> = {
    veloce_rgt: { ...base.customizations.veloce_rgt, ...(src.customizations?.veloce_rgt ?? {}) },
    solis_apex: { ...base.customizations.solis_apex, ...(src.customizations?.solis_apex ?? {}) },
    atlas_dune: { ...base.customizations.atlas_dune, ...(src.customizations?.atlas_dune ?? {}) }
  };

  const mergedUpgrades: Record<VehicleId, VehicleUpgrades> = {
    veloce_rgt: { ...base.upgrades.veloce_rgt, ...(src.upgrades?.veloce_rgt ?? {}) },
    solis_apex: { ...base.upgrades.solis_apex, ...(src.upgrades?.solis_apex ?? {}) },
    atlas_dune: { ...base.upgrades.atlas_dune, ...(src.upgrades?.atlas_dune ?? {}) }
  };

  const mergedSettings: GameSettings = {
    ...base.settings,
    ...(src.settings ?? {}),
    keybinds: {
      ...DEFAULT_KEYBINDS,
      ...(src.settings?.keybinds ?? {})
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const sameDay = src.dailyDate === today;

  return {
    ...base,
    ...src,
    version: SAVE_VERSION,
    updatedAt: Date.now(),
    ownedVehicles: Array.isArray(src.ownedVehicles) && src.ownedVehicles.length > 0
      ? Array.from(new Set(src.ownedVehicles as VehicleId[]))
      : ['veloce_rgt'],
    customizations: mergedCustomizations,
    upgrades: mergedUpgrades,
    records: src.records && typeof src.records === 'object' ? src.records : {},
    achievements: Array.isArray(src.achievements) ? src.achievements : [],
    collectiblesFound: Array.isArray(src.collectiblesFound) ? src.collectiblesFound : [],
    dailyDate: today,
    dailyDistanceKm: sameDay ? Number(src.dailyDistanceKm || 0) : 0,
    dailyDriftPoints: sameDay ? Number(src.dailyDriftPoints || 0) : 0,
    dailyTopSpeedKmh: sameDay ? Number(src.dailyTopSpeedKmh || 0) : 0,
    dailyClaimed: sameDay && Array.isArray(src.dailyClaimed) ? src.dailyClaimed : [],
    settings: mergedSettings
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSave(): Promise<SaveData> {
  try {
    const db = await openDB();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SAVE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (data) return migrateSaveData(data);
  } catch {
    // Fallback to localStorage if IndexedDB blocked (private browsing, etc.)
  }

  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) return migrateSaveData(JSON.parse(raw));
  } catch {
    // ignore
  }
  return createDefaultSave();
}

export async function persistSave(data: SaveData): Promise<boolean> {
  const payload: SaveData = { ...data, version: SAVE_VERSION, updatedAt: Date.now() };
  let ok = false;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, SAVE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    ok = true;
  } catch {
    ok = false;
  }

  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
    ok = true;
  } catch {
    // ignore quota error
  }
  return ok;
}

export async function clearSave(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SAVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // ignore
  }
}
