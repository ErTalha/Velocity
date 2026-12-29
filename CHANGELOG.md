# CHANGELOG — VELOCITY: Unlimited Roads

## [0.2.0] — 2026-12-29 (Next-Gen Graphics & Visual Overhaul)
### Added
- `GRAPHICS_ROADMAP.md` detailing 7-stage visual architecture and performance budgets.
- Procedural atmospheric sky dome shader with solar Mie halo, twinkling night starfield, animated FBM clouds, and dynamic ACES Filmic exposure.
- Procedural PMREM environment reflection maps (`src/game/world/proceduralEnv.ts`) synced to sunrise, midday, sunset, night, storm, and showroom studio moods.
- Custom GLSL animated ocean water shader (`src/game/world/OceanWater.tsx`) with layered ripples, shoreline turquoise transition, animated foam, solar shimmer path, and rain disturbance.
- **Storm** weather preset with wind-slanted rain, darkened clouds, and occasional distant lightning flashes.
- `MeshPhysicalMaterial` glossy clearcoat vehicle paint on Medium+ presets, dynamic canvas license plate text (`getLicensePlateTexture`), and active white reverse lights.
- Environmental storytelling: coastal lighthouse, countryside farmstead (barn, silo, fence), city sidewalks, roadside bollards, two-tier wind-swaying pine trees, and soaring bay birds.
- Wet-road tire water spray plumes, cinematic chase camera anti-clip/acceleration surge/corner lead, expanded Photo Mode studio bar (FOV, Exposure, Time, Weather, Filters, Hide UI, PNG download), real FPS-measuring auto quality scaler, and manual graphics overrides in Settings.
### Fixed
- Tightened bridge guardrail collision margin to prevent bumper clipping at oblique angles.
- Raised roof racing stripes slightly to prevent z-fighting against the roof cap.
- Shifted Start/Finish gantry east of the avenue T-junction for a cleaner sightline.

## [0.1.0] — 2026-12-29
### Added
- Complete React + TypeScript + Vite + Three.js + R3F + Drei + Rapier 3D + Zustand + Tailwind CSS + IndexedDB + Web Audio + Workbox PWA application.
- Seamless 3D open-world region **Solis Valley & Coast** (asphalt ring loop, boulevard, arch bridge, tunnel arch, dirt trail, drift plaza, proving grounds, city skyline, garage HQ, petrol stations, ocean bay, pine/palm trees, rocks, streetlights, 8 collectible beacons).
- Fixed-timestep arcade-simulation hybrid vehicle physics with Rapier static colliders, surface-dependent traction, drifting & combos, handbrake, nitro boost, auto/manual transmission, weight transfer, and suspension bounce.
- 3 original sculpted vehicles (`Veloce R-GT`, `Solis Apex`, `Atlas Dune X`) with beveled aerodynamic silhouettes, tinted glass canopies, painted roof caps, brake calipers, LED headlights/lightbars, exhaust tips, and customizable paint/wheels/spoilers/decals/underglow/tint/ride height/plates.
- Playable modes: Free Roam, Circuit Race, Sprint Race, Time Trial, Drift Challenge, Driving School, plus Career event browser & local Daily Challenges.
- Autonomous lane-following traffic AI and difficulty-scaled AI racers.
- Dynamic day-night cycle and Clear / Cloudy / Rain / Fog weather presets with wet-road sheen, particles, and skid marks.
- Multi-perspective camera rig (Chase, Cockpit, Hood, Bumper, Cinematic, Photo Mode with PNG snapshots & filters).
- Procedural Web Audio engine (engine RPM synth, shifts, tire screech, wind, rain, nitro, impact thud, ambient pulse).
- Responsive mobile-first UI, multi-touch buttons / virtual wheel / tilt steering opt-in, desktop keyboard + gamepad controls, interactive SVG World Map with GPS & Fast Travel.
- Versioned IndexedDB persistence with auto-save, manual save, JSON export/import, migration, and confirmed reset.
- Valid PWA manifest, generated PNG icons (`192`, `512`, `maskable-512`, `apple-touch-icon`), Workbox precaching (`sw.js`), offline indicator, install prompt, iOS Add-to-Home-Screen guide, and update banner.

### Fixed
- Fixed road ribbon triangle winding order so asphalt highways and dirt trails face upward cleanly.
- Fixed vehicle roof cap overhang, racing stripe alignment, and beveled body shell obscuring glass/lights.
- Optimized terrain generation, road queries, instanced prop shadows, and studio lighting/cyclorama dome.
- Redesigned Garage layout so the 3D turntable car remains unobstructed on desktop and mobile.
