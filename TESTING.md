# TESTING — VELOCITY: Unlimited Roads

Last updated: 2026-12-30 (v0.4.0 AAA Realism & Physics QA)

## Verification Matrix

This document strictly distinguishes what was verified by automated builds / live browser inspection from items that were not completed in the headless software-WebGL webview or require physical mobile hardware.

### Verified (Build & Live Browser at `http://127.0.0.1:4173`)
- [x] TypeScript type-check (`tsc --noEmit`) — zero errors
- [x] Production build (`vite build`) + PWA Workbox generation — 17 precached shell entries (`dist/sw.js`, `dist/workbox-c9d5555e.js`, `dist/manifest.webmanifest`)
- [x] Main Menu renders `CarConcept.glb` with straight front wheels (no baked 30° twist), soft feathered AO contact shadow, daylight HDRI reflections, and zero console errors
- [x] Live Service Worker update flow (`Update Ready` banner appeared on both QA runs and reloaded cleanly into the newly built bundle)
- [x] Garage 3D view renders grounded car, straight front wheels, dark high-contrast active `Veloce R-GT` card (`Sports` / `OWNED`), and live cyan (`#06b6d4`) → red (`#ef4444`) paint swatch selection moving both car paint and white active border
- [x] Free Roam spawn renders car cleanly on PBR asphalt highway facing the green `SOLIS BAY LOOP → HARBOR` gantry, with the avenue/loop grey patch removed, an open guardrail gap at the T-junction mouth, alpha-cutout trees, and AI traffic vehicles
- [x] HUD radial SVG tachometer, gear indicator, shift light, cleanly separated `N2O` / `ASPHALT` labels at `0 KM/H`, and dark pill badge behind minimap `MAP` label
- [x] Keyboard driving verified in live browser:
  - `KeyW` accelerates smoothly (up to `33–58 KM/H` in software WebGL test), sweeping the radial RPM arc and shifting `1` → `2`
  - `KeyW + KeyA` turns left with front-left wheel visibly angled left; `KeyW + KeyD` turns right with front-right wheel visibly angled right
  - `Space` + `KeyS` decelerates (`56 KM/H` → `0`) and engages Reverse (`R`, `13 KM/H`), illuminating both orange-red rear taillights and bright white lower rear reverse lamps
- [x] Camera modes via `KeyC`: centered Cockpit view aligns directly over the orange digital instrument pod with symmetrical red seat bolsters (note: the steering wheel rim sits just below the bottom frame edge and the GLB's dash texture displays a static `0`); Hood view renders cleanly over the front hood
- [x] `KeyR` recovery resets vehicle onto nearest road (`0 KM/H`, Gear `1`) with confirmation toast
- [x] `Escape` Pause menu opens cleanly with Resume, Time of Day slider, Auto Cycle toggle, Weather presets, Garage, Settings, and Menu buttons
- [x] Zero console errors reported across both live QA passes (screenshots inspected directly via `read_file`)

### Known Visual / Scope Notes Observed
- The camera uses the `CarConcept.glb` center-seat cockpit; the steering wheel rim is below the current cockpit framing and the model's baked orange dash texture shows static `0` rather than live speed.
- On the first frame of entering Free Roam after a SW update with a prior save position, the camera initially lagged behind the car before snapping into follow distance; a `dist > 35` snap guard was added in `CameraRig.tsx` after screenshot review.
- Audio synthesis (`AudioEngine.ts`) compiles and runs in code, but audible output was not verified inside the headless browser.
- FPS counter is off by default (`settings.showFps`) and real hardware GPU frame rates were not benchmarked in the software-WebGL webview.

### Not Completed in Automated Headless Webview (Requires Hardware GPU / Real Browser)
- [ ] Full automated race completion, AI rival overtaking & podium reward check
- [ ] Traffic signal gantry cycling inspection directly at downtown intersection `(9.2, 0.08, 20.5)` (off-camera from spawn straightaway)
- [ ] Responsive viewport matrix checks (`320px`, `375px`, `390px`, `768px`, `1024px`, `1440px`) — `setViewportSize` skipped to avoid software-WebGL IPC timeouts
- [ ] Direct JS `navigator.serviceWorker.getRegistrations()`, offline reload check covering large `public/assets/` models/HDRI/textures, and IndexedDB save/export/import round-trip automation

### Physical Mobile Device Checks (Not Automated)
- [ ] Real multi-touch responsiveness (simultaneous gas + steer + handbrake/nitro on glass)
- [ ] iOS Safari Add-to-Home-Screen standalone launch & safe-area notch clearance
- [ ] Android Chrome WebAPK install prompt & airplane-mode offline launch
- [ ] Hardware `DeviceOrientationEvent` tilt steering calibration & permission prompt
- [ ] Real-world thermal throttling, audio mixing & battery consumption over 15+ minutes on mid-range phones
- [ ] Physical gamepad rumble & Bluetooth controller button mapping
