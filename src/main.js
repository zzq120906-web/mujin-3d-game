import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import layout from './city-layout.js';
import { createVectorCity } from './vector-city.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const mount = $('viewport');
const W = layout.width;
const D = layout.depth;
const HALF_W = W / 2;
const HALF_D = D / 2;
const layers = {
  buildings: new THREE.Group(),
  roads: new THREE.Group(),
  highway: new THREE.Group(),
  trees: new THREE.Group(),
  rail: new THREE.Group(),
  labels: new THREE.Group(),
  vectors: new THREE.Group()
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb7c2c0);
scene.fog = new THREE.Fog(0xb7c2c0, 2600, 6700);

const camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.5, 11000);
camera.position.set(W * 0.91, 1040, D * 1.02);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(HALF_W, 0, HALF_D);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.54;
controls.panSpeed = 0.72;
controls.zoomSpeed = 0.85;
controls.minDistance = 180;
controls.maxDistance = 6200;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minPolarAngle = 0.08;
controls.update();

const hemi = new THREE.HemisphereLight(0xe2edf1, 0x687063, 1.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b1, 2.2);
sun.position.set(-900, 1900, 1200);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -2200;
sun.shadow.camera.right = 2200;
sun.shadow.camera.top = 2500;
sun.shadow.camera.bottom = -2500;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 6500;
sun.shadow.bias = -0.00018;
scene.add(sun);
scene.add(sun.target);

const ambientFill = new THREE.DirectionalLight(0xa8c0d5, 0.38);
ambientFill.position.set(1100, 900, -1200);
scene.add(ambientFill);

function seeded(seed) {
  let value = seed >>> 0;
  return function () {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
const random = seeded(20261215);

function noiseTexture(base, size = 512, amount = 12000) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < amount; i++) {
    const shade = Math.floor(65 + Math.random() * 170);
    const alpha = 0.012 + Math.random() * 0.055;
    ctx.fillStyle = 'rgba(' + shade + ',' + shade + ',' + shade + ',' + alpha + ')';
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 0.35 + Math.random() * 2.2;
    ctx.fillRect(x, y, s, s);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return texture;
}

function addBox(parent, x, y, z, width, height, depth, material, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function makeTextTexture(text, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = options.width || 512;
  canvas.height = options.height || 128;
  const ctx = canvas.getContext('2d');
  if (options.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (options.border) {
    ctx.strokeStyle = options.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 ' + (options.fontSize || 46) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle = options.color || '#f5f1e8';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeSprite(text, scaleX, scaleY, options = {}) {
  const texture = makeTextTexture(text, options);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    opacity: options.opacity === undefined ? 0.96 : options.opacity
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);
  return sprite;
}

function createSky() {
  const geometry = new THREE.SphereGeometry(6800, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x829da9) },
      horizonColor: { value: new THREE.Color(0xd4d4c8) },
      lowerColor: { value: new THREE.Color(0xaaa99e) }
    },
    vertexShader:
      'varying vec3 vDirection;\n' +
      'void main() {\n' +
      '  vec4 worldPosition = modelMatrix * vec4(position, 1.0);\n' +
      '  vDirection = normalize(worldPosition.xyz - cameraPosition);\n' +
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n' +
      '}',
    fragmentShader:
      'uniform vec3 topColor;\n' +
      'uniform vec3 horizonColor;\n' +
      'uniform vec3 lowerColor;\n' +
      'varying vec3 vDirection;\n' +
      'void main() {\n' +
      '  float h = normalize(vDirection).y;\n' +
      '  vec3 color = mix(lowerColor, horizonColor, smoothstep(-0.18, 0.12, h));\n' +
      '  color = mix(color, topColor, smoothstep(0.12, 0.72, h));\n' +
      '  gl_FragColor = vec4(color, 1.0);\n' +
      '}'
  });
  const sky = new THREE.Mesh(geometry, material);
  sky.position.set(HALF_W, 0, HALF_D);
  sky.renderOrder = -20;
  scene.add(sky);
  return material;
}
const skyMaterial = createSky();

const groundTexture = noiseTexture('#aaa99f', 512, 26000);
groundTexture.repeat.set(15, 16);
const groundMaterial = new THREE.MeshStandardMaterial({
  color: 0xb8b6aa,
  map: groundTexture,
  roughness: 0.98,
  metalness: 0
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 260, D + 260), groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.position.set(HALF_W, -0.45, HALF_D);
ground.receiveShadow = true;
scene.add(ground);

const plotMaterial = new THREE.MeshStandardMaterial({ color: 0x9eaa91, roughness: 0.98 });
const plotGroup = new THREE.Group();
scene.add(plotGroup);

function addPlot(x, z, width, depth, color) {
  const mat = color ? new THREE.MeshStandardMaterial({ color, roughness: 0.96 }) : plotMaterial;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, -0.16, z);
  mesh.receiveShadow = true;
  plotGroup.add(mesh);
}

const sidewalkMaterial = new THREE.MeshStandardMaterial({ color: 0xb7b5ac, roughness: 0.88 });
const asphaltMaterial = new THREE.MeshStandardMaterial({
  color: 0x414646,
  map: noiseTexture('#414646', 256, 5000),
  roughness: 0.96
});
const laneMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d4c7, roughness: 0.7 });
const curbMaterial = new THREE.MeshStandardMaterial({ color: 0x898d86, roughness: 0.9 });
const roadNames = [];

function addRoadLine(road, horizontal = true, group = layers.roads) {
  const length = horizontal ? W : D;
  const width = road.width;
  const x = horizontal ? HALF_W : road.x;
  const z = horizontal ? road.z : HALF_D;
  addBox(group, x, 0.02, z,
    horizontal ? length : width, 0.18, horizontal ? width : length,
    asphaltMaterial, false, true);

  if (road.type !== 'highway') {
    const sidewalkWidth = road.type === 'arterial' ? 2.3 : 1.65;
    for (const side of [-1, 1]) {
      addBox(group,
        horizontal ? HALF_W : road.x + side * (width / 2 + sidewalkWidth / 2),
        0.075,
        horizontal ? road.z + side * (width / 2 + sidewalkWidth / 2) : HALF_D,
        horizontal ? length : sidewalkWidth,
        0.16,
        horizontal ? sidewalkWidth : length,
        sidewalkMaterial, false, true);
      addBox(group,
        horizontal ? HALF_W : road.x + side * (width / 2 + 0.12),
        0.14,
        horizontal ? road.z + side * (width / 2 + 0.12) : HALF_D,
        horizontal ? length : 0.22,
        0.18,
        horizontal ? 0.22 : length,
        curbMaterial, false, true);
    }
  }

  const major = road.type === 'arterial' || road.type === 'highway';
  if (road.type !== 'highway') {
    if (horizontal) {
      addBox(group, HALF_W, 0.125, road.z, length, 0.035, 0.18, laneMaterial, false, false);
      if (major && width > 19) {
        for (const side of [-1, 1]) {
          addBox(group, HALF_W, 0.126, road.z + side * width * 0.27, length, 0.025, 0.12, laneMaterial, false, false);
        }
      }
    } else {
      addBox(group, road.x, 0.125, HALF_D, 0.18, 0.035, length, laneMaterial, false, false);
      if (major && width > 18) {
        for (const side of [-1, 1]) {
          addBox(group, road.x + side * width * 0.27, 0.126, HALF_D, 0.12, 0.025, length, laneMaterial, false, false);
        }
      }
    }
  }

  if (road.name) roadNames.push({ name: road.name, x, z, horizontal });
}

