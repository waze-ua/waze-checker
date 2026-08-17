import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/**
 * ~400 m point-to-camera match tolerance — registry points are placed by
 * road kilometrage and drift a few hundred meters from the actual device
 * (measured: 461 Waze speed cameras within 220 m of an official point,
 * 75 more between 220 and 400 m).
 */
const CAMERA_MATCH_DEG = 0.004;
/** ~300 m zone-to-segment tolerance. */
const ZONE_MATCH_DEG = 0.003;

/**
 * CH-13a: an official average-speed control zone with no Waze segment
 * carrying the average-speed-camera flag nearby — the zone is missing on
 * the Waze map. Anchored to the segment nearest to the zone middle.
 */
@Injectable()
export class AvgZoneNotFlaggedCheck implements CheckDefinition {
  readonly code = 'avg-zone-not-flagged';
  readonly label = 'Official average-speed zone not mapped';
  readonly description =
    'speed-control.by average-speed zone has no Waze segments with the average-speed camera flag';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      id: string;
      title: string;
      seg_id: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT oc.id, oc.title,
              anchor.seg_id,
              ST_X(ST_LineInterpolatePoint(oc.geom, 0.5)) AS lon,
              ST_Y(ST_LineInterpolatePoint(oc.geom, 0.5)) AS lat
       FROM official_cameras oc
       CROSS JOIN LATERAL (
         SELECT s.id AS seg_id
         FROM segments s
         WHERE s.deleted_at IS NULL
           AND ST_DWithin(s.geom, oc.geom, ${ZONE_MATCH_DEG})
         ORDER BY ST_Distance(s.geom, oc.geom)
         LIMIT 1
       ) anchor
       WHERE oc.kind = 'avg-zone'
         AND oc.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND NOT EXISTS (
           SELECT 1 FROM segments f
           WHERE f.deleted_at IS NULL
             AND ((f.fwd_flags & 1) <> 0 OR (f.rev_flags & 1) <> 0)
             AND ST_DWithin(f.geom, oc.geom, ${ZONE_MATCH_DEG})
         )`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );
    return rows.map((r) => ({
      segmentId: String(r.seg_id),
      dedupeId: String(r.id),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: { officialTitle: r.title, officialId: r.id },
    }));
  }
}

/**
 * CH-13b: a Waze segment flagged with the average-speed camera bit far from
 * any official zone — probably a stale/removed control zone in Waze.
 */
@Injectable()
export class AvgFlagWithoutZoneCheck implements CheckDefinition {
  readonly code = 'avg-flag-without-zone';
  readonly label = 'Waze average-speed flag without official zone';
  readonly description =
    'Segment carries the average-speed camera flag but no official zone exists nearby';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      id: string;
      street_name: string | null;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT s.id, st.name AS street_name,
              ST_X(ST_PointOnSurface(s.geom)) AS lon,
              ST_Y(ST_PointOnSurface(s.geom)) AS lat
       FROM segments s
       LEFT JOIN streets st ON st.id = s.primary_street_id
       WHERE s.deleted_at IS NULL
         AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND ((s.fwd_flags & 1) <> 0 OR (s.rev_flags & 1) <> 0)
         AND NOT EXISTS (
           SELECT 1 FROM official_cameras oc
           WHERE oc.kind = 'avg-zone'
             AND ST_DWithin(oc.geom, s.geom, ${ZONE_MATCH_DEG})
         )`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );
    return rows.map((r) => ({
      segmentId: String(r.id),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: { streetName: r.street_name },
    }));
  }
}

/**
 * CH-13c: an official stationary camera with no Waze camera nearby.
 * Anchored to the nearest segment. Only fires when waze_cameras has data
 * for the area (otherwise every camera would be "missing" before the
 * camera sweep ran).
 */
@Injectable()
export class OfficialCameraMissingCheck implements CheckDefinition {
  readonly code = 'official-camera-missing';
  readonly label = 'Official camera missing in Waze';
  readonly description =
    'speed-control.by stationary camera has no Waze camera within ~200 m';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const cameraCount: { count: string }[] = await this.ds.query(
      `SELECT count(*)::text AS count FROM waze_cameras WHERE deleted_at IS NULL`,
    );
    if (Number(cameraCount[0]?.count ?? 0) === 0) return [];

    const rows: {
      id: string;
      title: string;
      seg_id: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT oc.id, oc.title, anchor.seg_id,
              ST_X(oc.geom) AS lon, ST_Y(oc.geom) AS lat
       FROM official_cameras oc
       CROSS JOIN LATERAL (
         SELECT s.id AS seg_id
         FROM segments s
         WHERE s.deleted_at IS NULL
           AND ST_DWithin(s.geom, oc.geom, ${ZONE_MATCH_DEG})
         ORDER BY ST_Distance(s.geom, oc.geom)
         LIMIT 1
       ) anchor
       WHERE oc.kind = 'stationary'
         AND oc.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND NOT EXISTS (
           SELECT 1 FROM waze_cameras wc
           WHERE wc.deleted_at IS NULL
             AND wc.type ILIKE '%SPEED%'
             AND ST_DWithin(wc.geom, oc.geom, ${CAMERA_MATCH_DEG})
         )`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );
    return rows.map((r) => ({
      segmentId: String(r.seg_id),
      dedupeId: String(r.id),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: { officialTitle: r.title, officialId: r.id },
    }));
  }
}

/**
 * CH-13d: a Waze SPEED camera with no official stationary camera nearby —
 * candidate for review/removal. speed-control.by lists only speed and
 * average-speed enforcement, so red-light-only cameras are excluded from
 * this comparison.
 */
@Injectable()
export class WazeCameraUnofficialCheck implements CheckDefinition {
  readonly code = 'waze-camera-unofficial';
  readonly label = 'Waze camera not in official registry';
  readonly description =
    'Waze speed camera has no official stationary camera within ~200 m';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      id: string;
      type: string | null;
      speed: number | null;
      seg_id: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT wc.id, wc.type, wc.speed, anchor.seg_id,
              ST_X(wc.geom) AS lon, ST_Y(wc.geom) AS lat
       FROM waze_cameras wc
       CROSS JOIN LATERAL (
         SELECT s.id AS seg_id
         FROM segments s
         WHERE s.deleted_at IS NULL
           AND ST_DWithin(s.geom, wc.geom, ${ZONE_MATCH_DEG})
         ORDER BY ST_Distance(s.geom, wc.geom)
         LIMIT 1
       ) anchor
       WHERE wc.deleted_at IS NULL
         AND wc.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND wc.type ILIKE '%SPEED%'
         AND NOT EXISTS (
           SELECT 1 FROM official_cameras oc
           WHERE oc.kind = 'stationary'
             AND ST_DWithin(oc.geom, wc.geom, ${CAMERA_MATCH_DEG})
         )`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );
    return rows.map((r) => ({
      segmentId: String(r.seg_id),
      dedupeId: `cam-${r.id}`,
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: { cameraId: r.id, cameraType: r.type, cameraSpeed: r.speed },
    }));
  }
}
