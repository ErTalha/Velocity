# GRAPHICS_ROADMAP — VELOCITY: Unlimited Roads

## Overview

This roadmap drives the **Next-Generation Graphics & Visual Overhaul** of Solis Valley & Coast using 100% original, zero-CDN procedural assets, custom GLSL shaders, physically based materials, and scalable mobile-first rendering budgets.

## Staged Overhaul Plan

### Stage 1 — Lighting, Atmospheric Sky & Reflections
- [x] `ACESFilmicToneMapping` + dynamic exposure control across sunrise, midday, sunset, night, and Photo Mode.
- [x] Custom GLSL procedural atmospheric sky dome with solar glow, Mie sunset scattering, moon disc, twinkling night starfield, and **animated drifting FBM clouds** responsive to weather & wind.
- [x] Procedural **PMREM environment reflection map** (`scene.environment`) generated on canvas so clearcoat car paint, chrome rims, glass, water, and wet asphalt reflect realistic sky & horizon colors.
- [x] Dynamic directional sun lighting, hemisphere fill light preventing black shadows, and smooth weather-color blending.

### Stage 2 — Detailed Terrain, Roads & Environmental Storytelling
- [x] Upgraded high-detail procedural asphalt texture (aggregate noise, subtle tar cracks, oil wear tracks, consistent dashed lines, red/white apex curbs, concrete shoulders).
- [x] Improved seeded biome coloring (coastal sand, wet shoreline rim, valley meadow variation, desert dunes/mesa rock, alpine ridge slopes).
- [x] Roadside infrastructure: reflective curve chevron markers, guardrails along coastal/outer bends, directional highway signs, city sidewalks, countryside farm barn + wooden fences + silos, and harbor lighthouse on the peninsula.
- [x] Multi-tier pine crowns and curved frond palm silhouettes (replacing single sphere/cone blobs).

### Stage 3 — Premium Vehicle Geometry & PBR Materials
- [x] Upgraded sculpted `VehicleMesh` with wheel-arch dark liners, contoured front/rear bumpers, cabin A/B/C pillar framing & interior dashboard/seats hint, projector LED headlights, full-width tail lightbar, **working white reverse lights** (activates in gear `-1`), and real canvas **license plate texture** displaying the player's custom plate string.
- [x] `MeshPhysicalMaterial` glossy clearcoat paint on `Medium+` presets with automatic `MeshStandardMaterial` lightweight fallback on `Battery Saver` / `Low`.

### Stage 4 — Animated Water Shader, Vegetation Movement & Storm Weather
- [x] Custom GLSL animated ocean shader with layered wave ripples, sky reflection Fresnel, sunset **solar shimmer path**, shallow shoreline turquoise gradient, animated shoreline foam edge, and rain ripple rings.
- [x] Gentle wind-sway animation on vegetation that intensifies during Rain & Storms.
- [x] Ambient soaring valley birds circling above the bay and hills.
- [x] **Storm** weather preset (`storm`) with darkened clouds, stronger wind-slanted rain, and occasional distant lightning flashes + smooth transitions across all weather states.

### Stage 5 — Driving Particles & Cinematic Camera
- [x] Weather-aware tire particle system: **water spray plumes** on wet roads (`rain`/`storm`), **dust clouds** on dirt/sand, **tire smoke** on dry drifts, slip-scaled spawn rates, and object pooling.
- [x] Enhanced cinematic chase camera with acceleration pull-back & FOV surge, braking tuck-in, cornering look-lead, terrain ground-clearance anti-clip clamp, and adjustable camera shake / motion reduction.

### Stage 6 — Adaptive Graphics & Individual Overrides
- [x] Real FPS-based dynamic quality scaler for `Automatic` preset (adapts DPR, shadows, particles, and water quality from measured frame time rather than user-agent guessing alone).
- [x] Individual manual overrides in Settings: Shadows, Reflections, Water Detail, Vegetation Density, and Subtle Vignette/Grading.
- [x] Genuine visual separation across `Battery Saver`, `Low`, `Medium`, `High`, and `Ultra`.

### Stage 7 — Dedicated Photo Mode & Visual QA
- [x] Full Photo Mode toolbar: Free Camera orbit, FOV slider, Exposure slider, Time-of-Day slider, Weather selector, Color Grading filters, Vignette toggle, Hide UI toggle, and PNG screenshot download.
- [x] Temporary higher-quality rendering boost while Photo Mode is active, restoring driving preset on exit.

## Performance Budgets

| Preset | Target Hardware | DPR | Shadows | Water Shader | Reflections | Vegetation | Particles |
|---|---|---|---|---|---|---|---|
| Battery Saver | Entry Smartphones | `0.75` | Off | Simple wave tint | Off | 45% | Low |
| Low | Older Mobile / Laptop | `1.0` | Off | Basic ripples | Basic | 65% | Low |
| Medium | Mid-range Mobile / iGPU | `1.15–1.25` | 1024px | Layered + foam | Procedural env | 85% | Medium |
| High | Modern Desktop / Tablet | `1.5` | 2048px soft | Full waves + rain | Clearcoat + env | 100% | High |
| Ultra | Dedicated GPU Desktop | `min(dpr, 2.0)` | 2048px soft | Full + shimmer | Max clearcoat + env | 100% | Max |
| Automatic | Dynamic | Adapts to FPS | Adapts | Adapts | Adapts | Adapts | Adapts |

## Zero-CDN & PWA Constraints
- All sky shaders, water shaders, PMREM environment maps, road/plate/facade textures, and audio are procedurally generated locally at runtime.
- Workbox service worker continues precaching 100% of the app shell for offline play.
- IndexedDB save migrations preserve all player progress without resets.