function createRoadNetwork() {
  for (const road of layout.streetsEW) addRoadLine(road, true, layers.roads);
  for (const road of layout.streetsNS) {
    if (road.type !== 'highway') addRoadLine(road, false, layers.roads);
  }

  const hwy = layout.streetsNS.find((r) => r.type === 'highway');
  const x = hwy.x;
  addBox(layers.highway, x, 0.035, HALF_D, 15.5, 0.2, D + 10, asphaltMaterial, false, true);
  addBox(layers.highway, x + 18.2, 0.035, HALF_D, 15.5, 0.2, D + 10, asphaltMaterial, false, true);
  addBox(layers.highway, x + 9.0, 0.12, HALF_D, 2.5, 0.28, D + 10,
    new THREE.MeshStandardMaterial({ color: 0x6f7868, roughness: 0.9 }), false, true);

  const highwayLine = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.7 });
  for (const laneX of [x - 5.5, x, x + 5.5, x + 12.8, x + 18.2, x + 23.7]) {
    const edge = laneX === x - 5.5 || laneX === x + 23.7;
    if (edge) addBox(layers.highway, laneX, 0.16, HALF_D, 0.16, 0.035, D, highwayLine, false, false);
    else {
      for (let z = 20; z < D; z += 26) {
        addBox(layers.highway, laneX, 0.16, z + 6, 0.11, 0.035, 12, highwayLine, false, false);
      }
    }
  }
  for (const side of [-1, 1]) {
    const barrierX = side < 0 ? x - 8.2 : x + 26.5;
    addBox(layers.highway, barrierX, 0.9, HALF_D, 0.42, 1.35, D, curbMaterial, false, true);
    for (let z = 0; z < D; z += 18) {
      addBox(layers.highway, barrierX, 1.55, z, 0.18, 0.12, 12,
        new THREE.MeshStandardMaterial({ color: 0xc0c1b8, metalness: 0.48, roughness: 0.45 }), false, false);
    }
  }

  const canal = layout.canal;
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x548998, roughness: 0.24, metalness: 0.12,
    clearcoat: 0.75, clearcoatRoughness: 0.18
  });
  addBox(layers.highway, canal.x, -0.05, HALF_D, canal.width, 0.22, D, waterMat, false, true);
  for (const side of [-1, 1]) {
    addBox(layers.highway, canal.x + side * (canal.width / 2 + 2.2), 0.1, HALF_D,
      4.4, 0.55, D, new THREE.MeshStandardMaterial({ color: 0x888f7f, roughness: 0.95 }), false, true);
  }
  roadNames.push({ name: '八一干渠', x: canal.x, z: HALF_D, horizontal: false, water: true });

  for (const road of layout.streetsEW) {
    if (road.z > 160 && road.z < D - 120) addStreetFurniture(road.z, true, road.width);
  }
  for (const road of layout.streetsNS) {
    if (road.type !== 'highway') addStreetFurniture(road.x, false, road.width);
  }
  addHighwayName();
}

function addHighwayName() {
  const sprite = makeSprite('G15 沈海高速', 110, 19, {
    background: 'rgba(33,46,44,0.9)', border: '#d4b27e', color: '#f0e6d2', fontSize: 42
  });
  sprite.position.set(120, 48, 350);
  layers.labels.add(sprite);
}

const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x454c4a, metalness: 0.72, roughness: 0.34 });
const lampMaterial = new THREE.MeshStandardMaterial({
  color: 0xf4ddad,
  emissive: 0xffc66f,
  emissiveIntensity: 0.06,
  roughness: 0.4
});
const lampFixtures = [];

function addStreetFurniture(position, horizontal, roadWidth) {
  const start = 95;
  const end = horizontal ? W - 90 : D - 90;
  const step = 115;
  for (let t = start; t < end; t += step) {
    if (random() > 0.76) continue;
    const side = random() > 0.5 ? 1 : -1;
    const x = horizontal ? t : position + side * (roadWidth / 2 + 4.8);
    const z = horizontal ? position + side * (roadWidth / 2 + 4.8) : t;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 8.2, 7), poleMaterial);
    pole.position.set(x, 4.1, z);
    layers.roads.add(pole);
    addBox(layers.roads, x + (horizontal ? 0.8 : 0), 8.0, z + (horizontal ? 0 : 0.8),
      horizontal ? 1.8 : 0.15, 0.12, horizontal ? 0.15 : 1.8, poleMaterial, false, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6), lampMaterial);
    bulb.position.set(x + (horizontal ? 1.55 : 0), 7.95, z + (horizontal ? 0 : 1.55));
    layers.roads.add(bulb);
    lampFixtures.push(bulb);
  }
}

function createFacade(style, seed) {
  const palette = [
    { base: '#c5b9a4', frame: '#e0d5c2', glass: '#59727d' },
    { base: '#b97e72', frame: '#e4c1ad', glass: '#506c78' },
    { base: '#a9aaa4', frame: '#d4d2c9', glass: '#4c6573' },
    { base: '#d0c7b6', frame: '#ece5d5', glass: '#506d7b' },
    { base: '#9b9f9b', frame: '#c6cbc3', glass: '#52717b' },
    { base: '#c1b08e', frame: '#e3d1ad', glass: '#485e6a' }
  ];
  const colors = palette[style % palette.length];
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 256, 0);
  gradient.addColorStop(0, colors.base);
  gradient.addColorStop(0.5, colors.frame);
  gradient.addColorStop(1, colors.base);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 512);
  const glow = document.createElement('canvas');
  glow.width = 256; glow.height = 512;
  const gctx = glow.getContext('2d');
  gctx.fillStyle = '#000000';
  gctx.fillRect(0, 0, 256, 512);
  const rand = seeded(seed + 911 * (style + 1));
  const cols = style === 2 ? 5 : 7;
  const rows = style === 2 ? 9 : 13;
  const cellW = 256 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + cellW * 0.17;
      const y = r * cellH + cellH * 0.18;
      const ww = cellW * 0.62;
      const hh = cellH * 0.47;
      ctx.fillStyle = 'rgba(50,62,64,0.65)';
      ctx.fillRect(x - 2, y - 2, ww + 4, hh + 4);
      const lit = rand() > 0.83;
      ctx.fillStyle = colors.glass;
      ctx.fillRect(x, y, ww, hh);
      ctx.fillStyle = lit ? 'rgba(240,203,137,0.92)' : 'rgba(137,165,175,0.35)';
      ctx.fillRect(x + 1, y + 1, ww - 2, hh * 0.72);
      ctx.fillStyle = colors.frame;
      ctx.fillRect(x - 2, y + hh, ww + 4, 2.5);
      if (lit) {
        gctx.fillStyle = 'rgba(255,190,106,0.95)';
        gctx.fillRect(x, y, ww, hh);
      }
    }
  }
  for (let y = 0; y < 512; y += 42) {
    ctx.fillStyle = 'rgba(58,62,59,0.22)';
    ctx.fillRect(0, y, 256, 3);
  }
  if (style === 1) {
    ctx.fillStyle = 'rgba(88,57,50,0.32)';
    for (let y = 32; y < 512; y += 76) ctx.fillRect(0, y, 256, 7);
  }
  if (style === 3) {
    ctx.fillStyle = '#777a73';
    ctx.fillRect(0, 450, 256, 62);
    ctx.fillStyle = '#e7dec9';
    ctx.fillRect(0, 446, 256, 5);
  }

  const map = new THREE.CanvasTexture(canvas);
  const emissiveMap = new THREE.CanvasTexture(glow);
  map.colorSpace = emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = emissiveMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return new THREE.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.035,
    roughness: style === 2 ? 0.52 : 0.88,
    metalness: style === 2 ? 0.16 : 0.025
  });
}

