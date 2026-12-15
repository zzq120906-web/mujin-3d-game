const roadWidth = (tags = {}) => {
  const highway = tags.highway || '';
  if (highway === 'motorway' || highway === 'trunk') return 13;
  if (highway === 'primary') return 9;
  if (highway === 'secondary') return 7;
  if (highway === 'tertiary') return 5;
  if (highway === 'residential' || highway === 'unclassified') return 3.4;
  return 2.1;
};

function localPoint(coordinate, projection) {
  const [lon, lat] = coordinate;
  return [
    (lon - projection.west) * projection.longitudeMeters,
    (projection.north - lat) * projection.latitudeMeters
  ];
}

export function createVectorCity(THREE, geojson, parent, projection) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0xc3b6a2, roughness: 0.91 });
  const roadMaterials = {
    motorway: new THREE.MeshStandardMaterial({ color: 0x555c5d, roughness: 0.93 }),
    arterial: new THREE.MeshStandardMaterial({ color: 0x777d79, roughness: 0.95 }),
    local: new THREE.MeshStandardMaterial({ color: 0x9b9b91, roughness: 0.96 })
  };
  const parkMaterial = new THREE.MeshStandardMaterial({ color: 0x66805c, roughness: 0.98, side: THREE.DoubleSide });
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x668d9a, roughness: 0.28, metalness: 0.08, side: THREE.DoubleSide });
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x515b5a, roughness: 0.5, metalness: 0.68 });
  const stats = { buildings: 0, roads: 0, railways: 0, parks: 0, waterways: 0, buildingBounds: [] };

  function addPolygon(ring, material, y, height = 0) {
    if (!ring || ring.length < 4) return;
    const points = ring.map((coordinate) => localPoint(coordinate, projection));
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], -points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], -points[i][1]);
    shape.closePath();
    const geometry = height > 0
      ? new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 1 })
      : new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = height > 0;
    mesh.receiveShadow = true;
    mesh.userData = { kind: height > 0 ? 'vector-building' : 'vector-area' };
    parent.add(mesh);
    return mesh;
  }

  function addLine(coordinates, material, radius) {
    if (!coordinates || coordinates.length < 2) return;
    const points = coordinates.map((coordinate) => {
      const [x, z] = localPoint(coordinate, projection);
      return new THREE.Vector3(x, 0.22, z);
    });
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const geometry = new THREE.TubeGeometry(curve, Math.max(8, points.length * 2), radius, 5, false);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }

  for (const feature of features) {
    const tags = feature.properties?.tags || feature.properties || {};
    const geometry = feature.geometry;
    if (!geometry) continue;
    const isBuilding = !!tags.building;
    const isRoad = !!tags.highway;
    const isRail = !!tags.railway;
    const isWaterway = !!tags.waterway;
    const isPark = tags.leisure === 'park' || tags.landuse === 'grass' ||
      tags.landuse === 'forest' || tags.landuse === 'recreation_ground' ||
      tags.natural === 'wood' || tags.natural === 'grassland';

    if (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') {
      const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
      for (const polygon of polygons) {
        const ring = polygon[0];
        if (isBuilding) {
          const levels = Number(tags['building:levels'] || tags.levels || 3);
          const height = Number.parseFloat(tags.height) || Math.max(8, Math.min(60, levels * 3.05));
          const footprint = ring.map((coordinate) => localPoint(coordinate, projection));
          stats.buildingBounds.push({
            minX: Math.min(...footprint.map(point => point[0])),
            maxX: Math.max(...footprint.map(point => point[0])),
            minZ: Math.min(...footprint.map(point => point[1])),
            maxZ: Math.max(...footprint.map(point => point[1]))
          });
          addPolygon(ring, buildingMaterial, 0.25, height);
          stats.buildings++;
        } else if (isPark) {
          addPolygon(ring, parkMaterial, 0.10);
          stats.parks++;
        } else if (tags.natural === 'water' || tags.landuse === 'reservoir') {
          addPolygon(ring, waterMaterial, 0.14);
        }
      }
    } else if (geometry.type === 'LineString' || geometry.type === 'MultiLineString') {
      const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
      for (const line of lines) {
        if (isRoad) {
          const type = tags.highway === 'motorway' || tags.highway === 'trunk' ? 'motorway' :
            ['primary', 'secondary', 'tertiary'].includes(tags.highway) ? 'arterial' : 'local';
          addLine(line, roadMaterials[type], roadWidth(tags) / 2);
          stats.roads++;
        } else if (isRail) {
          addLine(line, railMaterial, 0.42);
          stats.railways++;
        } else if (isWaterway) {
          addLine(line, waterMaterial, Math.max(1.2, Number.parseFloat(tags.width) || 2.5));
          stats.waterways++;
        }
      }
    }
  }
  return stats;
}
