import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

const BOUNDS = { west: 123.3200, south: 41.6450, east: 123.354298, north: 41.6740 };
const HOME = { center: [123.3392, 41.6598], zoom: 14.45, pitch: 58, bearing: -18 };
const $ = (id) => document.getElementById(id);
const loadingCard = $('loading-card');
const loadingTitle = $('loading-title');
const loadingMessage = $('loading-message');
const dataState = $('data-state');
const toast = $('toast');
let toastTimer = 0;

function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3400);
}
function setLoading(title, message) {
  loadingTitle.textContent = title;
  loadingMessage.textContent = message;
  loadingCard.classList.remove('hidden');
}
function finishLoading() { loadingCard.classList.add('hidden'); }

const map = new maplibregl.Map({
  container: 'map',
  center: HOME.center,
  zoom: HOME.zoom,
  pitch: HOME.pitch,
  bearing: HOME.bearing,
  maxPitch: 78,
  minZoom: 12,
  maxZoom: 19,
  maxBounds: [[BOUNDS.west - 0.004, BOUNDS.south - 0.004], [BOUNDS.east + 0.004, BOUNDS.north + 0.004]],
  attributionControl: false,
  antialias: true,
  cooperativeGestures: false,
  style: {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      osmRaster: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© OpenStreetMap contributors'
      }
    },
    layers: [{
      id: 'base-map',
      type: 'raster',
      source: 'osmRaster',
      paint: { 'raster-opacity': 1, 'raster-fade-duration': 180, 'raster-brightness-min': 0.08, 'raster-brightness-max': 1 }
    }],
    light: { anchor: 'map', color: '#fff0d7', intensity: 0.72, position: [1.35, 210, 48] }
  }
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showCompass: false }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');