const facadeMaterials = [
  createFacade(0, 11), createFacade(1, 22), createFacade(2, 33),
  createFacade(3, 44), createFacade(4, 55), createFacade(5, 66)
];
const roofMaterials = [
  new THREE.MeshStandardMaterial({ color: 0x716f69, roughness: 0.91 }),
  new THREE.MeshStandardMaterial({ color: 0x635e58, roughness: 0.91 }),
  new THREE.MeshStandardMaterial({ color: 0x77786f, roughness: 0.88 }),
  new THREE.MeshStandardMaterial({ color: 0x6d716b, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0x5b6464, roughness: 0.82 }),
  new THREE.MeshStandardMaterial({ color: 0x746e62, roughness: 0.88 })
];

function pointInRect(x, z, rect, pad = 0) {
  return x > rect.x - rect.width / 2 - pad && x < rect.x + rect.width / 2 + pad &&
    z > rect.z - rect.depth / 2 - pad && z < rect.z + rect.depth / 2 + pad;
}

const buildingData = [];
const styleBuckets = Array.from({ length: 6 }, () => []);
const roofBuckets = Array.from({ length: 6 }, () => []);
const balconyMatrices = [];
const acMatrices = [];
let generatedBuildingCount = 0;

function chooseStyle(kind, r) {
  if (kind === 'commercial') return r > 0.55 ? 2 : 5;
  if (kind === 'industrial') return 4;
  if (kind === 'school') return 3;
  if (kind === 'old') return r > 0.54 ? 1 : 0;
  return Math.floor(r * 4);
}

function addBuildingRecord(x, z, width, depth, floors, kind, seedValue) {
  const height = floors * 3.08 + 1.1;
  const style = chooseStyle(kind, random());
  const record = { x, z, width, depth, floors, height, style, kind, seed: seedValue };
  buildingData.push(record);
  styleBuckets[style].push(record);
  roofBuckets[style].push(record);
  if (style === 0 || style === 1 || style === 3) {
    const frontZ = z - depth / 2 - 0.35;
    const floorsForBalcony = Math.min(floors - 1, 5);
    for (let f = 1; f <= floorsForBalcony; f += 2) {
      const matrix = new THREE.Matrix4();
      const position = new THREE.Vector3(x, f * 3.08 + 1.3, frontZ);
      const scale = new THREE.Vector3(width * 0.73, 0.15, 0.65);
      matrix.compose(position, new THREE.Quaternion(), scale);
      balconyMatrices.push(matrix);
    }
  }
  if (random() > 0.72 && floors > 4) {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3(x + width * 0.18, height + 0.65, z + depth * 0.12);
    const scale = new THREE.Vector3(2.8, 1.3, 2.2);
    matrix.compose(position, new THREE.Quaternion(), scale);
    acMatrices.push(matrix);
  }
  generatedBuildingCount++;
}

function blockExcluded(x, z, width, depth) {
  const protectedRects = [
    { x: layout.landmarks.school.x, z: layout.landmarks.school.z, width: 250, depth: 200 },
    { x: layout.landmarks.station.x, z: layout.landmarks.station.z, width: 270, depth: 230 },
    ...layout.parks
  ];
  return protectedRects.some((rect) => pointInRect(x, z, rect, Math.max(width, depth) * 0.45));
}

function generateCityBuildings() {
  // Include the G15 corridor in block segmentation so no generated buildings overlap it.
  const xRoads = layout.streetsNS.map((r) => ({
    value: r.x,
    margin: r.type === 'highway' ? 34 : r.width / 2 + 8
  }));
  const zRoads = layout.streetsEW.map((r) => ({ value: r.z, margin: r.width / 2 + 8 }));
  const xBounds = [{ value: 0, margin: 10 }, ...xRoads, { value: W, margin: 10 }];
  const zBounds = [{ value: 0, margin: 8 }, ...zRoads, { value: D, margin: 8 }];

  for (let xi = 0; xi < xBounds.length - 1; xi++) {
    for (let zi = 0; zi < zBounds.length - 1; zi++) {
      const left = xBounds[xi].value + xBounds[xi].margin;
      const right = xBounds[xi + 1].value - xBounds[xi + 1].margin;
      const top = zBounds[zi].value + zBounds[zi].margin;
      const bottom = zBounds[zi + 1].value - zBounds[zi + 1].margin;
      const blockW = right - left;
      const blockD = bottom - top;
      if (blockW < 70 || blockD < 70) continue;
      const cx = (left + right) / 2;
      const cz = (top + bottom) / 2;
      if (blockExcluded(cx, cz, blockW, blockD)) continue;

      const area = blockW * blockD;
      const columns = blockW > 300 ? 3 : 2;
      const rows = blockD > 360 ? 3 : 2;
      for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows; r++) {
          const cellW = blockW / columns;
          const cellD = blockD / rows;
          const cellX = left + (c + 0.5) * cellW;
          const cellZ = top + (r + 0.5) * cellD;
          if (cellW < 45 || cellD < 45) continue;
          const count = area > 115000 ? (random() > 0.48 ? 2 : 1) : 1;
          for (let k = 0; k < count; k++) {
            const width = Math.min(cellW * (0.52 + random() * 0.2), 76);
            const depth = Math.min(cellD * (0.52 + random() * 0.2), 68);
            const offsetX = (random() - 0.5) * Math.max(0, cellW - width - 12);
            const offsetZ = (random() - 0.5) * Math.max(0, cellD - depth - 12);
            const floors = random() > 0.91 ? 10 + Math.floor(random() * 5) :
              4 + Math.floor(random() * 5);
            const closeToArterial = (xi % 3 === 0 || zi % 3 === 0);
            const kind = closeToArterial && random() > 0.6 ? 'commercial' :
              (random() > 0.88 ? 'old' : 'residential');
            const candidateX = cellX + offsetX;
            const candidateZ = cellZ + offsetZ;
            const overlapsSurveyedFootprint = importedBuildingBounds.some((bounds) =>
              candidateX + width / 2 + 5 > bounds.minX &&
              candidateX - width / 2 - 5 < bounds.maxX &&
              candidateZ + depth / 2 + 5 > bounds.minZ &&
              candidateZ - depth / 2 - 5 < bounds.maxZ
            );
            if (!overlapsSurveyedFootprint) {
              addBuildingRecord(candidateX, candidateZ, width, depth, floors, kind, xi * 1000 + zi * 100 + k);
            }
          }
        }
      }
    }
  }
}

