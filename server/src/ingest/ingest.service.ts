import { createHash } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CountryConfigService } from '../config/country-config.service';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import type {
  Bbox,
  WazeFeaturesResponse,
  WazeSegment,
} from '../waze/waze-features.types';
import { WazeCameraEntity } from '../cameras/waze-camera.entity';
import { CityEntity } from './entities/city.entity';
import { ConnectionEntity } from './entities/connection.entity';
import { NodeEntity } from './entities/node.entity';
import { SegmentChangeEntity } from './entities/segment-change.entity';
import { SegmentEntity } from './entities/segment.entity';
import { StreetEntity } from './entities/street.entity';

export interface IngestStats {
  segmentCount: number;
  added: number;
  changed: number;
  removed: number;
}

/** Fields participating in change detection, in hash order. */
const HASH_FIELDS = [
  'roadType',
  'routingRoadType',
  'lockRank',
  'level',
  'length',
  'fwdDirection',
  'revDirection',
  'fwdMaxSpeed',
  'revMaxSpeed',
  'fwdMaxSpeedUnverified',
  'revMaxSpeedUnverified',
  'fwdToll',
  'revToll',
  'flags',
  'fwdFlags',
  'revFlags',
  'fwdTurnsLocked',
  'revTurnsLocked',
  'allowNoDirection',
  'fromNodeID',
  'toNodeID',
  'primaryStreetID',
  'streetIDs',
  'junctionID',
  'hasHNs',
  'restrictions',
] as const;

function normalizedAttrs(seg: WazeSegment): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of HASH_FIELDS) out[f] = seg[f] ?? null;
  out.geometry = seg.geometry.coordinates.map(([lon, lat]) => [
    Math.round(lon * 1e6) / 1e6,
    Math.round(lat * 1e6) / 1e6,
  ]);
  return out;
}

export function segmentAttrsHash(seg: WazeSegment): string {
  return createHash('sha256')
    .update(JSON.stringify(normalizedAttrs(seg)))
    .digest('hex');
}

function lineStringWkt(seg: WazeSegment): string {
  const pts = seg.geometry.coordinates
    .map(([lon, lat]) => `${lon} ${lat}`)
    .join(',');
  return `LINESTRING(${pts})`;
}

function midPoint(seg: WazeSegment): { lon: number; lat: number } {
  const coords = seg.geometry.coordinates;
  const [lon, lat] = coords[Math.floor(coords.length / 2)];
  return { lon, lat };
}

const CHUNK = 500;

