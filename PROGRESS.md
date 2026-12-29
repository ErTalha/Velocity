# PROGRESS — VELOCITY: Unlimited Roads

Last updated: 2026-12-29

## Status Summary

- **Phase 1 (Playable Foundation)**: Built, type-checked, production-bundled, and rendered in live browser QA.
- **Phase 2 (Driving Experience)**: Implemented (hybrid arcade-sim physics, Rapier collision world, 3 vehicles, autonomous traffic AI, weather presets, dynamic day-night cycle, procedural Web Audio synthesizer).
- **Phase 3 (Racing Modes)**: Implemented (Circuit, Sprint, Time Trial, Drift Challenge, Driving School, AI opponents, race results, medals, rewards).
- **Phase 4 (Garage & Progression)**: Implemented & live-verified in browser (3D turntable garage, paint/wheels/spoiler/decal/underglow/tint/plate, functional performance upgrades with emerald `+Δ` preview bars, career events, daily challenges, achievements, IndexedDB save/load/export/import/reset).
- **Phase 5 (Open-World Expansion)**: Documented on [ROADMAP.md](./ROADMAP.md).
- **Phase 6 (Production Polish & QA)**: Build + PWA manifest + Workbox SW verified (17 precached entries, 3.35 MB). Live browser checks verified Main Menu, Update Ready SW banner, Garage paint & layout, and Free Roam rendering. Full keyboard driving sequence, mobile viewport resize matrix, and physical phone checks remain documented in [TESTING.md](./TESTING.md).

## Log

- **2026-12-29**:
  - Scaffolded React + TypeScript + Vite + Three.js + React Three Fiber + Drei + Rapier + Zustand + Tailwind CSS + IndexedDB + Web Audio + Vite PWA stack.
  - Generated original PNG icons (`192x192`, `512x512`, `maskable-512`, `apple-touch-icon`) and `favicon.svg`.
  - Built Solis Valley & Coast open world (terrain, interconnected asphalt loop, boulevard, arch bridge, tunnel arch, dirt trail, drift plaza, proving grounds, skyscrapers, garage HQ, petrol stations, instanced trees/rocks/lamps, collectible beacons).
  - QA Pass 1 & 2 fixes:
    - Optimized terrain mesh (`128x128` → `68x68`), strided road queries, cached collectible heights, removed instanced shadow casters, replaced dynamic player `spotLight` with volumetric cones, and removed redundant Rapier stepping.
    - Fixed inverted road ribbon triangle winding so asphalt roads render upward-facing (`+Y`) with `DoubleSide` safety.
    - Replaced boxy vehicle geometry with two-part sculpted beveled `ExtrudeGeometry` lower chassis + raised tinted glass canopy + painted roof cap + LED headlights/lightbar + exhaust + license plate + brake calipers.
    - Replaced floating studio backdrop plane with a seamless 360° cyclorama dome.
    - Redesigned Garage layout (top horizontal vehicle strip + right-docked desktop customization drawer + emerald `+Δ` upgrade previews).
    - Verified clean zero-error production build and live Service Worker update prompt (`Update Ready` → reload).
    - Tightened roof cap fit & hood racing stripe alignment on final polish pass.
  - **Next-Gen Graphics & Visual Overhaul (v0.2.0)**:
    - Created [GRAPHICS_ROADMAP.md](./GRAPHICS_ROADMAP.md) with 7 stages and mobile/desktop performance budgets.
    - Added procedural Rayleigh/Mie atmospheric sky shader (`Atmosphere.tsx`) with solar glow, twinkling night starfield, animated drifting FBM clouds, ACES Filmic tone mapping, and **Storm** weather with wind-slanted rain and distant lightning flashes.
    - Added procedural PMREM environment reflection maps (`proceduralEnv.ts`) for dynamic sunrise, midday, sunset, night, storm, and showroom studio reflections on clearcoat car paint, chrome rims, glass, and wet roads.
    - Built custom GLSL animated ocean water shader (`OceanWater.tsx`) with layered wave ripples, shallow turquoise shoreline transition, animated foam ribbons, sunset solar shimmer path, and rain disturbances.
    - Upgraded asphalt texture (aggregate noise, subtle tar seams, tire wear tracks, concrete shoulders, curbs, golden double dashes), glass skyscraper facade mullions, dynamic custom license plate canvas texture (`getLicensePlateTexture`), and working white reverse lights (`gear === -1`).
    - Added environmental storytelling props (harbor lighthouse, countryside farmstead barn/silo/fence, city sidewalks, roadside reflective bollards, two-tier pine trees with wind sway, soaring bay birds).
    - Upgraded tire particle system with wet-road water spray plumes, enhanced chase camera with acceleration pull-back / braking tuck-in / corner lead / terrain anti-clip clamp, expanded Photo Mode studio controls (FOV, Exposure, Time, Weather, Filters, Hide UI, PNG download), real FPS-measuring auto-quality monitor, and individual manual graphics overrides in Settings.
    - Live browser visual verification confirmed: Main Menu glossy clearcoat reflections, Settings Advanced Overrides, sky shader + drifting FBM clouds, sunset ocean water reflection, crisp double-dashed asphalt roads & curbs, Start/Finish gantry, lighthouse, lit downtown skyline, mountain silhouettes, and autonomous traffic cars driving beside the player with zero console errors.
    - Final polish: tightened bridge guardrail collision margin (`safeEdge`) to eliminate bumper clipping, cleared roof stripe z-fighting, and shifted Start/Finish gantry east of the avenue T-junction.