function addInstancedSet(parent, geometry, material, records, buildMatrix) {
  if (!records.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, records.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.records = records;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  records.forEach((record, index) => {
    buildMatrix(dummy, record);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    const tint = new THREE.Color().setHSL(
      0.09 + (record.seed % 17) * 0.0015,
      0.08 + (record.seed % 9) * 0.005,
      0.86 + (record.seed % 7) * 0.008
    );
    mesh.setColorAt(index, tint);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

let importedBuildingBounds = [];
let buildingMeshes = [];
function buildInstancedBuildings() {
  generateCityBuildings();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const roofGeometry = new THREE.BoxGeometry(1, 1, 1);
  styleBuckets.forEach((records, style) => {
    const mesh = addInstancedSet(
      layers.buildings, geometry, facadeMaterials[style], records,
      (dummy, b) => {
        dummy.position.set(b.x, b.height / 2, b.z);
        dummy.scale.set(b.width, b.height, b.depth);
      }
    );
    if (mesh) buildingMeshes.push(mesh);
    addInstancedSet(
      layers.buildings, roofGeometry, roofMaterials[style], roofBuckets[style],
      (dummy, b) => {
        dummy.position.set(b.x, b.height + 0.18, b.z);
        dummy.scale.set(b.width + 1.6, 0.36, b.depth + 1.6);
      }
    );
  });

  const balconyMaterial = new THREE.MeshStandardMaterial({ color: 0xbfc0b8, roughness: 0.73, metalness: 0.08 });
  if (balconyMatrices.length) {
    const balconies = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), balconyMaterial, balconyMatrices.length);
    balconyMatrices.forEach((matrix, i) => balconies.setMatrixAt(i, matrix));
    balconies.castShadow = true;
    layers.buildings.add(balconies);
  }

  const acMaterial = new THREE.MeshStandardMaterial({ color: 0xe0ded4, roughness: 0.83, metalness: 0.06 });
  if (acMatrices.length) {
    const ac = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), acMaterial, acMatrices.length);
    acMatrices.forEach((matrix, i) => ac.setMatrixAt(i, matrix));
    layers.buildings.add(ac);
  }
}

const landmarkMaterials = {
  school: new THREE.MeshStandardMaterial({ color: 0xc5b19d, map: facadeMaterials[1].map, roughness: 0.86 }),
  station: new THREE.MeshStandardMaterial({ color: 0xd3c8b2, map: facadeMaterials[3].map, roughness: 0.7 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x547985, roughness: 0.24, metalness: 0.24, clearcoat: 0.7 }),
  sign: new THREE.MeshStandardMaterial({ color: 0xb8a58d, roughness: 0.68 })
};

function createSchool() {
  const school = layout.landmarks.school;
  const x = school.x;
  const z = school.z;
  const w = school.width;
  const d = school.depth;
  addPlot(x, z, w + 28, d + 28, 0x82977c);

  const fieldMaterial = new THREE.MeshStandardMaterial({ color: 0x687e60, roughness: 0.95 });
  const courtMaterial = new THREE.MeshStandardMaterial({ color: 0x986d62, roughness: 0.92 });
  const main = addBox(layers.buildings, x + 28, 9.0, z - 25, 94, 18, 34, landmarkMaterials.school, true, true);
  main.userData = { name: '雪松路小学', info: '桂花街138号 · 校园主教学楼' };
  addBox(layers.buildings, x - 50, 7.0, z + 18, 55, 14, 28, facadeMaterials[3], true, true);
  addBox(layers.buildings, x - 10, 0.18, z + 58, 92, 0.22, 40, fieldMaterial, false, true);
  addBox(layers.buildings, x + 63, 0.18, z + 52, 35, 0.22, 48, courtMaterial, false, true);
  for (let i = 0; i < 7; i++) {
    addBox(layers.buildings, x - 88 + i * 28, 1.2, z - 79, 0.7, 2.4, 0.7, poleMaterial, false, false);
  }
  addBox(layers.buildings, x, 2.5, z - 88, 190, 0.5, 2.2, poleMaterial, false, false);
  const sign = makeSprite('雪松路小学', 90, 19, {
    background: 'rgba(94,63,54,0.95)', border: '#e8d8c3', color: '#fff5e7', fontSize: 43
  });
  sign.position.set(x + 28, 20, z - 45);
  layers.labels.add(sign);
}

