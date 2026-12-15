import fs from 'node:fs/promises';
import path from 'node:path';

const bbox = { south: 41.6458, west: 123.3200, north: 41.6728, east: 123.354298 };
const bboxString = [bbox.south, bbox.west, bbox.north, bbox.east].join(',');
const query = `[out:json][timeout:90];(
  way["building"](${bboxString});
  way["highway"](${bboxString});
  way["railway"](${bboxString});
  way["waterway"](${bboxString});
  way["leisure"="park"](${bboxString});
  way["landuse"~"grass|forest|recreation_ground|reservoir"](${bboxString});
  way["natural"~"water|wood|grassland"](${bboxString});
);out geom;`;

function attributes(source) {
  const result = {};
  for (const match of source.matchAll(/([\\w:.-]+)="([^"]*)"/g)) {
    result[match[1]] = match[2]
      .replaceAll('&amp;', '&').replaceAll('&quot;', '"')
      .replaceAll('&lt;', '<').replaceAll('&gt;', '>')
      .replaceAll('&apos;', "'");
  }
  return result;
}

function parseOsmXml(xml) {
  const nodes = new Map();
  for (const match of xml.matchAll(/<node\\b([^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/node>)/g)) {
    const attrs = attributes(match[1]);
    nodes.set(attrs.id, [Number(attrs.lon), Number(attrs.lat)]);
  }
  const elements = [];
  for (const match of xml.matchAll(/<way\\b([^>]*)>([\\s\\S]*?)<\\/way>/g)) {
    const attrs = attributes(match[1]);
    const body = match[2];
    const tags = {};
    for (const tag of body.matchAll(/<tag\\b([^>]*)\\/>/g)) {
      const item = attributes(tag[1]);
      if (item.k) tags[item.k] = item.v || '';
    }
    if (!Object.keys(tags).length) continue;
    const geometry = [];
    for (const nd of body.matchAll(/<nd\\b([^>]*)\\/>/g)) {
      const ref = attributes(nd[1]).ref;
      const coordinate = nodes.get(ref);
      if (coordinate) geometry.push({ lon: coordinate[0], lat: coordinate[1] });
    }
    if (geometry.length >= 2) elements.push({ type: 'way', id: Number(attrs.id), tags, geometry });
  }
  return { elements };
}

const osmUrl = 'https://api.openstreetmap.org/api/0.6/map?bbox=' +
  [bbox.west, bbox.south, bbox.east, bbox.north].join(',');
let payload = null;
let lastError = null;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const response = await fetch(osmUrl, {
      headers: { 'user-agent': 'Sujiatun3DCity/1.0 (offline vector import; contact via GitHub repository)' },
      signal: AbortSignal.timeout(110000)
    });
    if (!response.ok) throw new Error('OpenStreetMap API returned HTTP ' + response.status);
    const xml = await response.text();
    if (!xml.includes('<osm')) throw new Error('OpenStreetMap API returned an unexpected response');
    payload = parseOsmXml(xml);
    console.log('Fetched ' + payload.elements.length + ' tagged ways from OpenStreetMap API');
    break;
  } catch (error) {
    lastError = error;
    console.warn('OSM API attempt ' + attempt + ': ' + String(error));
    await new Promise(resolve => setTimeout(resolve, attempt * 5000));
  }
}
if (!payload) throw new Error('OpenStreetMap API failed after retries: ' + String(lastError));

const features = [];
for (const element of payload.elements) {
  const tags = element.tags || {};
  if (element.type !== 'way' || !Array.isArray(element.geometry) || element.geometry.length < 2) continue;
  const coordinates = element.geometry.map(point => [point.lon, point.lat]);
  const closed = coordinates.length >= 4 &&
    coordinates[0][0] === coordinates.at(-1)[0] && coordinates[0][1] === coordinates.at(-1)[1];
  const polygonal = closed && (!!tags.building || !!tags.landuse || !!tags.leisure || !!tags.natural);
  features.push({
    type: 'Feature',
    id: 'way/' + element.id,
    properties: { osm_type: 'way', osm_id: element.id, tags },
    geometry: polygonal
      ? { type: 'Polygon', coordinates: [coordinates] }
      : { type: 'LineString', coordinates }
  });
}
if (!features.length) throw new Error('No usable vector features were returned; refusing to publish an empty package.');

const collection = {
  type: 'FeatureCollection',
  name: 'Sujiatun city vector extract',
  attribution: '© OpenStreetMap contributors',
  license: 'ODbL-1.0',
  bbox: [bbox.west, bbox.south, bbox.east, bbox.north],
  generatedAt: new Date().toISOString(),
  features
};
const outputDir = path.resolve('public/data');
await fs.mkdir(outputDir, { recursive: true });
const outputFile = path.join(outputDir, 'sujiatun-city.geojson');
await fs.writeFile(outputFile, JSON.stringify(collection));
const counts = features.reduce((result, feature) => {
  const tags = feature.properties.tags;
  if (tags.building) result.buildings++;
  if (tags.highway) result.roads++;
  if (tags.railway) result.railways++;
  if (tags.leisure === 'park' || ['grass','forest','recreation_ground'].includes(tags.landuse)) result.parks++;
  if (tags.waterway) result.waterways++;
  return result;
}, { buildings: 0, roads: 0, railways: 0, parks: 0, waterways: 0 });
console.log(JSON.stringify({ outputFile, features: features.length, bytes: (await fs.stat(outputFile)).size, counts }, null, 2));
