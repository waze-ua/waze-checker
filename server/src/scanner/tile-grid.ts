import { createHash } from 'crypto';
import {
  cellIntersectsPieces,
  piecesBounds,
  type PolygonPiece,
} from './geometry';

export interface LonLatTile {
  regionId: string;
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
  depth: number;
  parentTileKey: string | null;
}

export function quadSplit(tile: LonLatTile): LonLatTile[] {
  const midLon = (tile.minLon + tile.maxLon) / 2;
  const midLat = (tile.minLat + tile.maxLat) / 2;
  const d = tile.depth + 1;
  const parent = makeTileKey(tile);
  const child = (
    minLon: number,
    minLat: number,
    maxLon: number,
    maxLat: number,
  ): LonLatTile => ({
    regionId: tile.regionId,
    minLon,
    minLat,
    maxLon,
    maxLat,
    depth: d,
    parentTileKey: parent,
  });
  return [
    child(tile.minLon, tile.minLat, midLon, midLat),
    child(midLon, tile.minLat, tile.maxLon, midLat),
    child(tile.minLon, midLat, midLon, tile.maxLat),
    child(midLon, midLat, tile.maxLon, tile.maxLat),
  ];
}

export function makeTileKey(t: LonLatTile): string {
  const payload = [
    t.regionId,
    t.depth,
    t.minLon.toFixed(6),
    t.minLat.toFixed(6),
    t.maxLon.toFixed(6),
    t.maxLat.toFixed(6),
  ].join('|');
  return createHash('sha256').update(payload).digest('hex');
}

/**
 * Fixed-step seed grid over the country polygon envelope; a cell is kept
 * only when it intersects the polygon.
 */
export function buildSeedGrid(
  regionId: string,
  pieces: readonly PolygonPiece[],
  cellDeg: number,
): LonLatTile[] {
  const { minLon, maxLon, minLat, maxLat } = piecesBounds(pieces);
  const tiles: LonLatTile[] = [];
  for (let lo = minLon; lo < maxLon - 1e-12; lo += cellDeg) {
    for (let la = minLat; la < maxLat - 1e-12; la += cellDeg) {
      const maxLo = Math.min(lo + cellDeg, maxLon);
      const maxLa = Math.min(la + cellDeg, maxLat);
      if (cellIntersectsPieces(lo, la, maxLo, maxLa, pieces)) {
        tiles.push({
          regionId,
          minLon: lo,
          minLat: la,
          maxLon: maxLo,
          maxLat: maxLa,
          depth: 0,
          parentTileKey: null,
        });
      }
    }
  }
  return tiles;
}