function createStation() {
  const station = layout.landmarks.station;
  const baseX = Math.min(station.x, W - 88);
  const z = station.z;
  addPlot(baseX, z, 220, 170, 0x99958a);

  const hall = addBox(layers.buildings, baseX, 9, z + 35, 135, 18, 48,
    landmarkMaterials.station, true, true);
  hall.userData = { name: '苏家屯站', info: '枫杨路1号 · 站房外观参考实景照片复刻' };

  // Long, symmetrical beige station hall with a glazed entrance frontage.
  const entranceGlass = new THREE.MeshPhysicalMaterial({
    color: 0x52717b, roughness: 0.22, metalness: 0.18,
    clearcoat: 0.72, clearcoatRoughness: 0.18, transparent: true, opacity: 0.92
  });
  addBox(layers.buildings, baseX, 9.2, z + 59.35, 106, 12.2, 0.48, entranceGlass, true, true);
  const doorFrame = new THREE.MeshStandardMaterial({ color: 0x5a625f, metalness: 0.55, roughness: 0.42 });
  for (let i = -4; i <= 4; i++) {
    addBox(layers.buildings, baseX + i * 12.2, 8.5, z + 59.75, 0.34, 11.2, 0.3, doorFrame, false, false);
  }
  addBox(layers.buildings, baseX, 16.0, z + 59.68, 108, 0.38, 0.34, landmarkMaterials.sign, false, false);

  // Central clock tower and the two tall vertical wings visible in station photographs.
  const tower = addBox(layers.buildings, baseX, 34, z + 35, 27, 34, 26,
    landmarkMaterials.sign, true, true);
  tower.userData = { name: '苏家屯站钟楼', info: '站房中央高钟楼，按公开实景外观重建' };
  for (const side of [-1, 1]) {
    const wing = addBox(layers.buildings, baseX + side * 31, 34, z + 48.0,
      10, 35, 3.2, landmarkMaterials.sign, true, true);
    wing.userData = { name: '苏家屯站立面塔墙', info: '站房左右对称的竖向立面构件' };
    addBox(layers.buildings, baseX + side * 31, 52, z + 48.0,
      13.5, 1.0, 3.8, landmarkMaterials.station, false, true);
  }

  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(5.8, 40), new THREE.MeshStandardMaterial({
    color: 0x23435a, roughness: 0.48, metalness: 0.12,
    emissive: 0x102536, side: THREE.DoubleSide
  }));
  clockFace.position.set(baseX, 41.2, z + 49.45);
  layers.buildings.add(clockFace);
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(5.95, 0.34, 8, 40), new THREE.MeshStandardMaterial({
    color: 0xd7c9af, metalness: 0.58, roughness: 0.38
  }));
  clockRim.position.set(baseX, 41.2, z + 49.55);
  layers.buildings.add(clockRim);
  const clockHandMaterial = new THREE.MeshStandardMaterial({ color: 0xf1e7d3 });
  const hourHand = addBox(layers.buildings, baseX, 41.6, z + 49.75, 0.22, 3.0, 0.12, clockHandMaterial, false, false);
  hourHand.rotation.z = -0.42;
  const minuteHand = addBox(layers.buildings, baseX + 0.55, 42.0, z + 49.78, 1.35, 0.18, 0.12, clockHandMaterial, false, false);
  minuteHand.rotation.z = 0.22;

  // A curved entrance canopy, using an extruded arch rather than a flat rectangular slab.
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-27, 0);
  canopyShape.lineTo(27, 0);
  canopyShape.lineTo(27, 3.5);
  canopyShape.quadraticCurveTo(0, 12, -27, 3.5);
  canopyShape.lineTo(-27, 0);
  const canopyGeometry = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 3.4, bevelEnabled: true, bevelSegments: 2, steps: 1,
    bevelSize: 0.22, bevelThickness: 0.16
  });
  const canopy = new THREE.Mesh(canopyGeometry, new THREE.MeshStandardMaterial({
    color: 0x858b88, roughness: 0.48, metalness: 0.35
  }));
  canopy.position.set(baseX, 12.4, z + 60.1);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  layers.buildings.add(canopy);

  const stairMaterial = new THREE.MeshStandardMaterial({ color: 0xb8b4a8, roughness: 0.9 });
  for (let step = 0; step < 5; step++) {
    addBox(layers.buildings, baseX, 0.35 + step * 0.28, z + 63.0 + step * 2.0,
      75 - step * 2.0, 0.55, 2.4, stairMaterial, false, true);
  }

  const stationSign = makeSprite('苏家屯站', 94, 21, {
    background: 'rgba(126,48,38,0.97)', border: '#e2d1b5', color: '#fff0d8', fontSize: 46
  });
  stationSign.position.set(baseX, 22.5, z + 65.0);
  layers.labels.add(stationSign);
  const ticketSign = makeSprite('售票室', 32, 9, {
    background: 'rgba(112,68,48,0.91)', border: '#d9c8ac', color: '#f4e8d8', fontSize: 30
  });
  ticketSign.position.set(baseX + 55, 12, z + 60.0);
  layers.labels.add(ticketSign);

  // Four platforms, multiple tracks, overhead catenary poles and canopy roofs.
  const platformMat = new THREE.MeshStandardMaterial({ color: 0xa8a79e, roughness: 0.9 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x777d79, roughness: 0.72, metalness: 0.18 });
  for (let i = 0; i < 4; i++) {
    const platformZ = z - 35 - i * 23;
    addBox(layers.rail, baseX - 70, 0.24, platformZ, 125, 0.45, 11, platformMat, false, true);
    addBox(layers.rail, baseX - 70, 5.3, platformZ, 126, 0.35, 7, canopyMat, false, true);
    for (let x = baseX - 125; x < baseX - 10; x += 18) {
      addBox(layers.rail, x, 3.0, platformZ, 0.24, 5.5, 0.24, poleMaterial, false, false);
    }
  }
  const label = makeSprite('苏家屯站 / 铁路枢纽', 145, 18, {
    background: 'rgba(30,42,43,0.88)', border: '#c6ac84', color: '#efe4d3', fontSize: 33
  });
  label.position.set(baseX - 15, 72, z - 180);
  layers.labels.add(label);
}

function createRailYard() {
  const station = layout.landmarks.station;
  const x0 = station.x - 430;
  const z0 = station.z - 620;
  const length = 1250;
  const railMat = new THREE.MeshStandardMaterial({ color: 0x666b69, metalness: 0.8, roughness: 0.35 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x514f4a, roughness: 0.88 });
  const sleeperGeometry = new THREE.BoxGeometry(5.0, 0.24, 1.4);
  const sleeperRecords = [];
  const trackCount = 15;
  for (let track = 0; track < trackCount; track++) {
    const x = x0 + track * 24;
    addBox(layers.rail, x - 1.05, 0.25, z0 + length / 2, 0.22, 0.22, length, railMat, false, true);
    addBox(layers.rail, x + 1.05, 0.25, z0 + length / 2, 0.22, 0.22, length, railMat, false, true);
    for (let z = z0 + 10; z < z0 + length; z += 7.5) sleeperRecords.push({ x, z });
  }
  const sleepers = new THREE.InstancedMesh(sleeperGeometry, sleeperMat, sleeperRecords.length);
  sleeperRecords.forEach((r, i) => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(r.x, 0.08, r.z);
    sleepers.setMatrixAt(i, matrix);
  });
  sleepers.castShadow = false;
  layers.rail.add(sleepers);

  for (let i = 0; i < 14; i++) {
    const x = x0 + i * 24;
    addBox(layers.rail, x, 8, z0 + length / 2, 0.35, 16, 0.35,
      new THREE.MeshStandardMaterial({ color: 0x777b76, metalness: 0.65, roughness: 0.5 }), false, false);
    addBox(layers.rail, x + 8, 15, z0 + length / 2, 16, 0.25, 0.25,
      new THREE.MeshStandardMaterial({ color: 0x81827c, metalness: 0.7, roughness: 0.45 }), false, false);
  }
}

function makeVasePier(x, z, height) {
  const points = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.8, 0),
    new THREE.Vector2(2.4, 0.6),
    new THREE.Vector2(1.3, height * 0.38),
    new THREE.Vector2(1.2, height * 0.76),
    new THREE.Vector2(2.7, height * 0.9),
    new THREE.Vector2(2.9, height),
    new THREE.Vector2(0, height)
  ];
  const geometry = new THREE.LatheGeometry(points, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0xb9b7ae, roughness: 0.74, metalness: 0.06
  });
  const pier = new THREE.Mesh(geometry, material);
  pier.position.set(x, 0, z);
  pier.castShadow = true;
  pier.receiveShadow = true;
  layers.highway.add(pier);
}

