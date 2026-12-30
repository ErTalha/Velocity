# AUDIT_AND_RECONSTRUCTION_PLAN — VELOCITY: Unlimited Roads

## Git Safety Checkpoint
- Tag: `checkpoint-pre-aaa-realism` → commit `b3781b2`

## Complete Audit Findings (Genuine Root Causes)

1. **Coarse Road Sampling & Road/Physics Y Mismatch (`worldData.ts`)**:
   - `nearestRoadInfo()` stepped by `i += 3`, skipping 66% of road spline samples and causing height flickers & false grass detection near lane edges.
   - Visual road ribbons rendered at `sample.y + 0.14` while `getDriveSurface()` returned `sample.y` (14 cm tire sink into asphalt!).
2. **Baked Steering Twist in `CarConcept.glb` (`RealCarModel.tsx`)**:
   - Node inspection revealed `WheelFrontL` and `WheelFrontR` carry a baked `30°` yaw rotation (`[0.866, -0.5]`) and arbitrary spin angles inside their glTF node matrices, causing the front wheels to look perpetually crooked/twisted.
   - Wheels lacked independent vertical suspension travel, and the interior steering wheel (`InteriorSteeringCylinder`) was static.
3. **Simplified Vehicle Dynamics (`vehiclePhysics.ts` & `RapierWorld.ts`)**:
   - Single-point vertical spring (`yDiff * 68`), no 4-wheel raycast suspension, no terrain pitch/roll alignment (car stayed level on slopes), no mass/inertia/CG weight transfer, no torque curve or Pacejka-lite slip-angle/slip-ratio forces, no aerodynamic downforce, and no render interpolation between 60 Hz physics ticks.
   - `RapierWorld.ts` ignored building yaw (`grandstand_1`) and lacked a `castWorldRay()` API for camera collision avoidance.
4. **Camera (`CameraRig.tsx`)**:
   - Used simple frame-rate-sensitive lerp instead of critically-damped spring dynamics, lacked drift-angle anticipation, lacked building/wall collision raycasting, and had no landing/suspension feedback.
5. **Audio (`AudioEngine.ts`)**:
   - Two raw oscillators only; lacked multi-harmonic engine growl, waveshaper warmth, rev-limiter flutter, surface-dependent rolling noise (gravel/grass/wet/asphalt), and suspension landing thump.
6. **Traffic & Racing AI (`TrafficAndAI.tsx`)**:
   - Traffic cars did not space against each other (could overlap), lacked corner-speed braking, overtaking, or recovery, and race rivals didn't use `RealCarModel` or follow apex-offset racing lines.
7. **HUD & Input (`HUD.tsx`, `input.ts`)**:
   - Linear RPM bar only (no animated radial tachometer/shift light).
   - Keyboard/touch steering jumped abruptly without speed-sensitive progressive ramp & fast counter-steer return.

## Prioritized Implementation Phases

1. **Phase 1**: Audit, git tag checkpoint (`checkpoint-pre-aaa-realism`), plan documentation.
2. **Phase 2**: Exact spatial-hash road query + synced heights + Rapier raycasting + full 4-wheel raycast suspension physics (mass, inertia, torque curve, slip-angle/slip-ratio Pacejka-lite tires, weight transfer, aero drag/downforce, jumping/landing, tick interpolation).
3. **Phase 3**: `RealCarModel.tsx` — fix baked 30° front-wheel twist, independent 4-wheel vertical compression, live steering wheel rotation, true road pitch/roll grounding, feathered AO shadow.
4. **Phase 4**: Critically-damped spring chase camera with drift anticipation, velocity distance/FOV, landing feedback, and Rapier wall/terrain collision avoidance.
5. **Phase 5 & 6**: Synchronized road elevations, downtown working traffic signal gantry, highway directional signage, roadside curbs, dual-side bridge guardrails, and collider alignment.
6. **Phase 7**: Layered multi-harmonic RPM audio + surface tire audio + suspension thumps, animated SVG radial tachometer with shift flash, and progressive steering smoothing.
7. **Phase 8**: Traffic spacing, corner-speed braking, lane-change overtaking, obstacle avoidance, recovery, and apex-line AI racers using real GLB cars.
8. **Phase 9**: Build verification, live browser inspection & screenshots, FPS/frame-time telemetry, doc updates, and GitHub Pages deployment.
