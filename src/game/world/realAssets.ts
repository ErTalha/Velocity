import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface PBRMapSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface RealPBRTextures {
  asphalt: PBRMapSet;
  grass: PBRMapSet;
  rock: PBRMapSet;
  concrete: PBRMapSet;
  gravel: PBRMapSet;
}

const assetUrl = (rel: string) => `${import.meta.env.BASE_URL}${rel.replace(/^\/+/, '')}`;

const texLoader = new THREE.TextureLoader();
const pbrCache = new Map<string, PBRMapSet>();

function loadTexture(path: string, isColor: boolean, repeatX: number, repeatY: number): THREE.Texture {
  const tex = texLoader.load(assetUrl(path));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

export function getRealPBRSet(
  name: 'asphalt' | 'grass' | 'rock' | 'concrete' | 'gravel',
  repeatX = 1,
  repeatY = 1
): PBRMapSet {
  const key = `${name}_${repeatX}_${repeatY}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const set: PBRMapSet = {
    map: loadTexture(`assets/textures/${name}/diff.jpg`, true, repeatX, repeatY),
    normalMap: loadTexture(`assets/textures/${name}/nor.jpg`, false, repeatX, repeatY),
    roughnessMap: loadTexture(`assets/textures/${name}/rough.jpg`, false, repeatX, repeatY)
  };
  pbrCache.set(key, set);
  return set;
}

// Shared loaded daylight HDRI (equirectangular sky texture + PMREM environment map)
let hdriPromise: Promise<{ skyTex: THREE.DataTexture; envMap: THREE.Texture }> | null = null;
let cachedHdri: { skyTex: THREE.DataTexture; envMap: THREE.Texture } | null = null;

export function loadDaylightHDRI(renderer: THREE.WebGLRenderer): Promise<{ skyTex: THREE.DataTexture; envMap: THREE.Texture }> {
  if (cachedHdri) return Promise.resolve(cachedHdri);
  if (hdriPromise) return hdriPromise;

  hdriPromise = new Promise((resolve, reject) => {
    const loader = new RGBELoader();
    loader.load(
      assetUrl('assets/hdri/daylight_sky_1k.hdr'),
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.LinearSRGBColorSpace;
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(tex);
        pmrem.dispose();
        cachedHdri = { skyTex: tex, envMap: envRT.texture };
        resolve(cachedHdri);
      },
      undefined,
      (err) => {
        hdriPromise = null;
        reject(err);
      }
    );
  });

  return hdriPromise;
}

export function getCarModelUrl(): string {
  return assetUrl('assets/models/CarConcept.glb');
}

export function getBoulderModelUrl(): string {
  return assetUrl('assets/models/boulder_01/boulder_01_1k.gltf');
}