function rectangleFeature(bounds) {
  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { name: '项目边界示意' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [bounds.west, bounds.south], [bounds.east, bounds.south],
          [bounds.east, bounds.north], [bounds.west, bounds.north], [bounds.west, bounds.south]
        ]]
      }
    }]
  };
}
function closeRing(coords) {
  if (!coords || coords.length < 3) return null;
  const ring = coords.slice();
  const first = ring[0], last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
  return ring.length >= 4 ? ring : null;
}
function parseHeight(tags) {
  const direct = Number.parseFloat(String(tags.height || '').replace(',', '.'));
  if (Number.isFinite(direct) && direct > 1 && direct < 220) return direct;
  const levels = Number.parseFloat(String(tags['building:levels'] || tags.levels || '').replace(',', '.'));
  if (Number.isFinite(levels) && levels > 0 && levels < 70) return Math.max(3.2, levels * 3.15);
  const type = String(tags.building || '').toLowerCase();
  if (['school', 'university', 'hospital', 'commercial', 'retail'].includes(type)) return 12;
  if (['industrial', 'warehouse'].includes(type)) return 8;
  return 9.5;
}
function wayCoords(element) {
  return (element.geometry || []).map((point) => [point.lon, point.lat]);
}
function pointInRing(point, ring) {
  let inside = false;
  const x = point[0], y = point[1];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    const cross = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 0.0000001) + xi);
    if (cross) inside = !inside;
  }
  return inside;
}
function seededRandom(seed) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}
function makeTreeIcon() {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(31,58,45,0.88)';
  ctx.beginPath(); ctx.arc(32, 26, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(68,105,72,0.94)';
  ctx.beginPath(); ctx.arc(22, 31, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(103,135,85,0.9)';
  ctx.beginPath(); ctx.arc(39, 33, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#71553c'; ctx.fillRect(29, 39, 6, 18);
  return ctx.getImageData(0, 0, 64, 64);
}

function buildGeoJSON(elements) {
  const buildings = [], roads = [], rails = [], parks = [], waters = [];
  let idSeed = 1;
  for (const element of elements) {
    if (element.type !== 'way' || !element.tags || !element.geometry) continue;
    const tags = element.tags, coords = wayCoords(element);
    if (coords.length < 2) continue;
    if (tags.building && tags.building !== 'no') {
      const ring = closeRing(coords);
      if (ring) buildings.push({
        type: 'Feature', id: element.id || idSeed++,
        properties: {
          height: parseHeight(tags), category: String(tags.building),
          levels: String(tags['building:levels'] || tags.levels || ''),
          name: String(tags.name || ''), material: String(tags['building:material'] || '')
        },
        geometry: { type: 'Polygon', coordinates: [ring] }
      });
    }
    if (tags.highway) roads.push({
      type: 'Feature', id: element.id || idSeed++,
      properties: {
        highway: String(tags.highway), name: String(tags.name || ''),
        lanes: Number.parseInt(tags.lanes || '0', 10) || 0,
        bridge: String(tags.bridge || ''), layer: Number.parseInt(tags.layer || '0', 10) || 0,
        surface: String(tags.surface || '')
      },
      geometry: { type: 'LineString', coordinates: coords }
    });
    if (tags.railway && tags.railway !== 'abandoned') rails.push({
      type: 'Feature', id: element.id || idSeed++,
      properties: { railway: String(tags.railway), name: String(tags.name || '') },
      geometry: { type: 'LineString', coordinates: coords }
    });
    const green = tags.leisure === 'park' || tags.landuse === 'grass' || tags.landuse === 'forest' ||
      tags.landuse === 'recreation_ground' || tags.natural === 'wood' || tags.landuse === 'village_green';
    const water = tags.natural === 'water' || Boolean(tags.waterway) || tags.landuse === 'reservoir';
    if (green || water) {
      const ring = closeRing(coords);
      if (ring) {
        const feature = {
          type: 'Feature', id: element.id || idSeed++,
          properties: { kind: water ? 'water' : 'green', name: String(tags.name || '') },
          geometry: { type: 'Polygon', coordinates: [ring] }
        };
        (water ? waters : parks).push(feature);
      }
    }
  }

  const treeFeatures = [];
  const random = seededRandom(20261215);
  for (const park of parks) {
    const ring = park.geometry.coordinates[0];
    const xs = ring.map((point) => point[0]), ys = ring.map((point) => point[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const roughArea = Math.abs((maxX - minX) * (maxY - minY));
    const count = Math.min(95, Math.max(6, Math.round(roughArea * 1200000)));
    let placed = 0, attempts = 0;
    while (placed < count && attempts < count * 18) {
      attempts++;
      const point = [minX + random() * (maxX - minX), minY + random() * (maxY - minY)];
      if (!pointInRing(point, ring)) continue;
      treeFeatures.push({
        type: 'Feature', properties: { variant: placed % 3 },
        geometry: { type: 'Point', coordinates: point }
      });
      placed++;
    }
  }
  return {
    buildings: { type: 'FeatureCollection', features: buildings },
    roads: { type: 'FeatureCollection', features: roads },
    rails: { type: 'FeatureCollection', features: rails },
    parks: { type: 'FeatureCollection', features: parks },
    waters: { type: 'FeatureCollection', features: waters },
    trees: { type: 'FeatureCollection', features: treeFeatures }
  };
}
function setGeoSource(id, data) {
  const source = map.getSource(id);
  if (source) source.setData(data);
}
function addCityLayers() {
  map.addSource('city-boundary', { type: 'geojson', data: rectangleFeature(BOUNDS) });
  map.addLayer({
    id: 'boundary-line', type: 'line', source: 'city-boundary',
    paint: { 'line-color': '#c99d65', 'line-width': 2.2, 'line-dasharray': [2.2, 1.7], 'line-opacity': 0.92 }
  });
  map.addSource('parks', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'parks-fill', type: 'fill', source: 'parks', paint: { 'fill-color': '#64866b', 'fill-opacity': 0.54 } });
  map.addLayer({ id: 'parks-outline', type: 'line', source: 'parks', paint: { 'line-color': '#789579', 'line-width': 1.1, 'line-opacity': 0.65 } });
  map.addSource('waters', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'water-areas', type: 'fill', source: 'waters', paint: { 'fill-color': '#6e9eaf', 'fill-opacity': 0.82 } });
  map.addSource('buildings', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings', minzoom: 13,
    paint: {
      'fill-extrusion-color': [
        'match', ['get', 'category'],
        'industrial', '#a3a29a', 'warehouse', '#aaa79b', 'commercial', '#b9a68e',
        'retail', '#c0ae96', 'school', '#bcae9d', 'hospital', '#b8b6a8', '#b2afa7'
      ],
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': 0.96,
      'fill-extrusion-vertical-gradient': true
    }
  });
  map.addSource('roads', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'roads-casing', type: 'line', source: 'roads',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#4a4b48',
      'line-width': ['match', ['get', 'highway'], 'motorway', 15, 'trunk', 13, 'primary', 10, 'secondary', 8, 'tertiary', 6, 'residential', 4.2, 3],
      'line-opacity': 0.68
    }
  });
  map.addLayer({
    id: 'roads-main', type: 'line', source: 'roads',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': [
        'match', ['get', 'highway'],
        'motorway', '#d1b27d', 'motorway_link', '#c5a675', 'trunk', '#c6ae87', 'trunk_link', '#c6ae87',
        'primary', '#d5c6a9', 'secondary', '#c9c1b2', 'tertiary', '#b8b6ac', '#aaa9a2'
      ],
      'line-width': [
        'match', ['get', 'highway'],
        'motorway', 11, 'motorway_link', 8, 'trunk', 9, 'trunk_link', 7,
        'primary', 6.2, 'secondary', 4.6, 'tertiary', 3.2, 'residential', 1.9, 1.2
      ],
      'line-opacity': 0.96
    }
  });
  map.addSource('railways', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'railway-lines', type: 'line', source: 'railways',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#6b6870', 'line-width': 2.1, 'line-opacity': 0.86 }
  });
  map.addImage('city-tree', makeTreeIcon(), { pixelRatio: 2 });
  map.addSource('trees', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'park-trees', type: 'symbol', source: 'trees',
    layout: {
      'icon-image': 'city-tree',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.12, 16, 0.28, 19, 0.42],
      'icon-allow-overlap': true, 'icon-ignore-placement': true
    },
    paint: { 'icon-opacity': 0.88 }
  });
  map.addLayer({
    id: 'building-labels', type: 'symbol', source: 'buildings', minzoom: 16.2,
    filter: ['all', ['!=', ['get', 'name'], '']],
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Open Sans Regular'],
      'text-size': 10, 'text-max-width': 8, 'text-allow-overlap': false
    },
    paint: { 'text-color': '#494943', 'text-halo-color': '#f4f0e7', 'text-halo-width': 1.1 }
  });
  addReferenceMarkers();
  updateLayerVisibility();
}

