#!/usr/bin/env node
/**
 * Build a simplified country polygon GeoJSON from OSM/Nominatim.
 *
 * Usage:
 *   node scripts/build-country-rings.mjs <osmRelationId> <outFile> [epsilonDeg]
 *
 * Examples:
 *   node scripts/build-country-rings.mjs 59065 config/countries/belarus.geojson
 *   node scripts/build-country-rings.mjs 72594 config/countries/lithuania.geojson
 *   node scripts/build-country-rings.mjs 72596 config/countries/latvia.geojson
 *
 * Downloads the relation outline via Nominatim (polygon_geojson=1), then
 * simplifies every ring with Ramer-Douglas-Peucker. Default epsilon 0.005°
 * (~400-550 m) is plenty for seeding scan tiles.
 */
import { writeFileSync } from 'fs';

const [, , relId, outFile, epsArg] = process.argv;
if (!relId || !outFile) {
  console.error(
    'Usage: node scripts/build-country-rings.mjs <osmRelationId> <outFile> [epsilonDeg]',
  );
  process.exit(1);
}
const EPSILON = Number(epsArg ?? 0.005);

const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=R${relId}&polygon_geojson=1&format=json`;
const res = await fetch(url, {
  headers: { 'User-Agent': 'waze-checker/1.0 (country outline builder)' },
});
if (!res.ok) {
  console.error(`Nominatim HTTP ${res.status}`);
  process.exit(1);
}
const data = await res.json();
const geometry = data?.[0]?.geojson;
if (!geometry) {
  console.error('No geojson in Nominatim response');
  process.exit(1);
}

function rdp(points, eps) {
  if (points.length < 3) return points;
  let maxDist = 0;
  let index = 0;
  const [x1, y1] = points[0];
  const [x2, y2] = points[points.length - 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const norm = Math.hypot(dx, dy) || 1e-18;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i];
    const dist = Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / norm;
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }
  if (maxDist <= eps) return [points[0], points[points.length - 1]];
  const left = rdp(points.slice(0, index + 1), eps);
  const right = rdp(points.slice(index), eps);
  return left.slice(0, -1).concat(right);
}

function simplifyRing(ring) {
  const closed =
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const open = closed ? ring.slice(0, -1) : ring;
  let simplified = rdp(open, EPSILON);
  if (simplified.length < 4) simplified = open;
  return simplified.concat([simplified[0]]);
}

function simplifyPolygonRings(rings) {
  return rings
    .map(simplifyRing)
    .filter((r) => r.length >= 4);
}

let outGeometry;
if (geometry.type === 'Polygon') {
  outGeometry = {
    type: 'Polygon',
    coordinates: simplifyPolygonRings(geometry.coordinates),
  };
} else if (geometry.type === 'MultiPolygon') {
  outGeometry = {
    type: 'MultiPolygon',
    coordinates: geometry.coordinates
      .map(simplifyPolygonRings)
      .filter((rings) => rings.length > 0),
  };
} else {
  console.error(`Unsupported geometry: ${geometry.type}`);
  process.exit(1);
}

const before = JSON.stringify(geometry).length;
const after = JSON.stringify(outGeometry).length;
writeFileSync(outFile, JSON.stringify(outGeometry));
console.log(
  `Wrote ${outFile}: ${geometry.type}, ${(before / 1024).toFixed(0)}kB -> ${(after / 1024).toFixed(0)}kB (epsilon ${EPSILON}°)`,
);
