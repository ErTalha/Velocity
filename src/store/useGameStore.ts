import { create } from 'zustand';
import { GameModeId, RaceEvent, WeatherId, getEventById } from '../game/config/events';

export type ScreenId = 'menu' | 'playing' | 'garage';
export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'bumper' | 'cinematic' | 'photo';
export type ModalId = null | 'pause' | 'map' | 'settings' | 'career' | 'achievements' | 'howto' | 'credits' | 'results';

export interface RaceResultSummary {
  eventId: string;
  eventTitle: string;
  mode: GameModeId;
  position: number;
  totalRacers: number;
  timeSec: number;
  driftScore: number;
  medal: 'bronze' | 'silver' | 'gold' | null;
  creditsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  isNewBest: boolean;
}

export interface ToastItem {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'info' | 'gold' | 'accent';
}

const CAMERA_ORDER: CameraMode[] = ['chase', 'cockpit', 'hood', 'bumper', 'cinematic', 'photo'];

export const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  cockpit: 'Cockpit',
  hood: 'Hood',
  bumper: 'Bumper',
  cinematic: 'Cinematic',
  photo: 'Photo Free Cam'
};

interface GameStoreState {
  screen: ScreenId;
  activeModal: ModalId;
  mode: GameModeId;
  activeEvent: RaceEvent | null;
  cameraMode: CameraMode;
  weather: WeatherId;
  timeOfDay: number;       // 0..24
  autoTimeCycle: boolean;
  paused: boolean;
  raceCountdown: number;   // 3,2,1,0
  raceResult: RaceResultSummary | null;
  gpsLabel: string | null;
  toasts: ToastItem[];
  photoFilter: 'none' | 'warm' | 'noir' | 'cyber';
  photoExposure: number;
  photoFov: number;
  photoHideHud: boolean;
  garageTab: 'paint' | 'wheels' | 'body' | 'upgrades';
  webglError: string | null;
  autoQualityTier: 'low' | 'medium' | 'high';

  setScreen: (screen: ScreenId) => void;
  setModal: (modal: ModalId) => void;
  startFreeRoam: () => void;
  startEvent: (eventId: string) => void;
  cycleCamera: () => void;
  setCameraMode: (mode: CameraMode) => void;
  setWeather: (weather: WeatherId) => void;
  setTimeOfDay: (hour: number) => void;
  setAutoTimeCycle: (auto: boolean) => void;
  setPaused: (paused: boolean) => void;
  togglePause: () => void;
  setRaceCountdown: (n: number) => void;
  finishRace: (summary: RaceResultSummary) => void;
  setGpsLabel: (label: string | null) => void;
  pushToast: (title: string, subtitle?: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;
  setPhotoFilter: (filter: GameStoreState['photoFilter']) => void;
  setPhotoExposure: (v: number) => void;
  setPhotoFov: (v: number) => void;
  setPhotoHideHud: (v: boolean) => void;
  setGarageTab: (tab: GameStoreState['garageTab']) => void;
  setWebglError: (msg: string | null) => void;
  setAutoQualityTier: (tier: 'low' | 'medium' | 'high') => void;
}

let toastSeq = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'menu',
  activeModal: null,
  mode: 'freeroam',
  activeEvent: null,
  cameraMode: 'chase',
  weather: 'clear',
  timeOfDay: 11.8, // Neutral calibrated natural daytime showcase!
  autoTimeCycle: false,
  paused: false,
  raceCountdown: 0,
  raceResult: null,
  gpsLabel: null,
  toasts: [],
  photoFilter: 'none',
  photoExposure: 1.08,
  photoFov: 48,
  photoHideHud: false,
  garageTab: 'paint',
  webglError: null,
  autoQualityTier: 'medium',

  setScreen: (screen) => set({ screen, activeModal: null, paused: false }),

  setModal: (modal) => {
    const shouldPause = get().screen === 'playing' && modal !== null;
    set({ activeModal: modal, paused: shouldPause });
  },

  startFreeRoam: () => {
    set({
      screen: 'playing',
      activeModal: null,
      mode: 'freeroam',
      activeEvent: null,
      paused: false,
      raceCountdown: 0,
      raceResult: null
    });
  },

  startEvent: (eventId) => {
    const ev = getEventById(eventId);
    set({
      screen: 'playing',
      activeModal: null,
      mode: ev.mode,
      activeEvent: ev,
      weather: ev.weather,
      timeOfDay: ev.timeOfDay,
      autoTimeCycle: false,
      paused: false,
      raceCountdown: 3,
      raceResult: null,
      cameraMode: get().cameraMode === 'photo' ? 'chase' : get().cameraMode
    });
  },

  cycleCamera: () => {
    const cur = get().cameraMode;
    const idx = CAMERA_ORDER.indexOf(cur);
    const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    set({ cameraMode: next });
    get().pushToast(`Camera: ${CAMERA_LABELS[next]}`, undefined, 'info');
  },

  setCameraMode: (cameraMode) => set({ cameraMode }),
  setWeather: (weather) => set({ weather }),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay: ((timeOfDay % 24) + 24) % 24 }),
  setAutoTimeCycle: (autoTimeCycle) => set({ autoTimeCycle }),
  setPaused: (paused) => set({ paused, activeModal: paused ? 'pause' : null }),
  togglePause: () => {
    const s = get();
    if (s.screen !== 'playing') return;
    if (s.activeModal && s.activeModal !== 'pause') {
      set({ activeModal: null, paused: false });
      return;
    }
    const next = !s.paused;
    set({ paused: next, activeModal: next ? 'pause' : null });
  },
  setRaceCountdown: (raceCountdown) => set({ raceCountdown }),
  finishRace: (raceResult) => set({ raceResult, activeModal: 'results', paused: true }),
  setGpsLabel: (gpsLabel) => set({ gpsLabel }),

  pushToast: (title, subtitle, tone = 'info') => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, title, subtitle, tone }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3400);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setPhotoFilter: (photoFilter) => set({ photoFilter }),
  setPhotoExposure: (photoExposure) => set({ photoExposure }),
  setPhotoFov: (photoFov) => set({ photoFov }),
  setPhotoHideHud: (photoHideHud) => set({ photoHideHud }),
  setGarageTab: (garageTab) => set({ garageTab }),
  setWebglError: (webglError) => set({ webglError }),
  setAutoQualityTier: (autoQualityTier) => set({ autoQualityTier })
}));
