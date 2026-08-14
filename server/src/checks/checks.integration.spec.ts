import 'dotenv/config';
import { DataSource } from 'typeorm';
import type { CheckContext } from './check-definition';
import { SpeedInSettlementCheck } from './checks/speed-in-settlement.check';
import { UnconnectedCrossingCheck } from './checks/unconnected-crossing.check';
import { WithoutSpeedCheck } from './checks/simple.checks';
import { StreetIdFragmentationCheck } from './checks/street-id-fragmentation.check';
import { RouteAlternateWithCityCheck } from './checks/route-alternate-with-city.check';

/**
 * Integration tests against a real PostGIS (DATABASE_URL). Fixtures live in
 * a far-away bbox (lon ~20, lat ~40) with huge ids so they never collide
 * with scanned data; everything is removed afterwards.
 */
const url = process.env.DATABASE_URL;
const maybe = url ? describe : describe.skip;

const BASE = 900000000000000000n;
const id = (n: number) => (BASE + BigInt(n)).toString();

const BBOX = { west: 19.99, south: 39.99, east: 20.03, north: 40.03 };
const RULES = {
  settlementExpectedSpeeds: [40, 60],
  settlementSpeedFlagAt: 90,
  checksEnabled: ['speed-in-settlement', 'unconnected-crossing'],
  lockMinimums: { '3': 3, '6': 3, '4': 2, '7': 2 },
  streetNameWords: ['улица', 'проспект'],
  routeNumberPattern: '^[МMРPЕEНH]-?[0-9]+',
};
const CTX: CheckContext = { bbox: BBOX, rules: RULES };