function createBridge() {
  const bridge = layout.bridge;
  const z = bridge.centerZ;
  const width = bridge.width;
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x555b59, roughness: 0.82 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xaaa99f, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x777f7b, metalness: 0.65, roughness: 0.38 });

  const start = bridge.startX;
  // The bridge deck reaches full clearance before crossing the G15 corridor.
  // The 535 m bridge body is kept level; the approach ramps sit outside this span.
  const rampUpEnd = 80;
  const mainEnd = rampUpEnd + bridge.mainSpan;
  const end = bridge.endX;

  function deckSegment(x1, x2, y1, y2) {
    const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const deck = addBox(layers.highway, (x1 + x2) / 2, (y1 + y2) / 2, z,
      length, 1.35, width, deckMat, true, true);
    deck.rotation.z = angle;
    const underside = addBox(layers.highway, (x1 + x2) / 2, (y1 + y2) / 2 - 1.04, z,
      length, 0.72, width - 3, concreteMat, true, true);
    underside.rotation.z = angle;
  }

  deckSegment(start, rampUpEnd, 1.1, bridge.deckHeight);
  deckSegment(rampUpEnd, mainEnd, bridge.deckHeight, bridge.deckHeight);
  deckSegment(mainEnd, end, bridge.deckHeight, 0.65);

  // Six-lane bridge deck: 24 m motor carriageway plus walking/non-motor margins.
  const marking = new THREE.MeshStandardMaterial({ color: 0xe8e1d0, roughness: 0.6 });
  const walkway = new THREE.MeshStandardMaterial({ color: 0xbab8ae, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const walkwayZ = z + side * 15.25;
    addBox(layers.highway, (start + end) / 2, bridge.deckHeight + 0.70, walkwayZ,
      end - start - 18, 0.08, 5.4, walkway, false, true);
    addBox(layers.highway, (start + end) / 2, bridge.deckHeight + 0.74, z + side * 12.0,
      end - start - 18, 0.025, 0.16, marking, false, false);

    const sideZ = z + side * (width / 2 - 0.7);
    addBox(layers.highway, (start + end) / 2, bridge.deckHeight + 1.25, sideZ,
      end - start, 1.15, 0.7, railMat, false, true);
    for (let x = start + 14; x < end; x += 9) {
      addBox(layers.highway, x, bridge.deckHeight + 1.8, sideZ, 0.18, 0.85, 0.6,
        railMat, false, false);
    }
  }
  // Dashed longitudinal lane markings across the six motor lanes.
  for (let x = start + 18; x < end - 12; x += 22) {
    for (const laneZ of [-8, -4, 0, 4, 8]) {
      addBox(layers.highway, x, bridge.deckHeight + 0.72, z + laneZ, 10, 0.025, 0.14, marking, false, false);
    }
  }

  // Flower-vase piers support the level bridge body; none stand in the highway clear zone.
  const pierXs = [165, 290, 420, 545];
  pierXs.forEach((x) => {
    makeVasePier(x, z, bridge.deckHeight - 1.05);
    addBox(layers.highway, x, bridge.deckHeight - 0.78, z, 18, 0.78, width + 1.8,
      concreteMat, true, true);
  });

  const name = makeSprite('雪松路跨线桥 · 双向六车道', 185, 20, {
    background: 'rgba(38,48,46,0.93)', border: '#d5b47e', color: '#f4ead7', fontSize: 34
  });
  name.position.set(620, 25, z + 29);
  layers.labels.add(name);
}

function createParkArea(park) {
  const x = park.x, z = park.z, w = park.width, d = park.depth;
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x718d65, roughness: 0.98 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(w, d), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(x, -0.04, z);
  grass.receiveShadow = true;
  layers.trees.add(grass);

  const pathMaterial = new THREE.MeshStandardMaterial({ color: 0xc2b9a4, roughness: 0.94 });
  addBox(layers.trees, x, 0.08, z, w * 0.82, 0.14, 2.8, pathMaterial, false, true);
  addBox(layers.trees, x, 0.08, z, 2.8, 0.14, d * 0.76, pathMaterial, false, true);
  for (let i = 0; i < 6; i++) {
    const benchX = x - w * 0.31 + i * w * 0.12;
    addBox(layers.trees, benchX, 0.6, z + d * 0.2, 3.2, 0.55, 0.9,
      new THREE.MeshStandardMaterial({ color: 0x6b5741, roughness: 0.8 }), false, true);
  }

  if (park.water) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshPhysicalMaterial({
      color: 0x5c94a0, roughness: 0.22, metalness: 0.08, clearcoat: 0.82, clearcoatRoughness: 0.14
    }));
    water.rotation.x = -Math.PI / 2;
    water.scale.set(w * 0.36, d * 0.28, 1);
    water.position.set(x + 20, 0.015, z - 5);
    layers.trees.add(water);
    addBox(layers.trees, x, 0.12, z - d * 0.36, w * 0.76, 0.18, 3.2, pathMaterial, false, false);
  }

  const label = makeSprite(park.name, 90, 14, {
    background: 'rgba(42,65,48,0.88)', border: '#b9c6a4', color: '#f2f1e7', fontSize: 32
  });
  label.position.set(x, 22, z - d / 2 - 12);
  layers.labels.add(label);
}

function createTrees() {
  const trunkGeometry = new THREE.CylinderGeometry(0.42, 0.65, 5.2, 7);
  const crownGeometry = new THREE.IcosahedronGeometry(1, 1);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x64503a, roughness: 0.95 });
  const foliageMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x385e42, roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: 0x52744d, roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: 0x6b8655, roughness: 0.96 })
  ];
  const treePositions = [];

  layout.parks.forEach((park) => {
    const count = Math.round((park.width * park.depth) / 850);
    for (let i = 0; i < count; i++) {
      treePositions.push({
        x: park.x + (random() - 0.5) * park.width * 0.86,
        z: park.z + (random() - 0.5) * park.depth * 0.84,
        scale: 0.78 + random() * 0.56,
        style: Math.floor(random() * 3)
      });
    }
  });

  for (const road of layout.streetsEW) {
    for (let x = 75; x < W - 60; x += 38) {
      if (random() > 0.16) treePositions.push({
        x, z: road.z + (random() > 0.5 ? 1 : -1) * (road.width / 2 + 6),
        scale: 0.65 + random() * 0.45, style: Math.floor(random() * 3)
      });
    }
  }
  for (const road of layout.streetsNS) {
    if (road.type === 'highway') continue;
    for (let z = 75; z < D - 70; z += 48) {
      if (random() > 0.3) treePositions.push({
        x: road.x + (random() > 0.5 ? 1 : -1) * (road.width / 2 + 5),
        z, scale: 0.6 + random() * 0.48, style: Math.floor(random() * 3)
      });
    }
  }

  const trunkMesh = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treePositions.length);
  const crownMeshes = foliageMaterials.map((material, styleIndex) =>
    new THREE.InstancedMesh(crownGeometry, material, treePositions.filter((tree) => tree.style === styleIndex).length)
  );
  const crownCounts = [0, 0, 0];
  const dummy = new THREE.Object3D();
  treePositions.forEach((tree, index) => {
    dummy.position.set(tree.x, 2.55 * tree.scale, tree.z);
    dummy.scale.set(tree.scale, tree.scale, tree.scale);
    dummy.rotation.set(0, random() * Math.PI, 0);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(index, dummy.matrix);
    const canopy = new THREE.Object3D();
    canopy.position.set(tree.x, 6.0 * tree.scale, tree.z);
    canopy.scale.set(4.5 * tree.scale, 5.2 * tree.scale, 4.3 * tree.scale);
    canopy.rotation.y = random() * Math.PI;
    canopy.updateMatrix();
    const slot = crownCounts[tree.style]++;
    crownMeshes[tree.style].setMatrixAt(slot, canopy.matrix);
  });
  trunkMesh.castShadow = true;
  crownMeshes.forEach((mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; });
  layers.trees.add(trunkMesh, ...crownMeshes);
  return treePositions.length;
}

