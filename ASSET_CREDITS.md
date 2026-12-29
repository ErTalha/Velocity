# ASSET_CREDITS — VELOCITY: Unlimited Roads

Every external asset bundled locally inside `public/assets/` has been verified for open licensing and zero runtime CDN dependency.

## 3D Models

| Local Path | Asset Name | Source | Author(s) | License | Notes |
|---|---|---|---|---|---|
| `public/assets/models/CarConcept.glb` | Car Concept | [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | Base model by **Unity Fan** (CC0); glTF refinement & PBR optimization by **Eric Chadwick** & **Darmstadt Graphics Group** | **CC BY 4.0** (Khronos & 3D Commerce logos excluded) | Used as primary hero sports car (`Veloce R-GT` / `Solis Apex`). Live body repaint, dynamic glass reflections, animated lights, spinning/steering wheels. |
| `public/assets/models/boulder_01/` | Boulder 01 | [Poly Haven](https://polyhaven.com/a/boulder_01) | Poly Haven Contributors | **CC0 1.0 (Public Domain)** | Photoscanned rock boulder model (1K glTF + diffuse/normal/ARM maps). |

## HDRI Environment Maps

| Local Path | Asset Name | Source | Author(s) | License |
|---|---|---|---|---|
| `public/assets/hdri/daylight_sky_1k.hdr` | Kloofendal 48d Partly Cloudy (Pure Sky) | [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal & Jarod Guest | **CC0 1.0 (Public Domain)** |

## PBR Texture Sets (1K JPG — Diffuse, OpenGL Normal, Roughness)

| Local Folder | Asset Name | Source | License | Used For |
|---|---|---|---|---|
| `public/assets/textures/asphalt/` | Asphalt 04 | [Poly Haven](https://polyhaven.com/a/asphalt_04) | **CC0 1.0 (Public Domain)** | Two-lane highway & urban roads |
| `public/assets/textures/grass/` | Aerial Grass Rock | [Poly Haven](https://polyhaven.com/a/aerial_grass_rock) | **CC0 1.0 (Public Domain)** | Natural valley & meadow terrain |
| `public/assets/textures/rock/` | Rock Boulder Dry | [Poly Haven](https://polyhaven.com/a/rock_boulder_dry) | **CC0 1.0 (Public Domain)** | Mountain slopes, cliffs & rocky terrain |
| `public/assets/textures/concrete/` | Concrete Wall 004 | [Poly Haven](https://polyhaven.com/a/concrete_wall_004) | **CC0 1.0 (Public Domain)** | Architectural buildings, curbs, sidewalks, bridge |
| `public/assets/textures/gravel/` | Gravel Road | [Poly Haven](https://polyhaven.com/a/gravel_road) | **CC0 1.0 (Public Domain)** | Road shoulders, verges & off-road dirt trail |

## Assets Evaluated & Skipped (Due to Size / Mobile Budget)
- `pine_tree_01` (Poly Haven, CC0): 1K glTF bundle totaled **913 MB** across included textures — unsuitable for browser/mobile PWA. Can be optionally downloaded manually and decimated in Blender for desktop-only use.

## Procedural Fallback Assets
- All audio synthesis (Web Audio API), PWA icons (`scripts/generate-icons.mjs`), and license plate canvas textures remain 100% original procedural code.
