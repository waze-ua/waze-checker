import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { CronJob } from 'cron';
import { Repository } from 'typeorm';
import { CountryConfigService } from '../config/country-config.service';
import { IngestService } from '../ingest/ingest.service';
import {
  SessionExpiredError,
  WazeClientService,
} from '../waze/waze-client.service';
import { WazeSessionService } from '../waze-session/waze-session.service';
import { ChecksService } from '../checks/checks.service';
import { ScanTileEntity } from './entities/scan-tile.entity';
import { buildSeedGrid, makeTileKey, quadSplit } from './tile-grid';

const MIN_TILE_DEG = 0.0008;
const MAX_RETRIES = 5;
const MIN_SPREAD_DELAY_MS = 1000;

export interface ScannerStatus {
  enabled: boolean;
  tileCounts: Record<string, number>;
  disabledTiles: number;
  lastTickAt: string | null;
  lastTickResult: string | null;
  sessionStatus: string;
}

@Injectable()
export class ScannerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ScannerService.name);
  private tickRunning = false;
  private tickPending = false;
  private timer: NodeJS.Timeout | null = null;
  private lastTickAt: Date | null = null;
  private lastTickResult: string | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly country: CountryConfigService,
    private readonly waze: WazeClientService,
    private readonly sessions: WazeSessionService,
    private readonly ingest: IngestService,
    private readonly scheduler: SchedulerRegistry,
    @InjectRepository(ScanTileEntity)
    private readonly tiles: Repository<ScanTileEntity>,
    @Optional() private readonly checks?: ChecksService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.SCANNER_DISABLED === '1') {
      this.logger.log('Scanner disabled (SCANNER_DISABLED=1)');
      return;
    }
    const cronExpr = this.config.get<string>('scanCron') ?? '';
    if (cronExpr.trim()) {
      const job = new CronJob(cronExpr.trim(), () => void this.runTick());
      this.scheduler.addCronJob('wazeScan', job);
      job.start();
      this.logger.log(`Scanner scheduled by cron: ${cronExpr}`);
      return;
    }
    this.scheduleNextTick(10_000);
    this.logger.log('Scanner scheduled with self-pacing spread');
  }

  /**
   * Tick delay. While a backlog of never-scanned (pending/failed) tiles
   * exists — e.g. after the initial seed or a quad-split wave — drain it at
   * request-politeness speed. Once the queue is in steady state, spread
   * re-scans so a full pass takes scanFullPassDays.
   */
  private async spreadDelayMs(): Promise<number> {
    const backlog = await this.tiles
      .createQueryBuilder('t')
      .where('t.auto_scan_disabled = false')
      .andWhere(`t.status IN ('pending', 'failed')`)
      .getCount();
    if (backlog > 0) return MIN_SPREAD_DELAY_MS;

    const tileCount = Math.max(
      1,
      await this.tiles.count({ where: { autoScanDisabled: false } }),
    );
    const days = this.config.get<number>('scanFullPassDays') ?? 7;
    const perRun = this.config.get<number>('scanTilesPerRun') ?? 1;
    return Math.max(
      MIN_SPREAD_DELAY_MS,
      Math.floor((days * 86_400_000 * perRun) / tileCount),
    );
  }

  private scheduleNextTick(delayMs: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.runTick(), delayMs);
  }

  async reseed(): Promise<{ seeded: number; total: number }> {
    const cfg = this.country.country;
    const grid = buildSeedGrid(cfg.code, this.country.polygon, cfg.seedCellDeg);
    let seeded = 0;
    for (let i = 0; i < grid.length; i += 500) {
      const part = grid.slice(i, i + 500).map((t) => ({
        regionId: t.regionId,
        minLon: t.minLon,
        minLat: t.minLat,
        maxLon: t.maxLon,
        maxLat: t.maxLat,
        tileKey: makeTileKey(t),
        depth: t.depth,
        parentTileKey: t.parentTileKey,
      }));
      const res = await this.tiles
        .createQueryBuilder()
        .insert()
        .values(part)
        .orIgnore()
        .execute();
      seeded += res.identifiers.filter(Boolean).length;
    }
    const total = await this.tiles.count();
    this.logger.log(`Reseed: ${seeded} new tiles inserted, ${total} total`);
    return { seeded, total };
  }

  async status(): Promise<ScannerStatus> {
    const rows: { status: string; count: string }[] = await this.tiles.query(
      `SELECT status, count(*)::text AS count FROM scan_tiles GROUP BY status`,
    );
    const tileCounts: Record<string, number> = {};
    for (const r of rows) tileCounts[r.status] = Number(r.count);
    const disabledTiles = await this.tiles.count({
      where: { autoScanDisabled: true },
    });
    const session = await this.sessions.status();
    return {
      enabled: true,
      tileCounts,
      disabledTiles,
      lastTickAt: this.lastTickAt?.toISOString() ?? null,
      lastTickResult: this.lastTickResult,
      sessionStatus: session.status,
    };
  }

  /** Public trigger (API/debug); coalesces with the scheduled loop. */
  async runTick(): Promise<void> {
    if (this.tickRunning) {
      this.tickPending = true;
      return;
    }
    this.tickRunning = true;
    try {
      await this.tickBody();
    } catch (err) {
      this.logger.error(`Tick failed: ${String(err)}`);
      this.lastTickResult = `error: ${String(err)}`;
    } finally {
      this.tickRunning = false;
      this.lastTickAt = new Date();
      const pending = this.tickPending;
      this.tickPending = false;
      if (!(this.config.get<string>('scanCron') ?? '').trim()) {
        this.scheduleNextTick(pending ? 500 : await this.spreadDelayMs());
      } else if (pending) {
        setImmediate(() => void this.runTick());
      }
    }
  }

  private async tickBody(): Promise<void> {
    const session = await this.sessions.activeCookie();
    if (!session) {
      this.lastTickResult = 'paused: no active waze session';
      return;
    }

    const perRun = this.config.get<number>('scanTilesPerRun') ?? 1;
    const rescanAfterMs =
      this.config.get<number>('scanRescanAfterMs') ?? 604_800_000;
    const staleBefore = new Date(Date.now() - rescanAfterMs);

    const eligible = await this.tiles
      .createQueryBuilder('t')
      .where('t.auto_scan_disabled = false')
      .andWhere(
        `(t.status = 'pending'
          OR (t.status = 'failed' AND t.retry_count < :maxRetries)
          OR (t.status = 'done' AND t.last_scan_completed_at < :staleBefore))`,
        { maxRetries: MAX_RETRIES, staleBefore },
      )
      .orderBy(
        `CASE t.status WHEN 'pending' THEN 0 WHEN 'failed' THEN 1 ELSE 2 END`,
      )
      .addOrderBy('t.last_scan_completed_at', 'ASC', 'NULLS FIRST')
      .take(perRun)
      .getMany();

    if (!eligible.length) {
      this.lastTickResult = 'idle: no eligible tiles';
      return;
    }

    for (const tile of eligible) {
      await this.scanTile(tile, session);
    }
  }

  private async scanTile(
    tile: ScanTileEntity,
    session: { cookie: string; csrfToken: string | null },
  ): Promise<void> {
    const cfg = this.country.country;
    const bbox = {
      west: tile.minLon,
      south: tile.minLat,
      east: tile.maxLon,
      north: tile.maxLat,
    };
    try {
      const data = await this.waze.fetchFeatures(bbox, session.cookie, {
        roadTypes: cfg.roadTypes,
        csrfToken: session.csrfToken,
      });
      const stats = await this.ingest.ingestTile(data, bbox);

      tile.lastSegmentCount = stats.segmentCount;
      tile.retryCount = 0;
      tile.lastError = null;
      tile.status = 'done';
      tile.lastScanCompletedAt = new Date();

      if (stats.segmentCount === 0) {
        tile.autoScanDisabled = true;
      }

      const saturatedAt = this.config.get<number>('scannerSaturatedAt') ?? 3000;
      const maxDepth = this.config.get<number>('maxQuadDepth') ?? 6;
      const spanLon = tile.maxLon - tile.minLon;
      const spanLat = tile.maxLat - tile.minLat;
      const canSplit =
        stats.segmentCount >= saturatedAt &&
        tile.depth < maxDepth &&
        spanLon > MIN_TILE_DEG * 1.5 &&
        spanLat > MIN_TILE_DEG * 1.5;

      if (canSplit) {
        const children = quadSplit({
          regionId: tile.regionId,
          minLon: tile.minLon,
          minLat: tile.minLat,
          maxLon: tile.maxLon,
          maxLat: tile.maxLat,
          depth: tile.depth,
          parentTileKey: tile.parentTileKey,
        });
        await this.tiles
          .createQueryBuilder()
          .insert()
          .values(
            children.map((c) => ({
              regionId: c.regionId,
              minLon: c.minLon,
              minLat: c.minLat,
              maxLon: c.maxLon,
              maxLat: c.maxLat,
              tileKey: makeTileKey(c),
              depth: c.depth,
              parentTileKey: c.parentTileKey,
            })),
          )
          .orIgnore()
          .execute();
        // The parent stays done+disabled; children take over from now on.
        tile.autoScanDisabled = true;
        this.logger.log(
          `Tile ${tile.tileKey.slice(0, 8)} saturated (${stats.segmentCount}) — split to depth ${tile.depth + 1}`,
        );
      }

      await this.tiles.save(tile);

      if (this.checks && stats.segmentCount > 0) {
        await this.checks.runForBbox(bbox);
      }

      this.lastTickResult = `ok: tile ${tile.tileKey.slice(0, 8)} segments=${stats.segmentCount} +${stats.added} ~${stats.changed} -${stats.removed}`;
      this.logger.log(this.lastTickResult);
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        await this.sessions.markExpired();
        this.lastTickResult = 'paused: session expired';
        return;
      }
      tile.retryCount += 1;
      tile.lastError = String(err).slice(0, 500);
      tile.status = tile.retryCount >= MAX_RETRIES ? 'failed' : 'pending';
      await this.tiles.save(tile);
      this.lastTickResult = `error on tile ${tile.tileKey.slice(0, 8)}: ${tile.lastError}`;
      this.logger.warn(this.lastTickResult);
    }
  }
}
