# ARCHITECTURE — VELOCITY: Unlimited Roads

## High-Level Design Principles

1. **Decoupled Simulation from React State**: Vehicle physics, Rapier collision stepping, traffic AI, race checkpoints, skid marks, and particle pools execute imperatively inside `requestAnimationFrame` (`useFrame`) using plain TypeScript structures and refs. Zustand stores hold coarse UI/progression state and throttled HUD snapshots (via mutable telemetry ref + lightweight subscribers) so React never re-renders at 60 Hz for physics math.
2. **4-Wheel Raycast Suspension & Hybrid Physics**: Each drivable vehicle executes on a fixed-timestep (60 Hz accumulator, clamped `dt <= 0.05`) with previous/current pose render interpolation. Four independent raycast wheel probes sample exact road/terrain heights, drive spring-damper vertical physics and ballistic airtime landings, compute torque-curve powertrain forces through a 6-speed gearbox with rev limiter, aero drag/downforce, Pacejka-lite lateral slip forces, and dynamic longitudinal weight transfer, coupled with **Rapier 3D** (`@dimforge/rapier3d-compat`) rotated-OBB building colliders, boulder colliders, bridge rail constraints, and `castWorldRay()` occlusion queries.
3. **Single Source of Truth for Roads & Terrain**: `src/game/world/worldData.ts` defines the interconnected Catmull-Rom road network (Main Loop Highway, Cross-town Boulevard, North-South Avenue with coplanar bridge approach anchor, Off-Road Dirt Trail), `24m` spatial hash grid (`ROAD_GRID`), shared `ROAD_Y_OFFSETS`, terrain height/normal functions `getTerrainHeight(x, z)` / `getTerrainSurfaceAndNormal(x, z)`, and surface query `getDriveSurface(x, z)`. The 3D meshes, guardrail openings, collision barriers, minimap canvas, GPS waypoint guidance, traffic lanes, and vehicle wheel probes all read from this exact mathematical model.
4. **Offline-First Zero-CDN PWA**: All textures (asphalt, grass, dirt, sand, city windows, carbon fiber, sky noise, road markings) are procedurally generated onto offscreen `<canvas>` textures at runtime. All audio is synthesized via the Web Audio API. App icons (`192x192`, `512x512`, `maskable-512`) are generated into `public/icons/` so Workbox precaches 100% of the application shell.

## Directory Structure

