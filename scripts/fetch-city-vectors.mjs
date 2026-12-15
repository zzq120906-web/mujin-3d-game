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

const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];
let payload = null;
let lastError = null;
for (const endpoint of endpoints) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': 'Sujiatun3DCity/1.0 (static vector import)' },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(110000)
    });
    if (!response.ok) throw new Error(endpoint + ' returned HTTP ' + response.status);
    payload = await response.json();
    if (!Array.isArray(payload.elements)) throw new Error('Overpass returned no elements array');
    console.log('Fetched ' + payload.elements.length + ' OSM elements from ' + endpoint);
    break;
  } catch (error) {
    lastError = error;
    console.warn(String(error));
  }
}
if (!payload) throw new Error('All Overpass mirrors failed: ' + String(lastError));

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
