import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';
import { DRIVABLE_ROAD_TYPES } from './speed-in-settlement.check';

/** ~1 m in degrees at Belarus latitudes — endpoint coincidence tolerance. */
const ENDPOINT_TOLERANCE_DEG = 0.00001;

/**
 * Two drivable segments on the same level whose geometries intersect while
 * they share no junction node and no endpoint (within tolerance) — i.e. the
 * roads cross on the map but cars cannot turn between them.
 */
@Injectable()
export class UnconnectedCrossingCheck implements CheckDefinition {
  readonly code = 'unconnected-crossing';
  readonly label = 'Unconnected crossing segments';
  readonly description =
    'Same-level drivable segments whose geometries intersect without a shared node or endpoint';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      id_a: string;
      id_b: string;
      road_type_a: number;
      road_type_b: number;
      level: number;
      street_name: string | null;
      city_name: string | null;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `WITH env AS (
         SELECT ST_MakeEnvelope($1, $2, $3, $4, 4326) AS box
       )
       SELECT s1.id AS id_a,
              s2.id AS id_b,
              s1.road_type AS road_type_a,
              s2.road_type AS road_type_b,
              s1.level,
              st.name AS street_name,
              c.name AS city_name,
              ST_X(ipt.pt) AS lon,
              ST_Y(ipt.pt) AS lat
       FROM segments s1
       LEFT JOIN streets st ON st.id = s1.primary_street_id
       LEFT JOIN cities c ON c.id = st.city_id AND c.is_empty = false
       JOIN env ON s1.geom && env.box
       JOIN segments s2
         ON s2.id > s1.id
        AND s2.deleted_at IS NULL
        AND s2.geom && env.box
        AND s2.level = s1.level
        AND ST_Intersects(s1.geom, s2.geom)
       CROSS JOIN LATERAL (
         SELECT ST_PointOnSurface(ST_Intersection(s1.geom, s2.geom)) AS pt
       ) ipt
       WHERE s1.deleted_at IS NULL
         AND s1.road_type = ANY($5)
         AND s2.road_type = ANY($5)
         -- no shared junction node
         AND NOT (
           (s1.from_node_id IS NOT NULL AND s1.from_node_id IN (s2.from_node_id, s2.to_node_id))
           OR (s1.to_node_id IS NOT NULL AND s1.to_node_id IN (s2.from_node_id, s2.to_node_id))
         )
         -- no coinciding endpoints (nodes may be missing/unsynced)
         AND NOT ST_DWithin(ST_StartPoint(s1.geom), ST_StartPoint(s2.geom), $6)
         AND NOT ST_DWithin(ST_StartPoint(s1.geom), ST_EndPoint(s2.geom), $6)
         AND NOT ST_DWithin(ST_EndPoint(s1.geom), ST_StartPoint(s2.geom), $6)
         AND NOT ST_DWithin(ST_EndPoint(s1.geom), ST_EndPoint(s2.geom), $6)`,
      [
        ctx.bbox.west,
        ctx.bbox.south,
        ctx.bbox.east,
        ctx.bbox.north,
        DRIVABLE_ROAD_TYPES,
        ENDPOINT_TOLERANCE_DEG,
      ],
    );

    return rows.map((r) => ({
      segmentId: String(r.id_a),
      secondarySegmentId: String(r.id_b),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: {
        roadTypeA: r.road_type_a,
        roadTypeB: r.road_type_b,
        level: r.level,
        streetName: r.street_name,
        cityName: r.city_name,
      },
    }));
  }
}
