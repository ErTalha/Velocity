export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
  icon: 'trophy' | 'flame' | 'zap' | 'compass' | 'wrench' | 'star' | 'car' | 'award';
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_drive',
    title: 'Ignition',
    description: 'Take your first car onto the roads of Solis Valley.',
    rewardCredits: 1000,
    icon: 'car'
  },
  {
    id: 'speed_200',
    title: 'Breaking Two Hundred',
    description: 'Reach 200 km/h on any road or highway.',
    rewardCredits: 2500,
    icon: 'zap'
  },
  {
    id: 'speed_280',
    title: 'Hyper Velocity',
    description: 'Push past 280 km/h with boost or pure power.',
    rewardCredits: 5000,
    icon: 'flame'
  },
  {
    id: 'first_win',
    title: 'Checkered Flag',
    description: 'Finish 1st in a Circuit or Sprint race.',
    rewardCredits: 3500,
    icon: 'trophy'
  },
  {
    id: 'drift_master',
    title: 'Sideways Artist',
    description: 'Earn 5,000+ points in a Drift Challenge.',
    rewardCredits: 3000,
    icon: 'star'
  },
  {
    id: 'tuner',
    title: 'Grease & Telemetry',
    description: 'Install 3 performance upgrades in the Garage.',
    rewardCredits: 2000,
    icon: 'wrench'
  },
  {
    id: 'collector',
    title: 'Collector',
    description: 'Own at least 2 vehicles in your garage.',
    rewardCredits: 4000,
    icon: 'award'
  },
  {
    id: 'explorer',
    title: 'Road Scholar',
    description: 'Collect 5 Solis Valley energy beacons in Free Roam.',
    rewardCredits: 4500,
    icon: 'compass'
  }
];

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardCredits: number;
  rewardXp: number;
  metric: 'distance_km' | 'drift_pts' | 'top_speed' | 'races_done';
}

export function getDailyChallenges(): DailyChallenge[] {
  const dayKey = new Date().toISOString().slice(0, 10);
  const seed = dayKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return [
    {
      id: `daily_dist_${dayKey}`,
      title: 'Horizon Cruiser',
      description: `Drive ${3 + (seed % 3)} km across Solis Valley today.`,
      goal: 3 + (seed % 3),
      rewardCredits: 2500,
      rewardXp: 200,
      metric: 'distance_km'
    },
    {
      id: `daily_drift_${dayKey}`,
      title: 'Smoke Signal',
      description: `Accumulate ${1500 + (seed % 3) * 1000} drift points.`,
      goal: 1500 + (seed % 3) * 1000,
      rewardCredits: 3000,
      rewardXp: 240,
      metric: 'drift_pts'
    },
    {
      id: `daily_speed_${dayKey}`,
      title: 'Redline Check',
      description: `Hit ${180 + (seed % 4) * 20} km/h anywhere on the map.`,
      goal: 180 + (seed % 4) * 20,
      rewardCredits: 2800,
      rewardXp: 220,
      metric: 'top_speed'
    }
  ];
}