```text
c:\Projects\VELOCITY\
├── public/
│   ├── icons/                # Original PNG app icons (192, 512, maskable, apple-touch)
│   └── favicon.svg           # Original vector emblem
├── src/
│   ├── main.tsx              # App bootstrap + PWA registration hooks
│   ├── index.css             # Tailwind CSS, safe-area utilities, touch-action locks
│   ├── App.tsx               # Top-level screen router (Menu, Playing, Garage, Map, Settings)
│   ├── game/
│   │   ├── config/
│   │   │   ├── vehicles.ts   # Original vehicle catalog, stats, upgrade curves
│   │   │   ├── graphics.ts   # Battery Saver / Low / Medium / High / Ultra / Auto presets
│   │   │   ├── events.ts     # Career, Circuit, Sprint, Time Trial, Drift, Driving School events
│   │   │   └── achievements.ts # Achievements & deterministic daily challenge generator
│   │   ├── world/
│   │   │   ├── worldData.ts  # Road splines, terrain heightfield, landmarks, surface queries
│   │   │   ├── proceduralTextures.ts # Canvas-based PBR-style maps (asphalt, grass, facade, dirt)
│   │   │   ├── chunkManager.ts # Distance-based chunk visibility & LOD helper
│   │   │   └── WorldScene.tsx # R3F world renderer (terrain, roads, bridge, tunnel, city, nature)
│   │   ├── physics/
│   │   │   ├── RapierWorld.ts # @dimforge/rapier3d-compat world & static collider builder
│   │   │   └── vehiclePhysics.ts # Fixed-timestep hybrid arcade-sim dynamics
│   │   ├── vehicles/
│   │   │   ├── VehicleMesh.tsx # Original procedural 3D chassis (Coupe, Supercar, Off-Road SUV)
│   │   │   ├── PlayerVehicle.tsx # Player controller, physics stepper, headlights, particles
│   │   │   └── TrafficAndAI.tsx # Lane-following traffic + AI race opponents
│   │   ├── camera/
│   │   │   └── CameraRig.tsx # Chase, Cockpit, Hood, Bumper, Cinematic, Free/Photo modes
│   │   ├── effects/
│   │   │   ├── Atmosphere.tsx # Dynamic sky dome, sun/moon, lights, rain, fog, clouds
│   │   │   └── Particles.tsx # Pooled tire smoke, dirt dust, nitro flames, skid marks
│   │   ├── audio/
│   │   │   └── AudioEngine.ts # Procedural Web Audio synthesizer
│   │   └── GameCanvas.tsx    # Top-level R3F Canvas, error boundary, WebGL fallback, FPS tracker
│   ├── store/
│   │   ├── useGameStore.ts   # Active mode, race state, weather/time, camera, UI modal state
│   │   ├── useSaveStore.ts   # Credits, XP, garage builds, upgrades, records, settings
│   │   └── telemetry.ts      # Mutable high-frequency telemetry ref (speed, rpm, gear, pos, drift)
│   ├── db/
│   │   └── indexedDb.ts      # Versioned IndexedDB persistence, migration, export/import
│   ├── pwa/
│   │   └── usePWA.ts         # beforeinstallprompt, updatefound, online/offline state
│   └── components/
│       ├── MainMenu.tsx      # Cinematic 3D showcase menu
│       ├── HUD.tsx           # Adaptive mobile/desktop HUD, minimap, tach, race counters
│       ├── TouchControls.tsx # Multi-touch steering, pedals, handbrake, nitro, tilt option
│       ├── GarageView.tsx    # Interactive 3D turntable garage, visuals & performance upgrades
│       ├── WorldMapModal.tsx # Interactive SVG/Canvas world map, GPS waypoint, fast travel
│       ├── PauseMenu.tsx     # Pause, weather/time quick-switch, recovery, exit
│       ├── RaceResults.tsx   # Podium, rewards, XP bar, medal, restart/next
│       ├── SettingsModal.tsx # Graphics presets, audio mixer, controls, keybinds, save tools
│       ├── CareerModal.tsx   # Event browser, progression, daily challenges
│       ├── AchievementsModal.tsx # Unlocked badges & stats
│       ├── HowToPlayModal.tsx # Controls & tips
│       └── PWABanner.tsx     # Install button, iOS instructions, offline badge, update prompt
```

## Runtime Data Flow

1. **Input Layer** (`src/game/input.ts`): Merges keyboard bindings, simultaneous multi-touch pointer events (`pointerId` tracking), optional DeviceOrientation tilt steering, and standard Gamepad API axes/buttons into a single normalized `ControlInput` struct.
2. **Fixed-Timestep Simulation** (`PlayerVehicle.tsx`): Accumulates delta time, executes `stepVehiclePhysics()` with current `ControlInput`, vehicle spec + installed upgrades, surface grip, and rain wetness factor, then queries `RapierWorld.resolveCollision()` for solid contacts.
3. **Telemetry Bridge** (`telemetry.ts`): Writes speed, RPM, gear, drift angle/score, nitro, heading, and `(x, y, z)` coordinates to a plain module-level object. The HUD canvas/gauges and minimap read it via `requestAnimationFrame` at ~30–60 Hz directly on DOM refs/canvas without triggering React reconciler overhead.
4. **Persistence Layer** (`indexedDb.ts`): Debounced auto-save stores the versioned save payload inside IndexedDB (`velocity_db`, object store `saves`). Migrations upgrade older schemas cleanly without wiping progress.

## Graphics Scalability

| Preset | Pixel Ratio | Shadows | Particles | Rain Count | View Distance | Post / Bloom |
|---|---|---|---|---|---|---|
| Battery Saver | 0.75 | Off | Low | 120 | Short | Off |
| Low | 1.0 | Off | Low | 200 | Medium | Off |
| Medium | 1.0–1.25 | Basic | Medium | 450 | High | Off |
| High | 1.5 | Soft PCF | High | 800 | Full | Emissive glow |
| Ultra | 2.0 | Soft PCF | Max | 1200 | Full | Emissive + extra detail |
| Auto | Dynamic | Adapts to FPS | Adapts | Adapts | Adapts | Adapts |

## Security, Privacy & Offline Strategy

- No external analytics, ads, trackers, or paid API calls.
- Workbox (`vite-plugin-pwa`) uses `registerType: 'prompt'` so updates never unexpectedly reload an active race or corrupt IndexedDB state.
- Export/Import uses validated JSON blobs downloaded locally by the user.
