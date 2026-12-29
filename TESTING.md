# TESTING — VELOCITY: Unlimited Roads

## Verification Matrix

This document strictly distinguishes what was verified by automated builds / live browser inspection from items that were not completed due to software WebGL webview timeouts or require physical mobile hardware.

### Verified (Build & Live Browser)
- [x] TypeScript type-check (`tsc --noEmit`) — zero errors
- [x] Production build (`vite build`) + PWA Workbox generation — 17 precached entries (`dist/sw.js`, `dist/workbox-*.js`, `dist/manifest.webmanifest`)
- [x] App boot & WebGL canvas render on Main Menu (`1440x900` & `1280x800`) with zero reported console errors
- [x] PWA manifest link present (`href="/manifest.webmanifest"`) and `/registerSW.js` returned HTTP `200`
- [x] Live Service Worker update flow (`Update Ready` banner appeared and successfully reloaded into updated build)
- [x] Garage 3D view renders unobstructed hero car, top horizontal vehicle selector strip, and right-docked customization panel
- [x] Garage paint customization (red → cyan) visibly updates 3D vehicle body and persists back to Main Menu
- [x] Garage Upgrades tab renders all 6 upgradeable categories with emerald `+Δ` preview stats
- [x] Free Roam world renders sunset sky dome, ocean bay, downtown buildings, streetlights, trees, start gantry checkered strip, minimap, and speedometer HUD

### Not Completed in Automated Headless Webview (Requires Hardware GPU / Real Browser)
- [ ] Sustained Free Roam keyboard driving check (`KeyW`/`KeyD`/`Space`/`Shift`), speedometer telemetry verification, `KeyC` camera cycling, `KeyM` World Map, `Escape` Pause/Rain toggle (embedded AUIT software WebGL webview timed out after 60s on script IPC during heavy WebGL rendering)
- [ ] Full automated race completion & podium reward check
- [ ] Responsive viewport matrix checks (`320px`, `375px`, `390px`, `768px`, `1024px`, `1440px`) — `setViewportSize` timed out inside the embedded webview while WebGL was active
- [ ] Direct JS `navigator.serviceWorker.getRegistrations()` & offline reload check (isolated webview worker did not expose `navigator`)
- [ ] IndexedDB save reload & JSON import/export end-to-end automated check

### Physical Mobile Device Checks (Not Automated)
- [ ] Real multi-touch responsiveness (simultaneous gas + steer + handbrake/nitro on glass)
- [ ] iOS Safari Add-to-Home-Screen standalone launch & safe-area notch clearance
- [ ] Android Chrome WebAPK install prompt & airplane-mode offline launch
- [ ] Hardware `DeviceOrientationEvent` tilt steering calibration & permission prompt
- [ ] Real-world thermal throttling & battery consumption over 15+ minutes on mid-range phones
- [ ] Physical gamepad rumble & Bluetooth controller button mapping
