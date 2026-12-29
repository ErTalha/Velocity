# VISUAL_RECONSTRUCTION — VELOCITY: Unlimited Roads

## Diagnosis of Previous Visual Issues

Inspecting the earlier prototype build revealed the core causes of its low-poly, artificial look:

1. **Primitive Vehicle Geometry**: The previous `VehicleMesh.tsx` constructed cars from extruded side silhouettes and primitive boxes/cylinders, lacking believable curved body panels, recessed wheel arches, real interior dashboards, glass curvature, tire tread/sidewall normals, and multi-material separation.
2. **Primitive Buildings & Random Props**: City structures were plain box extrusions with flat emissive rectangles; trees were stacked geometric cones/dodecahedrons; rocks were flat-shaded icosahedrons.
3. **Oversaturated Sunset Sky & Flat Lighting**: Starting Free Roam at `16.5`–`18.6` with heavy synthetic orange/purple shader colors and a large sun disc overwhelmed surface readability and tinted every material orange instead of revealing accurate neutral PBR response.
4. **Procedural-Only Surface Textures**: Canvas-drawn asphalt/terrain/concrete lacked real micro-normal relief, calibrated roughness maps, and real-world material variation.
5. **HUD Spacing**: On compact/portrait mobile viewports, the bottom-right speedometer margin overlapped with stacked pedals/buttons on shorter screens.

## Reconstruction Strategy (Real Assets + Physically Based Daylight Showcase)

Rather than adding bloom or extra post-processing over primitive geometry, we rebuilt the visual core around **verified open-license 3D assets, a real daylight HDRI, and real 1K PBR texture maps**, stored 100% locally inside `public/assets/` for offline PWA playback:

### Stage 1 — Verified Real Assets (`public/assets/`)
- **Sports Car**: `CarConcept.glb` (Khronos Group `glTF-Sample-Assets`, CC BY 4.0, base CC0 by Unity Fan) — real curved body panels, clearcoat paint, curved glass, full interior dashboard/seats/cage/steering wheel, alloy rims, brake discs/calipers, headlights/taillights, mirrors, and tire tread/sidewall normal maps.
- **Daylight HDRI**: `kloofendal_48d_partly_cloudy_puresky_1k.hdr` (Poly Haven, CC0) — genuine unclipped dynamic-range sky, clouds, sunlight, and real-world environment reflections.
- **PBR Texture Sets (Poly Haven, CC0, 1K Diffuse + OpenGL Normal + Roughness)**:
  - `asphalt_04` (highway road surface)
  - `aerial_grass_rock` (meadow/terrain biome)
  - `rock_boulder_dry` (mountain slopes & cliffs)
  - `concrete_wall_004` (architectural concrete, bridge, curbs, sidewalks)
  - `gravel_road` (shoulders & off-road trails)
- **Photoscanned Rock Model**: `boulder_01` (Poly Haven, CC0 glTF 1K with ARM/diff/normal maps).

### Stage 2 — Physically Based Daytime Lighting & Sky
- Neutral calibrated **daytime** default (`timeOfDay: 11.8`), `ACESFilmicToneMapping`, calibrated exposure (`1.0`), real HDRI `RGBELoader` + `PMREMGenerator` environment lighting, and realistic sky dome background using the actual HDRI sky.
- Directional sunlight synchronized to the daylight sky with crisp soft vehicle/building shadows and subtle hemisphere fill (no flat ambient wash).
- Sunset/sunrise/night/rain/storm remain selectable without forcing oversaturated orange/purple into the default view.

### Stage 3 — Scenic Showcase Route & Architectural Settlement
- Real PBR-textured two-lane asphalt highway with natural curves, concrete shoulders, gravel verge, metal W-beam guardrails, reflective markers, realistic streetlamps, and curbs.
- Multi-part **architectural buildings** dressed with real PBR concrete textures, recessed window bays with reflective daylight glass, ground-floor storefront awnings, rooftop HVAC/parapet trim, and proper sidewalks.
- Grounded **photoscanned `boulder_01`** rock clusters alongside realistic branching trees built with natural bark trunks and layered alpha-varied foliage cards (no solid single-cone blobs).
- Terrain using real `aerial_grass_rock` / `rock_boulder_dry` / `gravel_road` PBR maps blended naturally with elevation & slope normals.

### Stage 4 — Camera, Scale & Mobile HUD Fixes
- True 1 unit ≈ 1 meter scale across `CarConcept.glb` (~4.56m length), road lanes (3.7m per lane), sidewalks, streetlights, and multi-story buildings.
- Refined third-person chase camera (`FOV 54°` baseline, gentle damping, clear view of the car and road ahead, terrain anti-clip clamp).
- Repositioned mobile HUD into non-overlapping zones: Steering (bottom-left), Pedals (bottom-right), Nitro/Handbrake (compact bar cleanly above pedals), Speedometer (dedicated unobstructed top-right/side slot on mobile, bottom-right on desktop).

### Stage 5 — Offline PWA Preservation
- Workbox `runtimeCaching` caches large `/assets/models/*.glb` and `/assets/hdri/*.hdr` with `CacheFirst` while precaching the core application shell, icons, and essential textures so offline play remains fast and reliable without exceeding browser install limits.
- All IndexedDB player progress, records, customizations, and settings remain intact.
