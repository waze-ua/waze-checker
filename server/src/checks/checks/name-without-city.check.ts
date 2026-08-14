import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/**
 * CH-04: the primary street name contains a street word (улица, проспект…)
 * but the street belongs to no city — street-style names must live inside
 * a settlement.
 */
@Injectable()
export class NameWithoutCityCheck implements CheckDefinition {
  readonly code = 'name-without-city';
  readonly label = 'Street-style name without a city';
  readonly description =
    'Primary street name contains a street word but the street has no city';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const words = ctx.rules.streetNameWords ?? [];
    if (!words.length) return [];
    const pattern = words.map((w) => `(${w})`).join('|');
    const rows: {
      id: string;
      street_name: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT s.id, st.name AS street_name,
              ST_X(ST_PointOnSurface(s.geom)) AS lon,
              ST_Y(ST_PointOnSurface(s.geom)) AS lat
       FROM segments s
       JOIN streets st ON st.id = s.primary_street_id
       LEFT JOIN cities c ON c.id = st.city_id
       WHERE s.deleted_at IS NULL
         AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND st.name IS NOT NULL
         AND lower(st.name) ~ $5
         AND (st.city_id IS NULL OR c.is_empty = true)`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north, pattern],
    );
    return rows.map((r) => ({
      segmentId: String(r.id),
      lon: Number(r.lon),
      lat: Number(r.lat),
      details: { streetName: r.street_name },
    }));
  }
}