loadingCard.addEventListener('click', () => {
  if (!loadingCard.classList.contains('error-state')) return;
  loadingCard.classList.remove('error-state');
  loadingCard.querySelector('.loader').classList.remove('paused');
  loadingCard.querySelector('.loader').removeAttribute('aria-hidden');
  loadOSMData();
});

function addReferenceMarkers() {
  const markerData = [
    { title: '苏家屯站', subtitle: '东侧范围参考点', coordinates: [123.354298, 41.662530], className: 'station-marker' },
    { title: '雪松路小学', subtitle: '桂花街 138 号 · 定位需复核', coordinates: [123.3395, 41.6655], className: 'school-marker' }
  ];
  markerData.forEach((item) => {
    const element = document.createElement('div');
    element.className = 'map-marker ' + item.className;
    element.innerHTML = '<span class="marker-dot"></span><span class="marker-copy"><strong></strong><small></small></span>';
    element.querySelector('strong').textContent = item.title;
    element.querySelector('small').textContent = item.subtitle;
    new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat(item.coordinates).addTo(map);
  });
}

function updateLayerVisibility() {
  const visibility = (id, show) => {
    if (!map.getLayer(id)) return;
    map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none');
  };
  const buildings = $('toggle-buildings').checked;
  const parks = $('toggle-parks').checked;
  const trees = $('toggle-trees').checked;
  const roads = $('toggle-roads').checked;
  const rail = $('toggle-rail').checked;
  visibility('buildings-3d', buildings);
  visibility('building-labels', buildings);
  visibility('parks-fill', parks);
  visibility('parks-outline', parks);
  visibility('park-trees', parks && trees);
  visibility('roads-casing', roads);
  visibility('roads-main', roads);
  visibility('railway-lines', rail);
}
['toggle-buildings', 'toggle-parks', 'toggle-trees', 'toggle-roads', 'toggle-rail'].forEach((id) => {
  $(id).addEventListener('change', updateLayerVisibility);
});

