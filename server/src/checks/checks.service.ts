import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CountryConfigService } from '../config/country-config.service';
import { ProblemEntity } from '../problems/entities/problem.entity';
import type { Bbox } from '../waze/waze-features.types';
import type { CheckDefinition, CheckFinding } from './check-definition';

/** Extra margin around a scanned tile so border geometry is re-checked. */
const BBOX_BUFFER_DEG = 0.01;

@Injectable()
export class ChecksService {
  private readonly logger = new Logger(ChecksService.name);
  private readonly registry: CheckDefinition[] = [];

  constructor(
    private readonly country: CountryConfigService,
    @InjectRepository(ProblemEntity)
    private readonly problems: Repository<ProblemEntity>,
  ) {}

  register(check: CheckDefinition) {
    this.registry.push(check);
  }

  list(): Pick<CheckDefinition, 'code' | 'label' | 'description'>[] {
    return this.registry.map(({ code, label, description }) => ({
      code,
      label,
      description,
    }));
  }

  private enabledChecks(): CheckDefinition[] {
    const enabled = new Set(this.country.country.rules.checksEnabled);
    return this.registry.filter((c) => enabled.has(c.code));
  }

  /** Run enabled checks (optionally a subset) for a bbox and sync problems. */
  async runForBbox(bbox: Bbox, only?: string[]): Promise<void> {
    const buffered: Bbox = {
      west: bbox.west - BBOX_BUFFER_DEG,
      south: bbox.south - BBOX_BUFFER_DEG,
      east: bbox.east + BBOX_BUFFER_DEG,
      north: bbox.north + BBOX_BUFFER_DEG,
    };
    const rules = this.country.country.rules;
    const checks = this.enabledChecks().filter(
      (c) => !only || only.includes(c.code),
    );
    for (const check of checks) {
      try {
        const findings = await check.run({ bbox: buffered, rules });
        await this.syncProblems(check.code, buffered, findings);
      } catch (err) {
        this.logger.error(`Check ${check.code} failed: ${String(err)}`);
      }
    }
  }

  private dedupeKey(code: string, f: CheckFinding): string {
    if (f.dedupeId) return `${code}:${f.dedupeId}`;
    const ids = [f.segmentId, f.secondarySegmentId]
      .filter((v): v is string => v != null)
      .sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1));
    return `${code}:${ids.join(':')}`;
  }

  /**
   * Upsert current findings (reopen resolved ones, keep approved as-is) and
   * auto-resolve open problems inside the bbox that were not re-confirmed.
   */
  private async syncProblems(
    code: string,
    bbox: Bbox,
    findings: CheckFinding[],
  ): Promise<void> {
    const now = new Date();
    const confirmedKeys: string[] = [];

    for (const f of findings) {
      const key = this.dedupeKey(code, f);
      confirmedKeys.push(key);
      const existing = await this.problems.findOne({
        where: { dedupeKey: key },
      });
      if (!existing) {
        await this.problems.save(
          this.problems.create({
            checkCode: code,
            segmentId: f.segmentId,
            secondarySegmentId: f.secondarySegmentId ?? null,
            dedupeKey: key,
            geomPoint: {
              type: 'Point' as const,
              coordinates: [f.lon, f.lat] as [number, number],
            },
            details: f.details,
            status: 'open',
            lastConfirmedAt: now,
          }),
        );
      } else {
        existing.lastConfirmedAt = now;
        existing.details = f.details;
        if (existing.status === 'resolved') {
          existing.status = 'open';
          existing.resolvedAt = null;
        }
        await this.problems.save(existing);
      }
    }

    // Sweep: open problems of this check inside the bbox not seen this run.
    await this.problems.query(
      `UPDATE problems
       SET status = 'resolved', resolved_at = $1
       WHERE check_code = $2
         AND status = 'open'
         AND last_confirmed_at < $1
         AND geom_point && ST_MakeEnvelope($3, $4, $5, $6, 4326)
         ${confirmedKeys.length ? 'AND dedupe_key != ALL($7)' : ''}`,
      confirmedKeys.length
        ? [
            now,
            code,
            bbox.west,
            bbox.south,
            bbox.east,
            bbox.north,
            confirmedKeys,
          ]
        : [now, code, bbox.west, bbox.south, bbox.east, bbox.north],
    );
  }
}
