export type GameModeId = 'freeroam' | 'circuit' | 'sprint' | 'timetrial' | 'drift' | 'school';
export type DifficultyId = 'easy' | 'medium' | 'hard';
export type WeatherId = 'clear' | 'cloudy' | 'rain' | 'fog' | 'storm';

export interface RaceEvent {
  id: string;
  title: string;
  mode: Exclude<GameModeId, 'freeroam'>;
  regionLabel: string;
  description: string;
  laps: number;
  aiCount: number;
  rewardCredits: number;
  rewardXp: number;
  goldTarget: number;   // seconds (or drift points for drift mode)
  silverTarget: number;
  bronzeTarget: number;
  timeOfDay: number;    // 0..24
  weather: WeatherId;
  routeId: 'main_loop' | 'coastal_sprint' | 'circuit' | 'drift_plaza' | 'school_course';
  requiredLevel: number;
}

export const RACE_EVENTS: RaceEvent[] = [
  {
    id: 'circuit_solis',
    title: 'Solis Bay Circuit',
    mode: 'circuit',
    regionLabel: 'Marina & Downtown',
    description: 'Two high-speed laps around the waterfront ring road against three rivals.',
    laps: 2,
    aiCount: 3,
    rewardCredits: 6500,
    rewardXp: 420,
    goldTarget: 82,
    silverTarget: 96,
    bronzeTarget: 118,
    timeOfDay: 16.8,
    weather: 'clear',
    routeId: 'main_loop',
    requiredLevel: 1
  },
  {
    id: 'sprint_horizon',
    title: 'Sunset Coastal Sprint',
    mode: 'sprint',
    regionLabel: 'Coast → Mountain Ridge',
    description: 'Point-to-point charge from the harbor straight across the arch bridge and up the ridge.',
    laps: 1,
    aiCount: 3,
    rewardCredits: 7200,
    rewardXp: 460,
    goldTarget: 46,
    silverTarget: 55,
    bronzeTarget: 68,
    timeOfDay: 18.6,
    weather: 'clear',
    routeId: 'coastal_sprint',
    requiredLevel: 1
  },
  {
    id: 'tt_midnight',
    title: 'Midnight Rain Time Trial',
    mode: 'timetrial',
    regionLabel: 'Neon Ring Highway',
    description: 'Solo run against the clock on rain-slicked asphalt under city streetlights.',
    laps: 1,
    aiCount: 0,
    rewardCredits: 5800,
    rewardXp: 380,
    goldTarget: 48,
    silverTarget: 58,
    bronzeTarget: 72,
    timeOfDay: 21.5,
    weather: 'rain',
    routeId: 'main_loop',
    requiredLevel: 1
  },
  {
    id: 'drift_apex',
    title: 'Valley Drift Challenge',
    mode: 'drift',
    regionLabel: 'Industrial Ring & Plaza',
    description: 'Hold clean slip angles for 75 seconds to stack combo multipliers and smash the gold score.',
    laps: 1,
    aiCount: 0,
    rewardCredits: 6000,
    rewardXp: 400,
    goldTarget: 8500,
    silverTarget: 5000,
    bronzeTarget: 2500,
    timeOfDay: 17.5,
    weather: 'cloudy',
    routeId: 'drift_plaza',
    requiredLevel: 1
  },
  {
    id: 'school_precision',
    title: 'Driving School: Apex & Park',
    mode: 'school',
    regionLabel: 'Solis Proving Grounds',
    description: 'Thread the slalom gates smoothly and stop cleanly inside the illuminated parking bay.',
    laps: 1,
    aiCount: 0,
    rewardCredits: 4200,
    rewardXp: 320,
    goldTarget: 34,
    silverTarget: 46,
    bronzeTarget: 65,
    timeOfDay: 10.2,
    weather: 'clear',
    routeId: 'school_course',
    requiredLevel: 1
  },
  {
    id: 'circuit_storm',
    title: 'Monsoon Grand Prix',
    mode: 'circuit',
    regionLabel: 'Solis Valley Full Loop',
    description: 'Heavy fog and rain test braking points across a fierce 3-lap championship heat.',
    laps: 3,
    aiCount: 3,
    rewardCredits: 12000,
    rewardXp: 780,
    goldTarget: 128,
    silverTarget: 148,
    bronzeTarget: 175,
    timeOfDay: 19.6,
    weather: 'storm',
    routeId: 'main_loop',
    requiredLevel: 2
  }
];

export const DIFFICULTY_MULTIPLIERS: Record<DifficultyId, { label: string; aiSpeed: number; rewardMult: number }> = {
  easy: { label: 'Casual', aiSpeed: 0.78, rewardMult: 0.9 },
  medium: { label: 'Pro', aiSpeed: 0.93, rewardMult: 1.0 },
  hard: { label: 'Apex', aiSpeed: 1.06, rewardMult: 1.25 }
};

export function getEventById(id: string): RaceEvent {
  return RACE_EVENTS.find((e) => e.id === id) ?? RACE_EVENTS[0];
}