maybe('checks (integration)', () => {
  let ds: DataSource;

  const insertSegment = async (opts: {
    n: number;
    wkt: string;
    level?: number;
    roadType?: number;
    fromNode?: number | null;
    toNode?: number | null;
    fwdMaxSpeed?: number | null;
    revMaxSpeed?: number | null;
    primaryStreet?: number | null;
    streetIds?: number[];
  }) => {
    await ds.query(
      `INSERT INTO segments (
         id, geom, road_type, level, length_m, fwd_direction, rev_direction,
         fwd_max_speed, rev_max_speed, from_node_id, to_node_id,
         primary_street_id, street_ids, raw, attrs_hash,
         first_seen_at, last_seen_at
       ) VALUES (
         $1, ST_GeomFromText($2, 4326), $3, $4, 100, true, true,
         $5, $6, $7, $8, $9, $10::jsonb, '{}', repeat('0', 64), now(), now()
       )`,
      [
        id(opts.n),
        opts.wkt,
        opts.roadType ?? 1,
        opts.level ?? 0,
        opts.fwdMaxSpeed ?? null,
        opts.revMaxSpeed ?? opts.fwdMaxSpeed ?? null,
        opts.fromNode != null ? id(opts.fromNode) : null,
        opts.toNode != null ? id(opts.toNode) : null,
        opts.primaryStreet != null ? id(opts.primaryStreet) : null,
        JSON.stringify((opts.streetIds ?? []).map((n) => id(n))),
      ],
    );
  };

  beforeAll(async () => {
    ds = new DataSource({ type: 'postgres', url });
    await ds.initialize();

    await ds.query(
      `INSERT INTO cities (id, name, is_empty, last_seen_at) VALUES
        ($1, 'Testville', false, now()),
        ($2, NULL, true, now())`,
      [id(101), id(102)],
    );
    await ds.query(
      `INSERT INTO streets (id, name, city_id, last_seen_at) VALUES
        ($1, 'Named St', $2, now()),
        ($3, 'Nowhere Rd', $4, now()),
        ($5, 'Main Road', NULL, now()),
        ($6, 'Main Road', NULL, now()),
        ($7, 'М1', $8, now()),
        ($9, 'М2', NULL, now())`,
      [
        id(201),
        id(101),
        id(202),
        id(102),
        id(203),
        id(204),
        id(205),
        id(101),
        id(206),
      ],
    );

    // Speed fixtures: 90 in a named city (flag), 60 in a named city (ok),
    // 90 in an empty city (ok).
    await insertSegment({
      n: 1,
      wkt: 'LINESTRING(20.020 40.020, 20.021 40.021)',
      roadType: 2,
      fwdMaxSpeed: 90,
      primaryStreet: 201,
      fromNode: 11,
      toNode: 12,
    });
    await insertSegment({
      n: 2,
      wkt: 'LINESTRING(20.022 40.020, 20.023 40.021)',
      roadType: 2,
      fwdMaxSpeed: 60,
      primaryStreet: 201,
      fromNode: 13,
      toNode: 14,
    });
    await insertSegment({
      n: 3,
      wkt: 'LINESTRING(20.024 40.020, 20.025 40.021)',
      roadType: 2,
      fwdMaxSpeed: 90,
      primaryStreet: 202,
      fromNode: 15,
      toNode: 16,
    });

    // Crossing fixtures.
    // Pair A: X-crossing, same level, no shared nodes -> finding.
    await insertSegment({
      n: 10,
      wkt: 'LINESTRING(20.000 40.005, 20.010 40.005)',
      fromNode: 21,
      toNode: 22,
    });
    await insertSegment({
      n: 11,
      wkt: 'LINESTRING(20.005 40.000, 20.005 40.010)',
      fromNode: 23,
      toNode: 24,
    });
    // Pair B: bridge — same X shape shifted, s2 level=1 -> no finding.
    await insertSegment({
      n: 12,
      wkt: 'LINESTRING(20.000 40.015, 20.010 40.015)',
      fromNode: 25,
      toNode: 26,
    });
    await insertSegment({
      n: 13,
      wkt: 'LINESTRING(20.005 40.011, 20.005 40.019)',
      level: 1,
      fromNode: 27,
      toNode: 28,
    });
    // Pair C: proper junction — shared node and shared endpoint -> no finding.
    await insertSegment({
      n: 14,
      wkt: 'LINESTRING(20.015 40.000, 20.016 40.001)',
      fromNode: 29,
      toNode: 30,
    });
    await insertSegment({
      n: 15,
      wkt: 'LINESTRING(20.016 40.001, 20.017 40.000)',
      fromNode: 30,
      toNode: 31,
    });

    // Street-id fragmentation: 'Main Road' (no city) split across streets
    // 203 (three segments, canonical) and 204 (one segment, duplicate).
    await insertSegment({
      n: 20,
      wkt: 'LINESTRING(20.000 40.025, 20.002 40.025)',
      fwdMaxSpeed: 90,
      primaryStreet: 203,
      fromNode: 40,
      toNode: 41,
    });
    await insertSegment({
      n: 21,
      wkt: 'LINESTRING(20.002 40.025, 20.004 40.025)',
      fwdMaxSpeed: 90,
      primaryStreet: 203,
      fromNode: 41,
      toNode: 42,
    });
    await insertSegment({
      n: 22,
      wkt: 'LINESTRING(20.004 40.025, 20.006 40.025)',
      fwdMaxSpeed: 90,
      primaryStreet: 203,
      fromNode: 42,
      toNode: 43,
    });
    await insertSegment({
      n: 23,
      wkt: 'LINESTRING(20.006 40.025, 20.008 40.025)',
      fwdMaxSpeed: 90,
      primaryStreet: 204,
      fromNode: 43,
      toNode: 44,
    });

    // Route alternate: segment 24 carries alternate 'М1' bound to Testville
    // (flag) while segment 25 carries city-less 'М2' (fine).
    await insertSegment({
      n: 24,
      wkt: 'LINESTRING(20.010 40.027, 20.012 40.027)',
      fwdMaxSpeed: 60,
      primaryStreet: 201,
      streetIds: [205],
      fromNode: 45,
      toNode: 46,
    });
    await insertSegment({
      n: 25,
      wkt: 'LINESTRING(20.012 40.027, 20.014 40.027)',
      fwdMaxSpeed: 60,
      primaryStreet: 201,
      streetIds: [206],
      fromNode: 46,
      toNode: 47,
    });
  });

  afterAll(async () => {
    await ds.query(`DELETE FROM segments WHERE id >= $1`, [id(0)]);
    await ds.query(`DELETE FROM streets WHERE id >= $1`, [id(0)]);
    await ds.query(`DELETE FROM cities WHERE id >= $1`, [id(0)]);
    await ds.destroy();
  });

  test('speed-in-settlement flags only >=90 in a named city', async () => {
    const check = new SpeedInSettlementCheck(ds);
    const findings = await check.run(CTX);
    const ids = findings.map((f) => f.segmentId).sort();
    expect(ids).toEqual([id(1)]);
    expect(findings[0].details.cityName).toBe('Testville');
    expect(findings[0].details.fwdMaxSpeed).toBe(90);
  });

  test('without-speed flags drivable segments lacking limits', async () => {
    const check = new WithoutSpeedCheck(ds);
    const findings = await check.run(CTX);
    const ids = new Set(findings.map((f) => f.segmentId));
    for (const n of [10, 11, 12, 13, 14, 15]) expect(ids.has(id(n))).toBe(true);
    for (const n of [1, 2, 3, 20, 24]) expect(ids.has(id(n))).toBe(false);
  });

  test('street-id-fragmentation flags the minority street id', async () => {
    const check = new StreetIdFragmentationCheck(ds);
    const findings = await check.run(CTX);
    const ours = findings.filter((f) => f.details.streetName === 'Main Road');
    expect(ours).toHaveLength(1);
    expect(ours[0].segmentId).toBe(id(23));
    expect(ours[0].secondarySegmentId).toBe(id(20));
    expect(ours[0].details.duplicateStreetId).toBe(id(204));
    expect(ours[0].details.canonicalStreetId).toBe(id(203));
  });

  test('route-alternate-with-city flags city-bound route numbers only', async () => {
    const check = new RouteAlternateWithCityCheck(ds);
    const findings = await check.run(CTX);
    expect(findings).toHaveLength(1);
    expect(findings[0].segmentId).toBe(id(24));
    expect(findings[0].details.alternates).toEqual(['М1']);
    expect(findings[0].details.cityName).toBe('Testville');
  });

  test('unconnected-crossing flags the X pair only', async () => {
    const check = new UnconnectedCrossingCheck(ds);
    const findings = await check.run(CTX);
    const pairs = findings.map((f) =>
      [f.segmentId, f.secondarySegmentId].sort().join('+'),
    );
    expect(pairs).toEqual([[id(10), id(11)].sort().join('+')]);
    // Intersection point is at the crossing.
    expect(findings[0].lon).toBeCloseTo(20.005, 5);
    expect(findings[0].lat).toBeCloseTo(40.005, 5);
  });
});
