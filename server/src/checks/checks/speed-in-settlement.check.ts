import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/** Road types a car can drive on (excludes walking/rail/runway/ferry/stairs). */
export const DRIVABLE_ROAD_TYPES = [1, 2, 3, 4, 6, 7, 8, 17, 20, 22];

/**
 * Segments inside a named settlement (street -> city with a real name)
 * carrying a speed limit at or above the configured flag threshold
 * (default 90 km/h; expected in-town limits are 60/40).
 */
@Injectable()
export class SpeedInSettlementCheck implements CheckDefinition {
  readonly code = 'speed-in-settlement';
  readonly label = 'High speed limit in settlement';
  readonly description =
    'Speed limit at or above the flag threshold on a segment whose primary street belongs to a named city';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const flagAt = ctx.rules.settlementSpeedFlagAt;
    const rows: {
      id: string;
      fwd_max_speed: number | null;
      rev_max_speed: number | null;
      city_name: string;
      street_name: string | null;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT s.id,
              s.fwd_max_speed,
              s.rev_max_speed,
              c.name AS city_name,
              st.name AS street_name,
              ST_X(ST_PointOnSurface(s.geom)) AS lon,
              ST_Y(ST_PointOnSurface(s.geom)) AS lat
       FROM segments s
       JOIN streets st ON st.id = s.primary_street_id
       JOIN cities c ON c.id = st.city_id AND c.is_empty = false
       WHERE s.deleted_at IS NULL
         AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND s.road_type = ANY($5)
         AND (
           (s.fwd_direction AND s.fwd_max_speed >= $6)
           OR (s.rev_direction AND s.rev_max_speed >= $6)
         )`,
      [
        ctx.bbox.west,
        ctx.bbox.south,
        ctx.bbox.east,
        ctx.bbox.north,
        DRIVABLE_ROAD_TYPES,
        flagAt,
      ],
    );

    return rows.map((r) => ({
      segmentId: String(r.id),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: {
        fwdMaxSpeed: r.fwd_max_speed,
        revMaxSpeed: r.rev_max_speed,
        cityName: r.city_name,
        streetName: r.street_name,
        flagAt,
        expectedSpeeds: ctx.rules.settlementExpectedSpeeds,
      },
    }));
  }
}
