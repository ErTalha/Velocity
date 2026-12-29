# ROADMAP — VELOCITY: Unlimited Roads

## Phase 1 — Playable Foundation (Complete in Current Build)
- [x] Project setup (Vite, React, TypeScript, Tailwind CSS, Three.js, R3F, Drei, Rapier, Zustand)
- [x] Responsive UI shell (320px–1440px+, safe-area insets, portrait/landscape support)
- [x] Procedural 3D terrain & interconnected road network (Solis Valley & Coast)
- [x] Drivable original 3D vehicle with fixed-timestep arcade-sim physics & Rapier collisions
- [x] Multi-perspective camera system (Chase, Cockpit, Hood, Bumper, Cinematic, Free/Photo)
- [x] Desktop keyboard, gamepad, and multi-touch mobile controls
- [x] PWA manifest, original icons, service worker, offline shell

## Phase 2 — Driving Experience
- [x] Surface-dependent traction (asphalt, dirt, sand, grass, wet road)
- [x] Drifting physics, handbrake, weight transfer, suspension bounce, nitro boost
- [x] 3 original playable vehicles across distinct classes (Coupe, Supercar, Off-Road SUV)
- [x] Autonomous lane-following traffic AI
- [x] Dynamic day-night cycle & weather (Clear, Cloudy, Rain, Fog)
- [x] Procedural Web Audio engine (RPM synthesis, shifts, tires, wind, rain, nitro)

## Phase 3 — Racing & Modes
- [x] Circuit Race (3 laps vs AI opponents)
- [x] Sprint Race (point-to-point vs AI opponents)
- [x] Time Trial (medals & local personal bests)
- [x] Drift Challenge (slip-angle multiplier scoring)
- [x] Driving School (precision checkpoint & parking challenge)
- [x] Race results, rewards, credits, and XP progression

## Phase 4 — Progression & Garage
- [x] Interactive 3D Garage with orbitable turntable
- [x] Visual customization (paint, wheels, window tint, spoiler, ride height, underglow, plate)
- [x] Functional performance upgrades (engine, transmission, brakes, tires, suspension, nitro) with before/after stats
- [x] Career progression, achievements, local daily challenges, collectibles
- [x] IndexedDB persistence with auto-save, manual save, export/import, version migration, reset confirmation

## Phase 5 — Open-World Expansion (Planned Future Extensions)
- [ ] Additional selectable regions (Alpine Peaks, Neon Archipelago, Redrock Canyon)
- [ ] Additional vehicle classes (Hatchback, Sedan, Hypercar, Heavy Truck)
- [ ] Endless Highway procedural infinite road generator mode
- [ ] Ghost replay recording & playback for Time Trials
- [ ] Custom race route creator & shareable JSON route codes

## Phase 6 — Production Polish & Physical Device QA
- [ ] Automated build, bundle optimization, and headless browser matrix (320px–1440px)
- [ ] Offline reload verification on production build
- [ ] Physical iOS Safari & Android Chrome testing (multi-touch feel, haptics, tilt permissions, battery draw)
- [ ] Optional online multiplayer backend (separate infrastructure, post-v1)