function createCars() {
  const bodyGeometry = new THREE.BoxGeometry(1, 1, 1);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.18 });
  const roofGeometry = new THREE.BoxGeometry(1, 1, 1);
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x353d3f, roughness: 0.48, metalness: 0.12 });
  const cars = [];
  for (let i = 0; i < 105; i++) {
    const horizontal = random() > 0.45;
    const road = horizontal
      ? layout.streetsEW[Math.floor(random() * (layout.streetsEW.length - 1))]
      : layout.streetsNS[Math.floor(random() * (layout.streetsNS.length - 1)) + 1];
    const t = random() * (horizontal ? W : D);
    const offset = (random() - 0.5) * Math.min(road.width * 0.55, 8);
    cars.push({
      x: horizontal ? t : road.x + offset,
      z: horizontal ? road.z + offset : t,
      horizontal,
      color: new THREE.Color().setHSL(random(), 0.18 + random() * 0.26, 0.34 + random() * 0.38)
    });
  }
  const bodyMesh = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, cars.length);
  const roofMesh = new THREE.InstancedMesh(roofGeometry, roofMaterial, cars.length);
  const dummy = new THREE.Object3D();
  cars.forEach((car, i) => {
    const yaw = car.horizontal ? 0 : Math.PI / 2;
    dummy.position.set(car.x, 1.05, car.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(8.4, 1.55, 3.4);
    dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, dummy.matrix);
    bodyMesh.setColorAt(i, car.color);
    dummy.position.set(car.x, 2.05, car.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(4.3, 1.1, 2.7);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);
  });
  bodyMesh.castShadow = true;
  roofMesh.castShadow = true;
  layers.roads.add(bodyMesh, roofMesh);
}

function createRoadLabels() {
  roadNames.forEach((road) => {
    const label = makeSprite(road.name, road.water ? 78 : 64, 11, {
      background: road.water ? 'rgba(49,92,101,0.88)' : 'rgba(42,52,51,0.86)',
      border: road.water ? '#a6c8ca' : '#c1b495',
      color: '#f2eee5',
      fontSize: 31,
      opacity: 0.82
    });
    label.position.set(road.x, 26, road.z);
    if (!road.horizontal) label.material.rotation = Math.PI / 2;
    layers.labels.add(label);
  });
  const north = makeSprite('白松路 · 北侧边界', 145, 16, {
    background: 'rgba(37,49,47,0.9)', border: '#d4b27e', color: '#f3eadc', fontSize: 35
  });
  north.position.set(W / 2, 27, 55);
  layers.labels.add(north);
  const south = makeSprite('金桂路 · 南侧边界', 140, 16, {
    background: 'rgba(37,49,47,0.9)', border: '#d4b27e', color: '#f3eadc', fontSize: 35
  });
  south.position.set(W / 2, 27, D - 45);
  layers.labels.add(south);
}

function addBoundary() {
  const borderMat = new THREE.LineBasicMaterial({ color: 0xb58f60, transparent: true, opacity: 0.85 });
  const points = [
    new THREE.Vector3(5, 0.2, 5),
    new THREE.Vector3(W - 5, 0.2, 5),
    new THREE.Vector3(W - 5, 0.2, D - 5),
    new THREE.Vector3(5, 0.2, D - 5),
    new THREE.Vector3(5, 0.2, 5)
  ];
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), borderMat);
  scene.add(line);
}

function addClouds() {
  const cloudGroup = new THREE.Group();
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xf1eee5, transparent: true, opacity: 0.29,
    roughness: 1, depthWrite: false
  });
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cloudMaterial);
    cloud.position.set(random() * W, 420 + random() * 250, random() * D);
    cloud.scale.set(90 + random() * 190, 10 + random() * 16, 36 + random() * 80);
    cloudGroup.add(cloud);
  }
  scene.add(cloudGroup);
  return cloudGroup;
}
const clouds = addClouds();

async function buildScene() {
  let vectorStats = null;
  try {
    const response = await fetch('/data/sujiatun-city.geojson', { cache: 'no-store' });
    if (response.ok) {
      const geojson = await response.json();
      vectorStats = createVectorCity(THREE, geojson, layers.vectors, {
        west: layout.coordinateReference.west,
        north: layout.coordinateReference.north,
        longitudeMeters: layout.coordinateReference.longitudeMeters,
        latitudeMeters: layout.coordinateReference.latitudeMeters
      });
      importedBuildingBounds = vectorStats.buildingBounds || [];
    }
  } catch (error) {
    console.info('Offline vector package not present; using deterministic fallback geometry.', error);
  }

  const hasVectorBuildings = vectorStats && vectorStats.buildings > 0;
  const vectorBuildingCoverageSufficient = hasVectorBuildings && vectorStats.buildings >= 650;
  const hasVectorRoads = vectorStats && vectorStats.roads > 0;
  const hasVectorRail = vectorStats && vectorStats.railways > 0;
  const hasVectorParks = vectorStats && vectorStats.parks > 0;
  if (!hasVectorRoads) createRoadNetwork();
  if (!hasVectorParks) layout.parks.forEach(createParkArea);
  if (!vectorBuildingCoverageSufficient) buildInstancedBuildings();
  createSchool();
  createStation();
  if (!hasVectorRail) createRailYard();
  createBridge();
  const treeCount = createTrees();
  createCars();
  createRoadLabels();
  addBoundary();

  Object.values(layers).forEach((group) => scene.add(group));
  const buildingCount = vectorBuildingCoverageSufficient ? vectorStats.buildings : generatedBuildingCount + (hasVectorBuildings ? vectorStats.buildings : 0) + 7;
  const roadCount = hasVectorRoads ? vectorStats.roads : layout.streetsEW.length + layout.streetsNS.length;
  $('building-count').textContent = String(buildingCount);
  $('tree-count').textContent = String(treeCount);
  $('road-count').textContent = String(roadCount);
  if (vectorStats) {
    $('model-note').textContent = '已载入本地矢量数据：' + vectorStats.buildings +
      ' 栋 OSM 建筑轮廓、' + vectorStats.roads + ' 条道路、' + vectorStats.railways +
      ' 条铁路、' + vectorStats.parks + ' 处绿地。建筑数据覆盖不足的街区由程序化楼体补齐，已避开实测建筑轮廓；数据随网站静态部署，不在运行时请求地图服务。';
    showToast('本地矢量城市数据已载入。');
  } else {
    $('model-note').textContent = '本地矢量包尚未安装，当前使用程序化模型。没有在线地图瓦片，也不依赖运行时地图接口。';
  }
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;
renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerDown = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pointerDown) return;
  const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  pointerDown = null;
  if (moved > 6) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const intersections = raycaster.intersectObjects(layers.buildings.children, false);
  if (!intersections.length) return;
  const hit = intersections[0];
  const object = hit.object;
  let title = '城市建筑';
  let detail = '程序化生成的楼体模型';
  if (object.userData && object.userData.name) {
    title = object.userData.name;
    detail = object.userData.info || '场景地标';
  } else if (object.isInstancedMesh && hit.instanceId !== undefined) {
    const record = object.userData.records?.[hit.instanceId] || null;
    if (record) {
      title = record.kind === 'commercial' ? '沿街商业建筑' :
        record.kind === 'old' ? '老旧社区楼栋' : '居住建筑';
      detail = record.floors + ' 层 · 模型估算高度约 ' + record.height.toFixed(1) +
        ' 米 · 占地约 ' + Math.round(record.width) + ' × ' + Math.round(record.depth) + ' 米';
    }
  }
  $('selection-name').textContent = title;
  $('selection-info').textContent = detail;
  $('selection').classList.remove('hidden');
});
$('close-selection').addEventListener('click', () => $('selection').classList.add('hidden'));

