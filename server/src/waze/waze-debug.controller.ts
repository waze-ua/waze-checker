import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiKeyGuard } from '../common/api-key.guard';
import { WazeSessionService } from '../waze-session/waze-session.service';
import { ChecksService } from '../checks/checks.service';
import { WazeClientService } from './waze-client.service';
import type { WazeCollection } from './waze-features.types';

interface DebugFeaturesDto {
  west?: number;
  south?: number;
  east?: number;
  north?: number;
  /** Optional subset of check codes for run-checks. */
  checks?: string[];
}

const DEFAULT_ROAD_TYPES = [
  1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 16, 17, 18, 19, 20, 22,
];

/** Development helper: fetch one bbox live and report collection sizes. */
@Controller('debug')
@UseGuards(ApiKeyGuard)
export class WazeDebugController {
  constructor(
    private readonly waze: WazeClientService,
    private readonly sessions: WazeSessionService,
    private readonly checks: ChecksService,
  ) {}

  /** Re-run all enabled checks over an arbitrary bbox (no fetching). */
  @Post('run-checks')
  async runChecks(@Body() body: DebugFeaturesDto) {
    const { west, south, east, north } = body;
    if ([west, south, east, north].some((v) => typeof v !== 'number')) {
      throw new BadRequestException('west, south, east, north are required');
    }
    const startedAt = Date.now();
    await this.checks.runForBbox(
      { west: west!, south: south!, east: east!, north: north! },
      Array.isArray(body.checks) && body.checks.length
        ? body.checks
        : undefined,
    );
    return { ok: true, tookMs: Date.now() - startedAt };
  }

  @Post('features')
  async features(@Body() body: DebugFeaturesDto) {
    const { west, south, east, north } = body;
    if ([west, south, east, north].some((v) => typeof v !== 'number')) {
      throw new BadRequestException('west, south, east, north are required');
    }
    const session = await this.sessions.activeCookie();
    if (!session) {
      throw new BadRequestException('No active Waze session');
    }
    const data = await this.waze.fetchFeatures(
      { west: west!, south: south!, east: east!, north: north! },
      session.cookie,
      { roadTypes: DEFAULT_ROAD_TYPES, csrfToken: session.csrfToken },
    );
    const counts: Record<string, number | string> = {};
    for (const [key, value] of Object.entries(data)) {
      const coll = value as WazeCollection<unknown> | null;
      if (coll && Array.isArray(coll.objects)) {
        counts[key] = coll.objects.length;
      } else if (value && typeof value === 'object') {
        counts[key] = `object(${Object.keys(value).length} keys)`;
      }
    }
    return { counts };
  }
}
