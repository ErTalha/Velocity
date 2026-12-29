# VELOCITY: Unlimited Roads

**PROJECT VELOCITY** is an original, responsive, offline-capable 3D open-world driving and racing Progressive Web App (PWA) built with React, TypeScript, Three.js, React Three Fiber, Drei, Rapier physics, Zustand, Tailwind CSS, IndexedDB, Web Audio API, and Workbox.

Inspired by the freedom of open-world exploration, arcade-simulation hybrid physics, and accessible mobile-first racing, VELOCITY runs directly in modern browsers and installs as a standalone PWA on smartphones, tablets, and desktops with zero paid APIs, no mandatory accounts, and no external CDN dependencies at runtime.

## Key Features (Implemented)

- **Seamless 3D Open-World Region ("Solis Valley & Coast")**: Interconnected coastal highway, mountain switchbacks, modern downtown skyline, desert basin, pine forests, tunnel & arch bridge, racing circuit, off-road dirt trail, petrol stations, garage bay, parking lot, and scenic viewpoints.
- **Chunked World Streaming & Instancing**: Static scenery, trees, streetlights, rocks, and buildings use instanced rendering and distance culling for smooth frame rates across mobile and desktop.
- **Arcade-Sim Hybrid Vehicle Physics (Rapier-Backed)**: Fixed-timestep simulation with weight transfer, suspension spring/damper visuals, surface-dependent traction (asphalt, dirt, sand, grass, wet road), drifting with slip-angle scoring, handbrake, automatic/manual gearbox, reverse, nitro boost, vehicle recovery, and Rapier 3D collision detection against buildings, barriers, pillars, and props.
- **3 Original Playable Vehicles**:
  1. **Veloce R-GT** (Sports Coupe) — balanced cornering & crisp drift
  2. **Solis Apex** (Supercar) — blistering top speed & rapid aero acceleration
  3. **Atlas Dune X** (Off-Road SUV) — rugged suspension & superior dirt/sand traction
- **Playable Game Modes**:
  - **Free Roam** — open exploration with live time-of-day & weather controls
  - **Circuit Race** — 3-lap race against AI opponents with lap/position tracking
  - **Sprint Race** — point-to-point canyon-to-coast sprint against AI
  - **Time Trial** — beat bronze/silver/gold target times with local personal bests
  - **Drift Challenge** — chain controlled drifts for score & combo multipliers
  - **Driving School** — interactive checkpoint & parking precision challenge
- **Intelligent Traffic & AI Racers**: Lane-following traffic vehicles that maintain distance, stop for obstacles, and traverse the main road loop; skill-tiered AI racers following racing splines with adjustable difficulty.
- **Dynamic Atmosphere**: Smooth day-night cycle, sunrise/sunset golden lighting, Clear / Cloudy / Rain / Fog weather presets, wet-road sheen, raindrops & dust particles, vehicle headlights, brake lights, glowing streetlights, tire smoke, and skid marks.
- **Multi-Perspective Camera System**: Chase, Cockpit, Hood, Bumper, Cinematic orbit, and Free/Photo mode with smooth damping, speed-reactive FOV, and subtle impact/boost camera shake.
- **Interactive 3D Garage & Customization**: Orbitable turntable showcase with paint color, wheel style, window tint, spoiler, suspension height, underglow, and functional upgrades (Engine, Transmission, Brakes, Tires, Suspension, Nitro) with before/after stats.
- **Progression & IndexedDB Persistence**: Credits, XP, player levels, vehicle unlocks, achievements, daily local challenges, personal records, auto-save, manual save, JSON export/import, versioned migration, and confirmed reset.
- **Procedural Web Audio Engine**: RPM-reactive engine synthesis, gear-shift transients, tire screech/drift noise, wind rush, rain ambience, nitro whoosh, collision thud, and UI clicks with independent volume sliders.
- **Responsive Mobile-First Controls & HUD**: Works from 320px width upward. Multi-touch pedals, steering buttons/wheel option, handbrake, nitro, tilt-steering opt-in, desktop WASD/Arrow/Space/Shift/C/R/M/Esc + gamepad support.
- **Installable Offline PWA**: Valid manifest, procedurally generated 192/512/maskable icons, Workbox precaching, offline indicator, install prompt UI, iOS Add-to-Home-Screen guide, and safe update banner.

## Quick Start

```bash
npm install
npm run dev
```

Build and preview the production PWA (with Service Worker & offline caching active):

```bash
npm run build
npm run preview
```

## Controls

| Action | Desktop | Mobile |
|---|---|---|
| Steer | `A`/`D` or `←`/`→` | Left/Right buttons or wheel |
| Accelerate | `W` or `↑` | Gas pedal |
| Brake / Reverse | `S` or `↓` | Brake pedal |
| Handbrake | `Space` | HB button |
| Nitro Boost | `Shift` | N2O button |
| Shift Up / Down (Manual) | `E` / `Q` | Gear tap buttons |
| Switch Camera | `C` | Cam icon |
| Recover Vehicle | `R` | Recover icon |
| World Map | `M` | Map icon |
| Pause | `Esc` | Pause icon |

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, simulation loop, world spline math, and PWA strategy
- [ROADMAP.md](./ROADMAP.md) — Phased development plan and expansion milestones
- [PROGRESS.md](./PROGRESS.md) — Current milestone completion log
- [TESTING.md](./TESTING.md) — Automated and manual verification matrix (desktop vs physical mobile)
- [CHANGELOG.md](./CHANGELOG.md) — Release and milestone notes

## License

Original procedural assets and code created for Project Velocity. No copyrighted car brands, logos, or external paid assets are used.