function setLayer(id, visible) {
  const group = layers[id];
  if (group) group.visible = visible;
}
[
  ['layer-buildings', 'buildings'],
  ['layer-roads', 'roads'],
  ['layer-highway', 'highway'],
  ['layer-trees', 'trees'],
  ['layer-rail', 'rail'],
  ['layer-labels', 'labels']
].forEach(([controlId, groupId]) => {
  $(controlId).addEventListener('change', (event) => setLayer(groupId, event.target.checked));
});

function describeTime(minutes) {
  const hour = Math.floor(minutes / 60);
  if (hour < 5) return '深夜 · 蓝调夜空';
  if (hour < 7) return '清晨 · 日出过渡';
  if (hour < 10) return '上午 · 柔和日光';
  if (hour < 15) return '正午 · 高角度日光';
  if (hour < 17) return '下午 · 暖色斜射光';
  if (hour < 19) return '黄昏 · 金色夕照';
  if (hour < 22) return '夜晚 · 城市灯光';
  return '深夜 · 蓝调夜空';
}
let currentTime = 990;
const skyColors = {
  dayTop: new THREE.Color(0x7897aa),
  dayHorizon: new THREE.Color(0xe4d9c3),
  dayLow: new THREE.Color(0xbbb8a9),
  nightTop: new THREE.Color(0x091522),
  nightHorizon: new THREE.Color(0x293949),
  nightLow: new THREE.Color(0x202b32),
  sunriseTop: new THREE.Color(0x5d7895),
  sunriseHorizon: new THREE.Color(0xd28f68),
  sunriseLow: new THREE.Color(0xc69c7a)
};

function updateLighting(minutes) {
  currentTime = Math.max(0, Math.min(1439, minutes));
  const hour = currentTime / 60;
  const dayFactor = Math.max(0, Math.sin(Math.PI * (hour - 6) / 13));
  const nightFactor = 1 - dayFactor;
  const sunriseTint = hour >= 5 && hour < 8 ? 1 - Math.abs(hour - 6.5) / 1.5 :
    hour >= 16.5 && hour < 20 ? 1 - Math.abs(hour - 18.25) / 1.75 : 0;
  const azimuth = (hour / 24) * Math.PI * 2;
  const sunX = Math.cos(azimuth) * 2300;
  const sunZ = Math.sin(azimuth) * 2300;
  sun.position.set(HALF_W + sunX, 420 + dayFactor * 1900, HALF_D + sunZ);
  sun.target.position.set(HALF_W, 0, HALF_D);
  sun.intensity = 0.12 + dayFactor * 2.0;
  sun.color.copy(new THREE.Color(0x9db8d0).lerp(new THREE.Color(0xffd39a), sunriseTint * 0.8 + dayFactor * 0.2));
  hemi.intensity = 0.32 + dayFactor * 1.18;
  hemi.color.copy(new THREE.Color(0x5d7590).lerp(new THREE.Color(0xd9e5ea), dayFactor));
  hemi.groundColor.copy(new THREE.Color(0x17222a).lerp(new THREE.Color(0x6e7163), dayFactor));
  ambientFill.intensity = 0.12 + dayFactor * 0.38;

  const top = skyColors.nightTop.clone().lerp(skyColors.dayTop, dayFactor);
  const horizon = skyColors.nightHorizon.clone().lerp(skyColors.dayHorizon, dayFactor);
  const low = skyColors.nightLow.clone().lerp(skyColors.dayLow, dayFactor);
  if (sunriseTint > 0) {
    horizon.lerp(skyColors.sunriseHorizon, sunriseTint * 0.68);
    top.lerp(skyColors.sunriseTop, sunriseTint * 0.27);
    low.lerp(skyColors.sunriseLow, sunriseTint * 0.44);
  }
  skyMaterial.uniforms.topColor.value.copy(top);
  skyMaterial.uniforms.horizonColor.value.copy(horizon);
  skyMaterial.uniforms.lowerColor.value.copy(low);
  scene.fog.color.copy(low.clone().lerp(horizon, 0.3));

  facadeMaterials.forEach((material) => {
    material.emissiveIntensity = 0.015 + nightFactor * 0.95;
  });
  lampFixtures.forEach((bulb) => {
    bulb.material.emissiveIntensity = 0.04 + nightFactor * 2.5;
  });

  const hh = String(Math.floor(currentTime / 60)).padStart(2, '0');
  const mm = String(currentTime % 60).padStart(2, '0');
  $('time-value').textContent = hh + ':' + mm;
  $('time-caption').textContent = describeTime(currentTime);
  $('time-slider').value = String(currentTime);
  document.querySelectorAll('[data-time]').forEach((button) => {
    button.classList.toggle('active', Number(button.dataset.time) === Math.round(currentTime / 5) * 5);
  });
}
$('time-slider').addEventListener('input', (event) => updateLighting(Number(event.target.value)));
document.querySelectorAll('[data-time]').forEach((button) => {
  button.addEventListener('click', () => updateLighting(Number(button.dataset.time)));
});

function resetView() {
  camera.position.set(W * 0.91, 1040, D * 1.02);
  controls.target.set(HALF_W, 0, HALF_D);
  controls.update();
}
$('reset-view').addEventListener('click', resetView);
$('view-home').addEventListener('click', resetView);
$('zoom-in').addEventListener('click', () => {
  controls.dollyIn(1.25);
  controls.update();
});
$('zoom-out').addEventListener('click', () => {
  controls.dollyOut(1.25);
  controls.update();
});
$('view-top').addEventListener('click', () => {
  camera.position.set(HALF_W, 4200, HALF_D + 20);
  controls.target.set(HALF_W, 0, HALF_D);
  controls.update();
});
$('fullscreen').addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    showToast('浏览器未允许全屏显示。');
  }
});

let toastTimer = 0;
function showToast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => $('toast').classList.remove('visible'), 3000);
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
}
window.addEventListener('resize', resize, { passive: true });

async function initializeCityScene() {
  try {
    await buildScene();
    updateLighting(currentTime);
    $('loading').classList.add('finished');
    showToast('苏家屯三维场景已在本地生成，无需连接地图数据服务。');
  } catch (error) {
    console.error('City model generation failed:', error);
    $('loading').innerHTML = '<div class="loading-error">!</div><div><strong>三维场景生成失败</strong><span>请刷新页面，或更换支持 WebGL 的浏览器。</span></div>';
  }
}
initializeCityScene();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  controls.update();
  clouds.position.x = Math.sin(elapsed * 0.012) * 24;
  renderer.render(scene, camera);
}
animate();

window.addEventListener('contextmenu', (event) => {
  if (event.target === renderer.domElement) event.preventDefault();
});