let timeMinutes = 990;
let autoplay = false;
let autoplayFrame = 0;
let lastFrame = 0;
function describeTime(minutes) {
  const hour = Math.floor(minutes / 60);
  if (hour < 5) return '深夜 · 人工照明';
  if (hour < 7) return '清晨 · 日出过渡';
  if (hour < 10) return '上午 · 柔和日光';
  if (hour < 15) return '正午 · 高角度日光';
  if (hour < 17) return '下午 · 斜射光';
  if (hour < 19) return '黄昏 · 暖色夕照';
  if (hour < 22) return '夜晚 · 城市灯光';
  return '深夜 · 人工照明';
}
function updateLighting(minutes) {
  timeMinutes = Math.max(0, Math.min(1439, minutes));
  const hour = timeMinutes / 60;
  const sunrise = 6.1, sunset = 19.1;
  const daylight = Math.max(0, Math.sin(Math.PI * (hour - sunrise) / (sunset - sunrise)));
  const night = 1 - daylight;
  const azimuth = (210 + hour * 15) % 360;
  const polar = 25 + (1 - daylight) * 55;
  if (typeof map.setLight === 'function') {
    map.setLight({
      anchor: 'map', color: daylight > 0.35 ? '#fff0d7' : '#7894b4',
      intensity: 0.18 + daylight * 0.76, position: [1.25, azimuth, polar]
    });
  }
  if (map.getLayer('base-map')) {
    map.setPaintProperty('base-map', 'raster-brightness-max', 1 - night * 0.48);
    map.setPaintProperty('base-map', 'raster-saturation', -night * 0.38);
    map.setPaintProperty('base-map', 'raster-contrast', night * 0.12);
  }
  if (map.getLayer('buildings-3d')) {
    map.setPaintProperty('buildings-3d', 'fill-extrusion-color', daylight > 0.15 ? [
      'match', ['get', 'category'],
      'industrial', '#a3a29a', 'warehouse', '#aaa79b', 'commercial', '#b9a68e',
      'retail', '#c0ae96', 'school', '#bcae9d', '#b2afa7'
    ] : '#52606c');
    map.setPaintProperty('buildings-3d', 'fill-extrusion-opacity', 0.96);
  }
  const hh = String(Math.floor(timeMinutes / 60)).padStart(2, '0');
  const mm = String(timeMinutes % 60).padStart(2, '0');
  $('time-value').textContent = hh + ':' + mm;
  $('time-period').textContent = describeTime(timeMinutes);
  $('time-slider').value = String(timeMinutes);
  document.querySelectorAll('[data-time]').forEach((button) => {
    button.classList.toggle('selected', Number(button.dataset.time) === Math.round(timeMinutes / 10) * 10);
  });
}
$('time-slider').addEventListener('input', (event) => updateLighting(Number(event.target.value)));
document.querySelectorAll('[data-time]').forEach((button) => {
  button.addEventListener('click', () => updateLighting(Number(button.dataset.time)));
});
function tick(now) {
  if (autoplay && now - lastFrame > 90) {
    updateLighting((timeMinutes + 2) % 1440);
    lastFrame = now;
  }
  autoplayFrame = requestAnimationFrame(tick);
}
autoplayFrame = requestAnimationFrame(tick);

