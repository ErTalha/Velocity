# PROGRESS — VELOCITY: Unlimited Roads

Last updated: 2026-12-30

## Status Summary

- **Phase 1 (Playable Foundation)**: Built, type-checked, production-bundled, and rendered in live browser QA.
- **Phase 2 (Driving Experience)**: Implemented & browser-verified (4-wheel raycast suspension, fixed-timestep interpolated physics, Pacejka-lite lateral tire forces, Rapier rotated-OBB + raycast collision world, 3 vehicle profiles over `CarConcept.glb`, autonomous traffic AI, weather presets, dynamic day-night cycle, layered procedural Web Audio synthesizer).
- **Phase 3 (Racing Modes)**: Implemented (Circuit, Sprint, Time Trial, Drift Challenge, Driving School, AI opponents with overtaking & racing-line apex shift, race results, medals, rewards).
- **Phase 4 (Garage & Progression)**: Implemented & live-verified in browser (3D turntable garage, paint swatches/wheels/spoiler/decal/underglow/tint/plate, functional performance upgrades with emerald `+Δ` preview bars, career events, daily challenges, achievements, IndexedDB save/load/export/import/reset).
- **Phase 5 (Open-World Expansion)**: Documented on [ROADMAP.md](./ROADMAP.md).
- **Phase 6 (Production Polish & QA)**: Type-check + production build + PWA manifest + Workbox SW verified (17 precached entries, ~3.46 MB shell). Live browser QA verified Main Menu, SW Update banner, Garage paint swatch & card contrast, Free Roam road spawn, Avenue/Main Loop junction & open guardrail mouth, radial SVG tachometer, `KeyW`/`KeyA`/`KeyD`/`Space`/`KeyS` driving/steering/reverse + white reverse lamps, `KeyC` centered Cockpit & Hood cameras, `KeyR` recovery, and `Escape` pause/weather modal with zero console errors. Remaining unverified checks (mobile viewport resize matrix, physical device touch/tilt/audio, offline airplane-mode launch) are explicitly listed in [TESTING.md](./TESTING.md).

## Log

- **2026-12-30 — AAA Realism & Physics Reconstruction (v0.4.0)**:
  - Audited codebase and created git checkpoint tag `checkpoint-pre-aaa-realism` (`b3781b2`) plus [AUDIT_AND_RECONSTRUCTION_PLAN.md](./AUDIT_AND_RECONSTRUCTION_PLAN.md).
  - **World & Physics Grounding**: Added `24m` spatial hash grid (`ROAD_GRID`) with exact line-segment projection and shared `ROAD_Y_OFFSETS` (`main_loop: 0.14`, `blvd: 0.10`, `avenue: 0.11`, `dirt: 0.09`), flat anchor `[0, 0.08, 128]` on `AVENUE_POINTS` before the south bridge ramp, and `12.5m` junction clearance in `HighwayGuardrails`.
  - **Rapier Collision World**: Updated boulder colliders to match the 26 rendered `PhotoscannedBoulders`, added rotated-OBB building collision resolution, tightened bridge rails, and added `castWorldRay()` for camera occlusion checks.
  - **Vehicle Dynamics**: Rebuilt `vehiclePhysics.ts` with previous/current pose interpolation, 4-wheel raycast suspension (`FL/FR` on `+halfTrack` left, `RL/RR`), spring-damper vertical physics & ballistic airtime landings, multi-point torque curve, 6-speed gear ratios with shift cooldown & rev limiter, aerodynamic drag & downforce, Pacejka-lite lateral slip forces, longitudinal weight transfer, and progressive speed-sensitive steering.
  - **`CarConcept.glb` Alignment & Rigging**: Fixed baked 30° front-wheel twist via `obj.quaternion.identity()`, fixed body-style-scaled `groundOffsetY`/`centerX`/`centerZ`, added live per-wheel vertical suspension travel + steer/spin + steering-wheel sync, feathered AO contact shadow, and visible white reverse lamps (`y = 0.42, z = -2.35`).
  - **Camera, Audio, AI & HUD**: Replaced overlapping chase-cam lerp with unconditionally stable critically-damped `smoothDampVec3`, Rapier wall collision avoidance, teleport snap guard (`dist > 35`), and centered `CarConcept.glb` Cockpit seat (`x = 0.0009m` steering cylinder). Upgraded `AudioEngine.ts` to 4-oscillator waveshaper engine + rev limiter + surface-dependent rolling noise + suspension thumps. Upgraded `TrafficAndAI.tsx` with headway spacing, corner braking, overtaking, apex lines, and blocked recovery. Replaced flat RPM bar with animated SVG radial tachometer + shift light, added `MAP` dark pill & fixed `N2O` / `ASPHALT` spacing, and darkened the active `GarageView` vehicle card for readability.
  - Verified clean `tsc --noEmit && vite build` and two rounds of live browser QA with screenshots inspected directly via `read_file`.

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
