import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  CheckContext,
  CheckDefinition,
  CheckFinding,
} from '../check-definition';
import { DRIVABLE_ROAD_TYPES } from './speed-in-settlement.check';

interface SegRow {
  id: string;
  lon: number;
  lat: number;
  [key: string]: unknown;
}

/** Shared helper: run a WHERE clause over alive segments inside the bbox. */
async function findSegments(
  ds: DataSource,
  ctx: CheckContext,
  extraSelect: string,
  where: string,
  params: unknown[] = [],
): Promise<SegRow[]> {
  return ds.query(
    `SELECT s.id,
            ST_X(ST_PointOnSurface(s.geom)) AS lon,
            ST_Y(ST_PointOnSurface(s.geom)) AS lat
            ${extraSelect ? ',' + extraSelect : ''}
     FROM segments s
     LEFT JOIN streets st ON st.id = s.primary_street_id
     LEFT JOIN cities c ON c.id = st.city_id
     WHERE s.deleted_at IS NULL
       AND s.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
       AND (${where})`,
    [ctx.bbox.west, ctx.bbox.south, ctx.bbox.east, ctx.bbox.north, ...params],
  );
}

function toFindings(
  rows: SegRow[],
  details: (r: SegRow) => Record<string, unknown>,
): CheckFinding[] {
  return rows.map((r) => ({
    segmentId: String(r.id),
    lon: Number(r.lon),
    lat: Number(r.lat),
    details: details(r),
  }));
}

/** CH-01: a drivable direction carries no speed limit. */
@Injectable()
export class WithoutSpeedCheck implements CheckDefinition {
  readonly code = 'without-speed';
  readonly label = 'Missing speed limit';
  readonly description =
    'Drivable direction without a speed limit on a drivable road type';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, s.fwd_max_speed, s.rev_max_speed, st.name AS street_name, c.name AS city_name',
      `s.road_type = ANY($5)
       AND (
         (s.fwd_direction AND COALESCE(s.fwd_max_speed, 0) = 0)
         OR (s.rev_direction AND COALESCE(s.rev_max_speed, 0) = 0)
       )`,
      [DRIVABLE_ROAD_TYPES],
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      fwdMaxSpeed: r.fwd_max_speed,
      revMaxSpeed: r.rev_max_speed,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-02: lockRank below the per-road-type minimum. */
@Injectable()
export class LowLockCheck implements CheckDefinition {
  readonly code = 'low-lock';
  readonly label = 'Lock below road-type minimum';
  readonly description =
    'Segment lock rank is lower than the configured minimum for its road type';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const minimums = ctx.rules.lockMinimums ?? {};
    const entries = Object.entries(minimums);
    if (!entries.length) return [];
    const conditions = entries
      .map(
        ([type, min]) =>
          `(s.road_type = ${Number(type)} AND COALESCE(s.lock_rank, 0) < ${Number(min)})`,
      )
      .join(' OR ');
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, s.lock_rank, st.name AS street_name, c.name AS city_name',
      conditions,
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      lockRank: r.lock_rank ?? 0,
      requiredLock: minimums[String(r.road_type)],
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-03: suspiciously short segment. */
@Injectable()
export class ShortSegmentCheck implements CheckDefinition {
  readonly code = 'short-segment';
  readonly label = 'Very short segment';
  readonly description = 'Segment shorter than 5 meters';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, s.length_m, st.name AS street_name, c.name AS city_name',
      `s.length_m < 5 AND s.road_type = ANY($5)`,
      [DRIVABLE_ROAD_TYPES],
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      lengthM: r.length_m,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-06: reverse-only direction (should be normalized A->B). */
@Injectable()
export class ReverseOnlyCheck implements CheckDefinition {
  readonly code = 'reverse-only';
  readonly label = 'Reverse-only direction';
  readonly description =
    'One-way segment driven B->A only; WME convention is to normalize to A->B';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, st.name AS street_name, c.name AS city_name',
      `s.fwd_direction = false AND s.rev_direction = true
       AND s.road_type = ANY($5)`,
      [DRIVABLE_ROAD_TYPES],
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-08: auto-created segment never touched by an editor. */
@Injectable()
export class NewSegmentCheck implements CheckDefinition {
  readonly code = 'new-segment';
  readonly label = 'Untouched auto-created segment';
  readonly description =
    'Segment whose last editor is the automatic importer (updatedBy = -1)';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, st.name AS street_name, c.name AS city_name',
      `s.updated_by = -1`,
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-05 (informational, disabled by default): unpaved flag set. */
@Injectable()
export class UnpavedCheck implements CheckDefinition {
  readonly code = 'unpaved';
  readonly label = 'Unpaved segment';
  readonly description = 'Segment with the unpaved flag bit (16) set';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, s.flags, st.name AS street_name, c.name AS city_name',
      `(s.flags & 16) <> 0 AND s.road_type = ANY($5)`,
      [DRIVABLE_ROAD_TYPES],
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      flags: r.flags,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}

/** CH-07 (informational, disabled by default): toll flag set. */
@Injectable()
export class TollCheck implements CheckDefinition {
  readonly code = 'toll';
  readonly label = 'Toll segment';
  readonly description = 'Segment with a toll flag on a drivable direction';

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async run(ctx: CheckContext): Promise<CheckFinding[]> {
    const rows = await findSegments(
      this.ds,
      ctx,
      's.road_type, s.fwd_toll, s.rev_toll, st.name AS street_name, c.name AS city_name',
      `((s.fwd_direction AND s.fwd_toll) OR (s.rev_direction AND s.rev_toll))
       AND s.road_type = ANY($5)`,
      [DRIVABLE_ROAD_TYPES],
    );
    return toFindings(rows, (r) => ({
      roadType: r.road_type,
      fwdToll: r.fwd_toll,
      revToll: r.rev_toll,
      streetName: r.street_name,
      cityName: r.city_name,
    }));
  }
}
