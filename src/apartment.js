import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const mount = document.querySelector('#scene');
const loading = document.querySelector('#loading');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a111c);
scene.fog = new THREE.Fog(0x182433, 58, 158);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 260);
const cameraHome = new THREE.Vector3(1.0, 1.72, 14.5);
const lookHome = new THREE.Vector3(1.8, 1.15, -42);
camera.position.copy(cameraHome);
camera.lookAt(lookHome);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.45));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.84;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.34, 0.58, 0.86);
composer.addPass(bloom);

const grainPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    amount: { value: 0.026 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float amount;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7)) + time * 17.0) * 43758.5453123);
    }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float noise = hash(gl_FragCoord.xy) - 0.5;
      float vignette = 1.0 - smoothstep(0.25, 0.90, length((vUv - 0.5) * vec2(0.92, 1.0)));
      color.rgb += noise * amount;
      color.rgb *= mix(0.88, 1.0, vignette);
      gl_FragColor = color;
    }
  `
});
composer.addPass(grainPass);
composer.addPass(new OutputPass());

const hemi = new THREE.HemisphereLight(0x9eacc1, 0x090b0e, 0.48);
scene.add(hemi);
const coolFill = new THREE.DirectionalLight(0x7890aa, 0.34);
coolFill.position.set(5, 8, 4);
scene.add(coolFill);

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const planeGeo = new THREE.PlaneGeometry(1, 1);

function box(parent, x, y, z, w, h, d, material, options = {}) {
  const mesh = new THREE.Mesh(boxGeo, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = options.cast !== false;
  mesh.receiveShadow = options.receive !== false;
  parent.add(mesh);
  return mesh;
}

function plane(parent, x, y, z, w, h, material, rotationX = 0) {
  const mesh = new THREE.Mesh(planeGeo, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, 1);
  mesh.rotation.x = rotationX;
  parent.add(mesh);
  return mesh;
}

function noiseTexture(base, count = 26000, alpha = 13) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < count; i++) {
    const v = Math.floor(Math.random() * 255);
    ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (Math.random() * alpha / 255) + ')';
    const s = Math.random() * 2 + 0.25;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, s, s);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const concreteTexture = noiseTexture('#454440', 34000, 11);
concreteTexture.repeat.set(4, 5);
const concrete = new THREE.MeshStandardMaterial({
  color: 0x7b7770,
  map: concreteTexture,
  roughness: 0.76,
  metalness: 0.025
});
const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x252727, roughness: 0.93 });
const darkTrim = new THREE.MeshStandardMaterial({ color: 0x11171a, roughness: 0.48, metalness: 0.42 });
const blackMetal = new THREE.MeshStandardMaterial({ color: 0x151c21, roughness: 0.34, metalness: 0.7 });
const woodTexture = noiseTexture('#55402f', 18000, 9);
woodTexture.repeat.set(1.3, 4.5);
const wood = new THREE.MeshStandardMaterial({
  color: 0x947253,
  map: woodTexture,
  roughness: 0.62,
  metalness: 0.02
});
const woodDark = new THREE.MeshStandardMaterial({ color: 0x392b22, roughness: 0.58 });
const stone = new THREE.MeshStandardMaterial({ color: 0x373a38, roughness: 0.34, metalness: 0.06 });

const room = new THREE.Group();
scene.add(room);

// Quiet, low-lit interior: concrete floor, a restrained wood wall and a dark ceiling.
box(room, 0.5, -0.16, 2.2, 15.5, 0.32, 22.5, concrete, { cast: false });
box(room, -5.35, 2.65, 2.2, 0.22, 5.3, 22.5, concrete);
box(room, 1.7, 5.34, 2.2, 14.3, 0.18, 22.5, ceilingMat, { cast: false });
box(room, 8.42, 2.65, 2.2, 0.22, 5.3, 22.5, concrete);
box(room, -3.75, 2.62, -1.73, 2.95, 5.1, 0.12, wood);
for (let i = 0; i < 14; i++) {
  box(room, -5.08 + i * 0.205, 2.62, -1.655, 0.018, 4.94, 0.025, woodDark, { cast: false });
}
box(room, -2.18, 0.12, -1.69, 0.08, 0.22, 0.12, blackMetal, { cast: false });
box(room, -3.9, 0.16, 2.4, 2.4, 0.32, 1.25, wood, { cast: true });
box(room, -3.9, 0.34, 2.4, 2.42, 0.055, 1.27, stone, { cast: false });

// Bedroom furniture: a low upholstered bed on the left, with layered, tactile linen.
function wovenFabricTexture(base, seed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  let n = seed >>> 0;
  const rnd = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 11000; i++) {
    const x = rnd() * 512, y = rnd() * 512;
    const light = rnd() > 0.5;
    ctx.strokeStyle = light ? 'rgba(255,255,255,0.075)' : 'rgba(20,16,13,0.09)';
    ctx.lineWidth = 0.6 + rnd() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1.5 + rnd() * 3, y + (rnd() - 0.5) * 1.4);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 3.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return tex;
}
const linenMap = wovenFabricTexture('#b6aa98', 19);
const duvetMat = new THREE.MeshStandardMaterial({
  color: 0xe0d8ca, map: linenMap, roughness: 0.96, bumpMap: linenMap, bumpScale: 0.045
});
const pillowMat = new THREE.MeshStandardMaterial({
  color: 0xc9c0b2, map: linenMap, roughness: 0.98, bumpMap: linenMap, bumpScale: 0.035
});
const upholsteryMat = new THREE.MeshStandardMaterial({
  color: 0x625c54, map: linenMap, roughness: 0.94, bumpMap: linenMap, bumpScale: 0.025
});
const bed = new THREE.Group();
bed.position.set(-2.0, 0, 2.0);
room.add(bed);
box(bed, 0, 0.24, 0, 3.45, 0.42, 4.45, woodDark);
box(bed, 0, 0.49, 0.02, 3.28, 0.34, 4.28, upholsteryMat);
box(bed, 0, 0.76, -1.92, 3.52, 1.28, 0.22, upholsteryMat);
// Slightly crowned mattress and softly rounded pillow forms.
const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 4.12), duvetMat);
mattress.position.set(0, 0.83, 0.02);
bed.add(mattress);
function softPillow(x, z, rotation = 0) {
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), pillowMat);
  pillow.scale.set(0.77, 0.16, 0.48);
  pillow.position.set(x, 1.055, z);
  pillow.rotation.y = rotation;
  bed.add(pillow);
}
softPillow(-0.78, -1.43, -0.08);
softPillow(0.78, -1.43, 0.08);
// A draped duvet with low, irregular folds rather than a flat rectangular slab.
const clothGeometry = new THREE.PlaneGeometry(3.05, 3.25, 42, 48);
const clothPositions = clothGeometry.attributes.position;
for (let i = 0; i < clothPositions.count; i++) {
  const x = clothPositions.getX(i);
  const y = clothPositions.getY(i);
  const edge = Math.pow(Math.abs(x) / 1.525, 2.2);
  const folds = Math.sin(y * 7.2 + x * 2.1) * 0.035
    + Math.sin(y * 13.5 - x * 3.7) * 0.014
    + Math.cos(x * 8.5 + y * 1.8) * 0.018;
  const drape = edge * (0.07 + 0.09 * (0.5 + 0.5 * Math.sin(y * 3.0)));
  clothPositions.setZ(i, folds + drape);
}
clothGeometry.computeVertexNormals();
const duvet = new THREE.Mesh(clothGeometry, duvetMat);
duvet.rotation.x = -Math.PI / 2;
duvet.position.set(0, 1.01, 0.42);
duvet.castShadow = true;
duvet.receiveShadow = true;
bed.add(duvet);
// Hanging side folds give the duvet visible thickness and weight.
for (let side of [-1, 1]) {
  const sideCloth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 2.9, 1, 8, 18), duvetMat);
  sideCloth.position.set(side * 1.48, 0.91, 0.55);
  bed.add(sideCloth);
}

// Full-height walnut wardrobe on the right, with recessed door panels and slim metal pulls.
const walnutMap = noiseTexture('#59402d', 22000, 14);
walnutMap.repeat.set(1.2, 5.5);
const walnut = new THREE.MeshStandardMaterial({
  color: 0x9a7654, map: walnutMap, roughness: 0.62, metalness: 0.025
});
const walnutDark = new THREE.MeshStandardMaterial({ color: 0x38291f, roughness: 0.7 });
const wardrobeMetal = new THREE.MeshStandardMaterial({ color: 0x9b866b, metalness: 0.78, roughness: 0.3 });
const wardrobe = new THREE.Group();
wardrobe.position.set(6.0, 0, 1.0);
room.add(wardrobe);
box(wardrobe, 0, 2.45, 0, 2.45, 4.9, 0.92, walnutDark);
box(wardrobe, 0, 2.48, -0.49, 2.38, 4.82, 0.07, walnut);
for (let i = 0; i < 3; i++) {
  const x = -0.79 + i * 0.79;
  box(wardrobe, x, 2.48, -0.435, 0.755, 4.68, 0.055, walnut);
  box(wardrobe, x + 0.29, 2.47, -0.395, 0.018, 4.35, 0.012, walnutDark, { cast: false });
  const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), wardrobeMetal);
  pull.position.set(x + 0.31, 2.45, -0.34);
  wardrobe.add(pull);
}
box(wardrobe, 0, 4.98, 0, 2.58, 0.12, 1.02, walnut);
box(wardrobe, 0, 0.08, 0, 2.58, 0.16, 1.02, walnutDark);

// Subtle ceiling reveal and a thin recessed warm-white architectural line.
const warmStrip = new THREE.MeshBasicMaterial({ color: 0x9b7451 });
box(room, -4.0, 5.18, -1.6, 2.5, 0.025, 0.035, warmStrip, { cast: false });
const stripLight = new THREE.PointLight(0xb98152, 2.0, 5.5, 2);
stripLight.position.set(-3.5, 4.92, -1.45);
room.add(stripLight);

// Floor lamp with a linen shade, brass stem and a warm pool of light.
const brass = new THREE.MeshStandardMaterial({ color: 0x796044, roughness: 0.29, metalness: 0.78 });
const linen = new THREE.MeshStandardMaterial({
  color: 0xc5ad8c,
  roughness: 0.88,
  emissive: 0x6a3b18,
  emissiveIntensity: 0.14
});
const lamp = new THREE.Group();
lamp.position.set(-4.45, 0, 0.35);
room.add(lamp);
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.055, 40), brass);
base.position.y = 0.035;
lamp.add(base);
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.55, 20), brass);
stem.position.y = 0.83;
lamp.add(stem);
const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.39, 0.62, 48, 1, true), linen);
shade.position.y = 1.82;
lamp.add(shade);
const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.035, 32), brass);
topCap.position.y = 2.14;
lamp.add(topCap);
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd7a1 });
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), bulbMat);
bulb.position.y = 1.56;
lamp.add(bulb);
const lampLight = new THREE.PointLight(0xffbd7b, 24, 11, 2);
lampLight.position.set(-4.45, 1.68, 0.35);
lampLight.castShadow = true;
lampLight.shadow.mapSize.set(768, 768);
lampLight.shadow.bias = -0.00018;
room.add(lampLight);

// A large floor-to-ceiling window, with narrow dark frames and restrained reflections.
const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x9eafbd,
  roughness: 0.13,
  metalness: 0.32,
  transparent: true,
  opacity: 0.105,
  transmission: 0.13,
  thickness: 0.025,
  ior: 1.45,
  side: THREE.DoubleSide,
  depthWrite: false
});
const reflectionCanvas = document.createElement('canvas');
reflectionCanvas.width = 512;
reflectionCanvas.height = 512;
const rctx = reflectionCanvas.getContext('2d');
const rg = rctx.createLinearGradient(0, 0, 512, 512);
rg.addColorStop(0, 'rgba(190,205,220,0.00)');
rg.addColorStop(0.42, 'rgba(190,205,220,0.025)');
rg.addColorStop(0.58, 'rgba(210,220,230,0.11)');
rg.addColorStop(0.72, 'rgba(190,205,220,0.018)');
rg.addColorStop(1, 'rgba(190,205,220,0.00)');
rctx.fillStyle = rg;
rctx.fillRect(0, 0, 512, 512);
const reflectionTexture = new THREE.CanvasTexture(reflectionCanvas);
const reflectionMat = new THREE.MeshBasicMaterial({
  map: reflectionTexture,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  side: THREE.DoubleSide
});

const windowZ = -2.48;
for (let i = 0; i < 5; i++) {
  const x = -0.65 + i * 1.72;
  plane(room, x + 0.86, 2.58, windowZ, 1.72, 5.0, glassMaterial);
  plane(room, x + 0.86, 2.58, windowZ + 0.012, 1.68, 4.92, reflectionMat);
}
const frameY = 2.58;
box(room, 3.68, 0.055, windowZ, 9.0, 0.11, 0.095, blackMetal, { cast: false });
box(room, 3.68, 5.105, windowZ, 9.0, 0.105, 0.095, blackMetal, { cast: false });
box(room, -0.72, frameY, windowZ, 0.11, 5.14, 0.095, blackMetal, { cast: false });
box(room, 8.08, frameY, windowZ, 0.11, 5.14, 0.095, blackMetal, { cast: false });
for (let i = 0; i <= 5; i++) {
  const x = -0.65 + i * 1.72;
  box(room, x, frameY, windowZ, 0.035, 5.0, 0.075, blackMetal, { cast: false });
}
box(room, 3.68, 0.23, windowZ, 9.0, 0.055, 0.16, blackMetal, { cast: false });

// Procedural night sky with a deep navy-to-charcoal gradient.
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 1024;
skyCanvas.height = 512;
const skyCtx = skyCanvas.getContext('2d');
const skyGradient = skyCtx.createLinearGradient(0, 0, 0, 512);
skyGradient.addColorStop(0, '#050a13');
skyGradient.addColorStop(0.42, '#101b2a');
skyGradient.addColorStop(0.76, '#293747');
skyGradient.addColorStop(1, '#394958');
skyCtx.fillStyle = skyGradient;
skyCtx.fillRect(0, 0, 1024, 512);
const skyTexture = new THREE.CanvasTexture(skyCanvas);
skyTexture.colorSpace = THREE.SRGBColorSpace;
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(190, 40, 24),
  new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false })
);
sky.position.set(0, 8, -40);
scene.add(sky);

// A unique facade atlas for each tower: softly lit windows, not a repeated flat grid.
function makeFacade(seed) {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const baseHue = Math.floor(205 + rand() * 18);
  ctx.fillStyle = 'hsl(' + baseHue + ', 17%, ' + (10 + rand() * 5) + '%)';
  ctx.fillRect(0, 0, 256, 512);

  const emission = document.createElement('canvas');
  emission.width = 256;
  emission.height = 512;
  const ectx = emission.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  const cols = 8 + Math.floor(rand() * 6);
  const rows = 22 + Math.floor(rand() * 14);
  const cellW = 256 / cols;
  const cellH = 512 / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cellW + cellW * 0.22;
      const y = row * cellH + cellH * 0.22;
      const w = cellW * (0.34 + rand() * 0.17);
      const h = cellH * (0.31 + rand() * 0.13);
      const lit = rand();
      if (lit > 0.73) {
        const warm = rand() > 0.3;
        const color = warm
          ? 'rgba(229,184,124,' + (0.48 + rand() * 0.38) + ')'
          : 'rgba(137,178,211,' + (0.38 + rand() * 0.42) + ')';
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
        ectx.fillStyle = warm ? 'rgba(255,185,104,0.86)' : 'rgba(131,183,225,0.70)';
        ectx.fillRect(x, y, w, h);
      } else {
        ctx.fillStyle = 'rgba(22,38,54,' + (0.52 + rand() * 0.22) + ')';
        ctx.fillRect(x, y, w, h);
      }
    }
  }
  // Very fine facade divisions and a few dark maintenance bands.
  ctx.fillStyle = 'rgba(3,8,14,0.55)';
  for (let x = 0; x < 256; x += 2) ctx.fillRect(x, 0, 0.7, 512);
  for (let y = 0; y < 512; y += 48) ctx.fillRect(0, y, 256, 1.2);

  const map = new THREE.CanvasTexture(canvas);
  const emissiveMap = new THREE.CanvasTexture(emission);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = emissiveMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return new THREE.MeshStandardMaterial({
    color: 0x9aa9b7,
    map,
    emissive: 0xffffff,
    emissiveMap,
    emissiveIntensity: 1.05,
    roughness: 0.72,
    metalness: 0.16
  });
}

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1103515245 + 12345) >>> 0;
    return value / 4294967296;
  };
}

const city = new THREE.Group();
scene.add(city);
const towerPositions = [
  [-38, -84, 13, 58, 10, 0], [-23, -65, 9, 43, 8, 1], [-9, -98, 15, 78, 12, 2],
  [8, -73, 11, 52, 9, 3], [25, -108, 16, 88, 13, 4], [43, -83, 12, 61, 10, 5],
  [-49, -119, 11, 66, 9, 1], [-31, -135, 18, 92, 14, 2], [-5, -145, 12, 72, 10, 5],
  [17, -139, 10, 57, 9, 3], [39, -143, 19, 96, 15, 4], [56, -118, 10, 48, 8, 1],
  [-57, -76, 9, 39, 8, 5], [-15, -58, 8, 35, 7, 3], [31, -57, 9, 46, 8, 2],
  [3, -166, 14, 83, 11, 0], [53, -166, 13, 74, 10, 4], [-39, -166, 12, 62, 9, 1]
];
city.position.y = -25;
towerPositions.forEach((spec, index) => {
  const [x, z, width, height, depth, style] = spec;
  const material = makeFacade(9241 + index * 97);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(x, 0, z);
  city.add(towerGroup);
  const main = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  main.position.y = height / 2;
  main.castShadow = false;
  main.receiveShadow = false;
  towerGroup.add(main);

  const roofMat = new THREE.MeshStandardMaterial({
    color: style % 2 ? 0x26313a : 0x1c2933,
    roughness: 0.46, metalness: 0.48
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.45, 0.42, depth + 0.45), roofMat);
  roof.position.y = height + 0.12;
  towerGroup.add(roof);

  // Distinct tower silhouettes: stepped crowns, terraces, corner cores and vertical fins.
  if (style === 0 || style === 4) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, height * 0.12, depth * 0.72), material);
    upper.position.set(width * 0.12, height * 0.94, 0);
    towerGroup.add(upper);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.34, 3.2, depth * 0.42), roofMat);
    crown.position.set(-width * 0.16, height + 2.0, 0);
    towerGroup.add(crown);
  } else if (style === 1) {
    for (let level = 1; level <= 4; level++) {
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(width + 1.0, 0.28, depth + 0.75), roofMat);
      balcony.position.set(0, height * (level / 5), 0);
      towerGroup.add(balcony);
    }
  } else if (style === 2) {
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, height * 0.72, depth + 1.1), material);
    sideWing.position.set(width * 0.42, height * 0.36, 0);
    towerGroup.add(sideWing);
    const setback = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, height * 0.18, depth * 0.8), roofMat);
    setback.position.set(-width * 0.1, height * 0.91, 0);
    towerGroup.add(setback);
  } else if (style === 3) {
    for (let fin = -2; fin <= 2; fin++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, height, 0.24), roofMat);
      rib.position.set(fin * width * 0.18, height / 2, depth / 2 + 0.12);
      towerGroup.add(rib);
    }
  } else {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.36, width * 0.48, 4.2, 6), roofMat);
    crown.position.y = height + 2.25;
    towerGroup.add(crown);
  }

  // Each tower gets a distinct material treatment and a visible podium at its base.
  const podiumHeight = 5 + (index % 4) * 1.4;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width * 1.45, podiumHeight, depth * 1.42), roofMat);
  podium.position.y = podiumHeight / 2;
  towerGroup.add(podium);

  if (index % 2 === 0) {
    const roofGarden = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.48, 0.18, depth * 0.4),
      new THREE.MeshStandardMaterial({ color: 0x34443b, roughness: 0.9 })
    );
    roofGarden.position.set(-width * 0.18, height + 0.42, 0);
    towerGroup.add(roofGarden);
  }
});

// Lower, denser residential blocks create depth between the towers and the horizon.
const lowBlocks = [];
const randCity = seeded(337);
for (let i = 0; i < 66; i++) {
  const x = -66 + randCity() * 132;
  const z = -36 - randCity() * 112;
  const w = 4 + randCity() * 9;
  const d = 4 + randCity() * 8;
  const h = 9 + randCity() * 24;
  const mat = makeFacade(7000 + i * 31);
  const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  block.position.set(x, h / 2, z);
  city.add(block);
  if (i % 4 === 0) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.2, d * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x27333b, roughness: 0.55, metalness: 0.4 }));
    roof.position.set(x, h + 0.5, z);
    city.add(roof);
  }
  lowBlocks.push(block);
}

// Distant aerial haze, layered softly behind the buildings.
function hazeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(155,177,195,0)');
  g.addColorStop(0.45, 'rgba(155,177,195,0.08)');
  g.addColorStop(0.72, 'rgba(165,184,198,0.28)');
  g.addColorStop(1, 'rgba(165,184,198,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  return new THREE.CanvasTexture(canvas);
}
const hazeMat = new THREE.MeshBasicMaterial({
  map: hazeTexture(),
  transparent: true,
  depthWrite: false,
  opacity: 0.58,
  side: THREE.DoubleSide,
  fog: false
});
const haze1 = plane(scene, 0, 9, -104, 140, 28, hazeMat);
const haze2Mat = hazeMat.clone();
haze2Mat.opacity = 0.3;
const haze2 = plane(scene, 0, 6, -79, 112, 19, haze2Mat);

// A distant city glow gives the skyline a natural luminous base.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 512;
glowCanvas.height = 256;
const glowCtx = glowCanvas.getContext('2d');
const glow = glowCtx.createRadialGradient(256, 160, 4, 256, 160, 190);
glow.addColorStop(0, 'rgba(177,157,128,0.24)');
glow.addColorStop(0.35, 'rgba(99,125,151,0.11)');
glow.addColorStop(1, 'rgba(20,35,50,0)');
glowCtx.fillStyle = glow;
glowCtx.fillRect(0, 0, 512, 256);
const cityGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 48),
  new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  })
);
cityGlow.position.set(0, 11, -129);
scene.add(cityGlow);

// Fine reflections on the glazing: a few soft vertical streaks near the room edge.
const edgeGlint = new THREE.MeshBasicMaterial({ color: 0x9cabb8, transparent: true, opacity: 0.16 });
for (let i = 0; i < 3; i++) {
  plane(room, 0.05 + i * 0.035, 2.55, windowZ + 0.023, 0.009, 4.4 - i * 0.3, edgeGlint);
}

// Small, diffuse city-facing cool fill keeps the interior/window boundary readable.
const windowFill = new THREE.PointLight(0x7b96b5, 1.15, 8, 2);
windowFill.position.set(1.2, 2.3, -1.2);
room.add(windowFill);

// Interaction: a very restrained look-around, retaining the intended fixed composition.
let dragging = false;
let pointerX = 0;
let pointerY = 0;
let lookX = 0;
let lookY = 0;
let targetX = 0;
let targetY = 0;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', event => {
  dragging = true;
  pointerX = event.clientX;
  pointerY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  const dx = event.clientX - pointerX;
  const dy = event.clientY - pointerY;
  pointerX = event.clientX;
  pointerY = event.clientY;
  targetX = THREE.MathUtils.clamp(targetX - dx * 0.0018, -0.22, 0.22);
  targetY = THREE.MathUtils.clamp(targetY + dy * 0.0014, -0.13, 0.13);
});
function stopDrag() { dragging = false; }
canvas.addEventListener('pointerup', stopDrag);
canvas.addEventListener('pointercancel', stopDrag);
canvas.addEventListener('lostpointercapture', stopDrag);
canvas.addEventListener('wheel', event => {
  camera.fov = THREE.MathUtils.clamp(camera.fov + event.deltaY * 0.012, 21, 34);
  camera.updateProjectionMatrix();
}, { passive: true });

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.45));
  renderer.setSize(w, h);
  composer.setSize(w, h);
}
addEventListener('resize', resize, { passive: true });

const clock = new THREE.Clock();
let started = false;
function render() {
  requestAnimationFrame(render);
  const elapsed = clock.getElapsedTime();
  lookX += (targetX - lookX) * 0.045;
  lookY += (targetY - lookY) * 0.045;
  const look = lookHome.clone();
  look.x += lookX * 18;
  look.y += lookY * 15;
  camera.lookAt(look);
  grainPass.uniforms.time.value = elapsed;
  lampLight.intensity = 24 + Math.sin(elapsed * 0.7) * 0.18;
  composer.render();
  if (!started) {
    started = true;
    requestAnimationFrame(() => loading.classList.add('done'));
  }
}
render();