$('reset-camera').addEventListener('click', () => map.flyTo({ ...HOME, duration: 1000, essential: true }));
$('zoom-in').addEventListener('click', () => map.zoomIn({ duration: 280 }));
$('zoom-out').addEventListener('click', () => map.zoomOut({ duration: 280 }));
$('north-up').addEventListener('click', () => map.easeTo({ bearing: 0, pitch: 0, duration: 650 }));
$('toggle-fullscreen').addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    notify('当前浏览器未允许全屏模式。');
  }
});

async function loadOSMData() {
  const bbox = [BOUNDS.south, BOUNDS.west, BOUNDS.north, BOUNDS.east].join(',');
  const query = '[out:json][timeout:60];(' +
    'way["building"](' + bbox + ');' +
    'way["highway"](' + bbox + ');' +
    'way["railway"](' + bbox + ');' +
    'way["leisure"="park"](' + bbox + ');' +
    'way["landuse"~"grass|forest|recreation_ground|village_green"](' + bbox + ');' +
    'way["natural"~"water|wood"](' + bbox + ');' +
    'way["waterway"](' + bbox + ');' +
    ');out geom;';
  const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      setLoading('正在载入城市几何数据', '从 OpenStreetMap 获取建筑、道路、铁路、公园与水系……');
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 70000);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
        signal: controller.signal
      });
      window.clearTimeout(timeout);
      if (!response.ok) throw new Error('地图数据服务返回 ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.elements)) throw new Error('地图数据格式不正确');
      const cityData = buildGeoJSON(data.elements);
      setGeoSource('buildings', cityData.buildings);
      setGeoSource('roads', cityData.roads);
      setGeoSource('railways', cityData.rails);
      setGeoSource('parks', cityData.parks);
      setGeoSource('waters', cityData.waters);
      setGeoSource('trees', cityData.trees);
      const count = cityData.buildings.features.length;
      dataState.textContent = '城市数据已载入';
      $('model-note').textContent = '本次载入 ' + count + ' 栋建筑轮廓；高度优先读取公开楼层/高度标签，缺失项为估算值。';
      finishLoading();
      notify('城市数据载入完成：' + count + ' 栋建筑轮廓。');
      return;
    } catch (error) {
      lastError = error;
      console.warn('OSM endpoint failed:', endpoint, error);
    }
  }
  dataState.textContent = '底图可用 · 3D 数据待接入';
  setLoading('底图已就绪，城市数据暂不可用', '可继续查看地图。若数据服务繁忙，请点击此处重试。');
  loadingCard.querySelector('.loader').classList.add('paused');
  loadingCard.querySelector('.loader').setAttribute('aria-hidden', 'true');
  loadingCard.classList.add('error-state');
  console.error('Unable to load OSM features:', lastError);
}
map.on('load', () => {
  addCityLayers();
  updateLighting(timeMinutes);
  dataState.textContent = '底图已连接 · 正在读取城市模型';
  setLoading('正在建立城市场景', '地图底图已就绪，正在读取三维建筑与道路数据……');
  loadOSMData();
});
map.on('error', (event) => {
  if (event && event.error) console.warn('Map rendering notice:', event.error.message || event.error);
});
window.addEventListener('beforeunload', () => cancelAnimationFrame(autoplayFrame));
window.addEventListener('online', () => notify('网络已恢复。'));
window.addEventListener('offline', () => notify('网络连接已断开，已载入的场景仍可查看。'));
