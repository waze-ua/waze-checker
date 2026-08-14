import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/**
 * CH-10: a segment carries an ALTERNATE street whose name is a route number
 * (М1, Р23, Е30…) attached to a city. Route-number streets must be
 * city-less so they continue the same street identity through settlements.
 */
@Injectable()
export class RouteAlternateWithCityCheck implements CheckDefinition {
  readonly code = 'route-alternate-with-city';
  readonly label = 'Route-number alternate bound to a city';
  readonly description =
    'Alternate street name is a route number but the street belongs to a city';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const pattern = ctx.rules.routeNumberPattern;
    if (!pattern) return [];
    const rows: {
      id: string;
      alt_name: string;
      alt_street_id: string;
      city_name: string | null;
      primary_name: string | null;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `SELECT s.id,
              alt.name AS alt_name,
              alt.id AS alt_street_id,
              c.name AS city_name,
              pst.name AS primary_name,
              ST_X(ST_PointOnSurface(s.geom)) AS lon,
              ST_Y(ST_PointOnSurface(s.geom)) AS lat
       FROM segments s
       CROSS JOIN LATERAL jsonb_array_elements_text(s.street_ids) AS a(sid)
       JOIN streets alt ON alt.id = a.sid::bigint
       JOIN cities c ON c.id = alt.city_id AND c.is_empty = false
       LEFT JOIN streets pst ON pst.id = s.primary_street_id
       WHERE s.deleted_at IS NULL
         AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
         AND alt.name ~* $5`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north, pattern],
    );

    // One finding per segment; collect all offending alternates.
    const bySegment = new Map<string, CheckFinding>();
    for (const r of rows) {
      const id = String(r.id);
      const existing = bySegment.get(id);
      if (existing) {
        (existing.details.alternates as string[]).push(r.alt_name);
      } else {
        bySegment.set(id, {
          segmentId: id,
          lon: Number(r.lon),
          lat: Number(r.lat),
          details: {
            alternates: [r.alt_name],
            cityName: r.city_name,
            streetName: r.primary_name,
          },
        });
      }
    }
    return [...bySegment.values()];
  }
}