function chunked<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);

  constructor(
    @InjectRepository(SegmentEntity)
    private readonly segments: Repository<SegmentEntity>,
    @InjectRepository(SegmentChangeEntity)
    private readonly changes: Repository<SegmentChangeEntity>,
    @InjectRepository(NodeEntity)
    private readonly nodes: Repository<NodeEntity>,
    @InjectRepository(StreetEntity)
    private readonly streets: Repository<StreetEntity>,
    @InjectRepository(CityEntity)
    private readonly cities: Repository<CityEntity>,
    @InjectRepository(ConnectionEntity)
    private readonly connections: Repository<ConnectionEntity>,
    @InjectRepository(WazeCameraEntity)
    private readonly cameras: Repository<WazeCameraEntity>,
    private readonly country: CountryConfigService,
  ) {}

  /** A segment belongs to the scanned country iff its start point does. */
  private inCountry(seg: WazeSegment): boolean {
    const [lon, lat] = seg.geometry.coordinates[0];
    return this.country.containsPoint(lon, lat);
  }

  async ingestTile(
    data: WazeFeaturesResponse,
    bbox: Bbox,
  ): Promise<IngestStats> {
    const now = new Date();
    const all = data.segments?.objects ?? [];
    // Border tiles cross into neighboring countries — drop foreign segments.
    const segs = all.filter((s) => this.inCountry(s));
    if (segs.length < all.length) {
      this.logger.log(
        `Filtered out ${all.length - segs.length} foreign segment(s)`,
      );
    }
    const keptIds = new Set(segs.map((s) => String(s.id)));

    await this.upsertCities(data, now);
    await this.upsertStreets(data, now);
    await this.upsertNodes(data, now);
    const { added, changed } = await this.upsertSegments(segs, now);
    await this.upsertConnections(data, now, keptIds);
    await this.upsertCameras(data, bbox, now);
    const removed = await this.detectRemovals(bbox, now);

    // segmentCount drives saturation/empty-tile decisions — use the kept
    // count so border tiles with only foreign roads get auto-disabled.
    return { segmentCount: segs.length, added, changed, removed };
  }

  private async upsertCities(data: WazeFeaturesResponse, now: Date) {
    const rows = (data.cities?.objects ?? []).map((c) => ({
      id: String(c.id),
      name: (c.name as string | undefined) ?? null,
      isEmpty: Boolean(c.isEmpty ?? !c.name),
      stateId: c.stateID != null ? String(c.stateID) : null,
      countryId: c.countryID != null ? String(c.countryID) : null,
      lastSeenAt: now,
    }));
    for (const part of chunked(rows, CHUNK)) {
      if (part.length) await this.cities.upsert(part, ['id']);
    }
  }

  private async upsertStreets(data: WazeFeaturesResponse, now: Date) {
    const rows = (data.streets?.objects ?? []).map((s) => ({
      id: String(s.id),
      name: s.name ?? null,
      cityId: s.cityID != null ? String(s.cityID) : null,
      lastSeenAt: now,
    }));
    for (const part of chunked(rows, CHUNK)) {
      if (part.length) await this.streets.upsert(part, ['id']);
    }
  }

  private async upsertNodes(data: WazeFeaturesResponse, now: Date) {
    const objs = (data.nodes?.objects ?? []).filter((n) =>
      this.country.containsPoint(
        n.geometry.coordinates[0],
        n.geometry.coordinates[1],
      ),
    );
    for (const part of chunked(objs, CHUNK)) {
      if (!part.length) continue;
      const values = part.map((n) => ({
        id: String(n.id),
        geom: () =>
          `ST_SetSRID(ST_MakePoint(${n.geometry.coordinates[0]}, ${n.geometry.coordinates[1]}), 4326)`,
        raw: n,
        lastSeenAt: now,
      }));
      await this.nodes
        .createQueryBuilder()
        .insert()
        .values(values as unknown as QueryDeepPartialEntity<NodeEntity>[])
        .orUpdate(['geom', 'raw', 'last_seen_at'], ['id'])
        .execute();
    }
  }

  private async upsertSegments(
    segs: WazeSegment[],
    now: Date,
  ): Promise<{ added: number; changed: number }> {
    let added = 0;
    let changed = 0;
    if (!segs.length) return { added, changed };

    const ids = segs.map((s) => String(s.id));
    const existing = new Map<string, { attrsHash: string; raw: unknown }>();
    for (const part of chunked(ids, CHUNK)) {
      const rows: { id: string; attrs_hash: string; raw: unknown }[] =
        await this.segments.query(
          `SELECT id, attrs_hash, raw FROM segments WHERE id = ANY($1)`,
          [part],
        );
      for (const r of rows) {
        existing.set(String(r.id), { attrsHash: r.attrs_hash, raw: r.raw });
      }
    }

    const changeRows: Partial<SegmentChangeEntity>[] = [];
    const toWrite: WazeSegment[] = [];
    const toTouch: string[] = [];

    for (const seg of segs) {
      const id = String(seg.id);
      const hash = segmentAttrsHash(seg);
      const prev = existing.get(id);
      if (!prev) {
        added += 1;
        toWrite.push(seg);
        const p = midPoint(seg);
        changeRows.push({
          segmentId: id,
          changeType: 'added',
          changedFields: null,
          roadType: seg.roadType,
          geomPoint: {
            type: 'Point' as const,
            coordinates: [p.lon, p.lat] as [number, number],
          },
        });
      } else if (prev.attrsHash !== hash) {
        changed += 1;
        toWrite.push(seg);
        const oldNorm = normalizedAttrs(prev.raw as WazeSegment);
        const newNorm = normalizedAttrs(seg);
        const diff: Record<string, { old: unknown; new: unknown }> = {};
        for (const key of Object.keys(newNorm)) {
          if (JSON.stringify(oldNorm[key]) !== JSON.stringify(newNorm[key])) {
            diff[key] = { old: oldNorm[key], new: newNorm[key] };
          }
        }
        const p = midPoint(seg);
        changeRows.push({
          segmentId: id,
          changeType: 'changed',
          changedFields: diff,
          roadType: seg.roadType,
          geomPoint: {
            type: 'Point' as const,
            coordinates: [p.lon, p.lat] as [number, number],
          },
        });
      } else {
        toTouch.push(id);
      }
    }

    for (const part of chunked(toWrite, 200)) {
      if (!part.length) continue;
      const values = part.map((seg) => ({
        id: String(seg.id),
        geom: () => `ST_GeomFromText('${lineStringWkt(seg)}', 4326)`,
        roadType: seg.roadType,
        routingRoadType: seg.routingRoadType,
        lockRank: seg.lockRank,
        level: seg.level ?? 0,
        lengthM: seg.length,
        fwdDirection: seg.fwdDirection,
        revDirection: seg.revDirection,
        fwdMaxSpeed: seg.fwdMaxSpeed,
        revMaxSpeed: seg.revMaxSpeed,
        fwdToll: Boolean(seg.fwdToll),
        revToll: Boolean(seg.revToll),
        flags: seg.flags ?? 0,
        fwdFlags: seg.fwdFlags ?? 0,
        revFlags: seg.revFlags ?? 0,
        fwdTurnsLocked: Boolean(seg.fwdTurnsLocked),
        revTurnsLocked: Boolean(seg.revTurnsLocked),
        allowNoDirection: Boolean(seg.allowNoDirection),
        fromNodeId: seg.fromNodeID != null ? String(seg.fromNodeID) : null,
        toNodeId: seg.toNodeID != null ? String(seg.toNodeID) : null,
        primaryStreetId:
          seg.primaryStreetID != null ? String(seg.primaryStreetID) : null,
        streetIds: seg.streetIDs ?? [],
        junctionId: seg.junctionID != null ? String(seg.junctionID) : null,
        hasHns: Boolean(seg.hasHNs),
        hasClosures: Boolean(seg.hasClosures),
        createdBy: seg.createdBy != null ? String(seg.createdBy) : null,
        createdOn: seg.createdOn != null ? String(seg.createdOn) : null,
        updatedBy: seg.updatedBy != null ? String(seg.updatedBy) : null,
        updatedOn: seg.updatedOn != null ? String(seg.updatedOn) : null,
        raw: seg,
        attrsHash: segmentAttrsHash(seg),
        firstSeenAt: now,
        lastSeenAt: now,
        deletedAt: null,
      }));
      await this.segments
        .createQueryBuilder()
        .insert()
        .values(values as unknown as QueryDeepPartialEntity<SegmentEntity>[])
        .orUpdate(
          [
            'geom',
            'road_type',
            'routing_road_type',
            'lock_rank',
            'level',
            'length_m',
            'fwd_direction',
            'rev_direction',
            'fwd_max_speed',
            'rev_max_speed',
            'fwd_toll',
            'rev_toll',
            'flags',
            'fwd_flags',
            'rev_flags',
            'fwd_turns_locked',
            'rev_turns_locked',
            'allow_no_direction',
            'from_node_id',
            'to_node_id',
            'primary_street_id',
            'street_ids',
            'junction_id',
            'has_hns',
            'has_closures',
            'created_by',
            'created_on',
            'updated_by',
            'updated_on',
            'raw',
            'attrs_hash',
            'last_seen_at',
            'deleted_at',
          ],
          ['id'],
        )
        .execute();
    }

    for (const part of chunked(toTouch, CHUNK)) {
      if (part.length) {
        await this.segments.update(
          { id: In(part) },
          { lastSeenAt: now, deletedAt: null },
        );
      }
    }

    if (changeRows.length) {
      await this.changes.save(this.changes.create(changeRows));
    }

    return { added, changed };
  }

  private async upsertConnections(
    data: WazeFeaturesResponse,
    now: Date,
    keptIds: Set<string>,
  ) {
    const conns = data.connections;
    if (!conns || typeof conns !== 'object' || Array.isArray(conns)) return;
    const rows: Partial<ConnectionEntity>[] = [];
    const keyRe = /^(\d+)([fr])$/;
    for (const [fromKey, targets] of Object.entries(
      conns as Record<string, Record<string, { navigable?: boolean }>>,
    )) {
      const fm = keyRe.exec(fromKey);
      if (!fm || !targets || typeof targets !== 'object') continue;
      if (!keptIds.has(fm[1])) continue;
      for (const [toKey, info] of Object.entries(targets)) {
        const tm = keyRe.exec(toKey);
        if (!tm) continue;
        rows.push({
          fromSegmentId: fm[1],
          fromDir: fm[2] as 'f' | 'r',
          toSegmentId: tm[1],
          toDir: tm[2] as 'f' | 'r',
          navigable: info?.navigable !== false,
          lastSeenAt: now,
        });
      }
    }
    for (const part of chunked(rows, CHUNK)) {
      if (part.length) {
        await this.connections.upsert(part, [
          'fromSegmentId',
          'fromDir',
          'toSegmentId',
          'toDir',
        ]);
      }
    }
  }

  /**
   * Upsert Waze enforcement cameras. In the current API the legacy
   * `cameras` collection is empty (at least for Belarus) — cameras live in
   * `permanentHazards` as type 10 (subTypes e.g. RED_LIGHT, speedLimit,
   * direction, segmentId). Both sources are merged here.
   */
  private async upsertCameras(
    data: WazeFeaturesResponse,
    bbox: Bbox,
    now: Date,
  ) {
    const legacy: Record<string, unknown>[] =
      (data.cameras as { objects?: Record<string, unknown>[] } | undefined)
        ?.objects ?? [];
    const hazards: Record<string, unknown>[] = (
      (
        data.permanentHazards as
          { objects?: Record<string, unknown>[] } | undefined
      )?.objects ?? []
    ).filter((h) => h.type === 10);
    const objs: Record<string, unknown>[] = [
      ...legacy,
      ...hazards.map((h) => ({
        ...h,
        type:
          Array.isArray(h.subTypes) && h.subTypes.length
            ? `HAZARD_CAMERA:${(h.subTypes as string[]).join('+')}`
            : 'HAZARD_CAMERA',
        speed: h.speedLimit,
      })),
    ];
    const rows: Partial<WazeCameraEntity>[] = [];
    for (const c of objs) {
      const geometry = c.geometry as
        { type: string; coordinates: [number, number] } | undefined;
      if (!geometry || geometry.type !== 'Point' || c.id == null) continue;
      if (
        !this.country.containsPoint(
          geometry.coordinates[0],
          geometry.coordinates[1],
        )
      ) {
        continue;
      }
      const speedRaw = c.speed ?? c.speedLimit;
      const id = c.id as string | number;
      rows.push({
        id: typeof id === 'number' ? String(id) : id,
        type: (c.type as string | undefined) ?? null,
        speed: typeof speedRaw === 'number' ? speedRaw : null,
        geom: { type: 'Point', coordinates: geometry.coordinates },
        raw: c,
        firstSeenAt: now,
        lastSeenAt: now,
        deletedAt: null,
      });
    }
    for (const part of chunked(rows, CHUNK)) {
      if (!part.length) continue;
      await this.cameras
        .createQueryBuilder()
        .insert()
        .values(part as QueryDeepPartialEntity<WazeCameraEntity>[])
        .orUpdate(
          ['type', 'speed', 'geom', 'raw', 'last_seen_at', 'deleted_at'],
          ['id'],
        )
        .execute();
    }
    // Cameras fully inside the bbox that were not confirmed disappear.
    await this.cameras.query(
      `UPDATE waze_cameras SET deleted_at = $1
       WHERE deleted_at IS NULL
         AND last_seen_at < $1
         AND geom @ ST_MakeEnvelope($2, $3, $4, $5, 4326)`,
      [now, bbox.west, bbox.south, bbox.east, bbox.north],
    );
  }

  /**
   * Soft-delete segments whose whole geometry lies inside the scanned bbox
   * but were not confirmed by this fetch. Border-crossing segments are left
   * alone — another tile owns part of them.
   */
  private async detectRemovals(bbox: Bbox, fetchTime: Date): Promise<number> {
    const gone: { id: string; road_type: number; lon: number; lat: number }[] =
      await this.segments.query(
        `SELECT id, road_type,
                ST_X(ST_PointOnSurface(geom)) AS lon,
                ST_Y(ST_PointOnSurface(geom)) AS lat
         FROM segments
         WHERE deleted_at IS NULL
           AND last_seen_at < $1
           AND geom @ ST_MakeEnvelope($2, $3, $4, $5, 4326)`,
        [fetchTime, bbox.west, bbox.south, bbox.east, bbox.north],
      );
    if (!gone.length) return 0;

    const ids = gone.map((g) => String(g.id));
    await this.segments.update({ id: In(ids) }, { deletedAt: fetchTime });
    await this.changes.save(
      this.changes.create(
        gone.map((g) => ({
          segmentId: String(g.id),
          changeType: 'removed' as const,
          changedFields: null,
          roadType: g.road_type,
          geomPoint: {
            type: 'Point' as const,
            coordinates: [Number(g.lon), Number(g.lat)] as [number, number],
          },
        })),
      ),
    );
    this.logger.log(`Soft-deleted ${gone.length} vanished segment(s)`);
    return gone.length;
  }
}
