import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/**
 * CH-09: the same street name (within one city, or with no city at all)
 * maps to several street IDs in the checked area — a through road whose
 * name identity got fragmented. The street ID covering most segments in
 * the window is treated as canonical; one representative segment of every
 * other ID is flagged against it.
 */
@Injectable()
export class StreetIdFragmentationCheck implements CheckDefinition {
  readonly code = 'street-id-fragmentation';
  readonly label = 'Same name, different street IDs';
  readonly description =
    'One street name (same city or no city) split across multiple street IDs';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      street_name: string;
      city_id: string | null;
      city_name: string | null;
      street_id: string;
      seg_count: string;
      rep_seg_id: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `WITH grouped AS (
         SELECT st.name AS street_name,
                st.city_id,
                c.name AS city_name,
                st.id AS street_id,
                count(*) AS seg_count,
                min(s.id) AS rep_seg_id
         FROM segments s
         JOIN streets st ON st.id = s.primary_street_id
         LEFT JOIN cities c ON c.id = st.city_id AND c.is_empty = false
         WHERE s.deleted_at IS NULL
           AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
           AND st.name IS NOT NULL AND st.name <> ''
         GROUP BY st.name, st.city_id, c.name, st.id
       )
       SELECT g.*,
              ST_X(ST_PointOnSurface(rs.geom)) AS lon,
              ST_Y(ST_PointOnSurface(rs.geom)) AS lat
       FROM grouped g
       JOIN segments rs ON rs.id = g.rep_seg_id
       WHERE (g.street_name, COALESCE(g.city_id, -1)) IN (
         SELECT street_name, COALESCE(city_id, -1)
         FROM grouped
         GROUP BY street_name, COALESCE(city_id, -1)
         HAVING count(*) > 1
       )
       ORDER BY g.street_name, g.city_id NULLS FIRST, g.seg_count DESC`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );

    const findings: CheckFinding[] = [];
    const groups = new Map<string, typeof rows>();
    for (const r of rows) {
      const key = `${r.street_name}|${r.city_id ?? ''}`;
      const list = groups.get(key) ?? [];
      list.push(r);
      groups.set(key, list);
    }
    for (const list of groups.values()) {
      // Rows are ordered by seg_count DESC — the first is canonical.
      const canonical = list[0];
      for (const dup of list.slice(1)) {
        findings.push({
          segmentId: String(dup.rep_seg_id),
          secondarySegmentId: String(canonical.rep_seg_id),
          lon: Number(dup.lon),
          lat: Number(dup.lat),
          details: {
            streetName: dup.street_name,
            cityName: dup.city_name,
            duplicateStreetId: dup.street_id,
            canonicalStreetId: canonical.street_id,
            duplicateSegments: Number(dup.seg_count),
            canonicalSegments: Number(canonical.seg_count),
          },
        });
      }
    }
    return findings;
  }
}
