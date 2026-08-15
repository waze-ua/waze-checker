import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';

/** Two street pieces closer than this count as one continuing road (~500 m). */
const ADJACENCY_DEG = 0.005;

/**
 * CH-09: the same street name maps to several street IDs. Waze always
 * assigns a city to a street — "no city" is a city row with is_empty=true —
 * so grouping normalizes empty cities to one bucket. To avoid matching
 * same-named streets from unrelated villages, two street IDs are only
 * flagged when their segments touch (within ~500 m): a genuine identity
 * split of one continuous road.
 */
@Injectable()
export class StreetIdFragmentationCheck implements CheckDefinition {
  readonly code = 'street-id-fragmentation';
  readonly label = 'Same name, different street IDs';
  readonly description =
    'One street name (same city or no city) split across multiple adjacent street IDs';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows: {
      street_name: string;
      eff_city: string | null;
      city_name: string | null;
      street_id: string;
      seg_count: string;
      rep_seg_id: string;
      lon: number;
      lat: number;
    }[] = await this.ds.query(
      `WITH grouped AS (
         SELECT st.name AS street_name,
                CASE WHEN c.id IS NULL OR c.is_empty THEN NULL ELSE c.id END AS eff_city,
                CASE WHEN c.id IS NULL OR c.is_empty THEN NULL ELSE c.name END AS city_name,
                st.id AS street_id,
                count(*) AS seg_count,
                min(s.id) AS rep_seg_id
         FROM segments s
         JOIN streets st ON st.id = s.primary_street_id
         LEFT JOIN cities c ON c.id = st.city_id
         WHERE s.deleted_at IS NULL
           AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
           AND st.name IS NOT NULL AND st.name <> ''
         GROUP BY st.name, 2, 3, st.id
       )
       SELECT g.*,
              ST_X(ST_PointOnSurface(rs.geom)) AS lon,
              ST_Y(ST_PointOnSurface(rs.geom)) AS lat
       FROM grouped g
       JOIN segments rs ON rs.id = g.rep_seg_id
       WHERE (g.street_name, COALESCE(g.eff_city, -1)) IN (
         SELECT street_name, COALESCE(eff_city, -1)
         FROM grouped
         GROUP BY street_name, COALESCE(eff_city, -1)
         HAVING count(*) > 1
       )
       ORDER BY g.street_name, g.eff_city NULLS FIRST, g.seg_count DESC`,
      [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north],
    );
    if (!rows.length) return [];

    // Candidate pairs: every non-canonical street vs the canonical (most
    // segments) of its (name, effective city) group.
    const groups = new Map<string, typeof rows>();
    for (const r of rows) {
      const key = `${r.street_name}|${r.eff_city ?? ''}`;
      const list = groups.get(key) ?? [];
      list.push(r);
      groups.set(key, list);
    }
    const pairs: { dup: (typeof rows)[0]; canon: (typeof rows)[0] }[] = [];
    for (const list of groups.values()) {
      const canonical = list[0];
      for (const dup of list.slice(1)) pairs.push({ dup, canon: canonical });
    }
    if (!pairs.length) return [];

    // Keep only pairs whose segments are adjacent — one continuing road.
    const pairValues = pairs
      .map((_, i) => `($${i * 2 + 1}::bigint, $${i * 2 + 2}::bigint)`)
      .join(',');
    const pairParams = pairs.flatMap((p) => [
      p.dup.street_id,
      p.canon.street_id,
    ]);
    const adjacent: { dup_id: string; canon_id: string }[] =
      await this.ds.query(
        `SELECT DISTINCT p.dup_id, p.canon_id
       FROM (VALUES ${pairValues}) AS p(dup_id, canon_id)
       WHERE EXISTS (
         SELECT 1
         FROM segments a
         JOIN segments b
           ON b.primary_street_id = p.canon_id
          AND b.deleted_at IS NULL
          AND ST_DWithin(a.geom, b.geom, ${ADJACENCY_DEG})
         WHERE a.primary_street_id = p.dup_id
           AND a.deleted_at IS NULL
       )`,
        pairParams,
      );
    const adjacentSet = new Set(
      adjacent.map((a) => `${a.dup_id}|${a.canon_id}`),
    );

    return pairs
      .filter((p) => adjacentSet.has(`${p.dup.street_id}|${p.canon.street_id}`))
      .map(({ dup, canon }) => ({
        segmentId: String(dup.rep_seg_id),
        secondarySegmentId: String(canon.rep_seg_id),
        lon: Number(dup.lon),
        lat: Number(dup.lat),
        details: {
          streetName: dup.street_name,
          cityName: dup.city_name,
          duplicateStreetId: dup.street_id,
          canonicalStreetId: canon.street_id,
          duplicateSegments: Number(dup.seg_count),
          canonicalSegments: Number(canon.seg_count),
        },
      }));
  }
}
