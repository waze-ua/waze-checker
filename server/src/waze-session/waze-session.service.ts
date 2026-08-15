import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SessionExpiredError,
  WazeClientService,
} from '../waze/waze-client.service';
import { CountryConfigService } from '../config/country-config.service';
import { WazeSessionEntity, WazeSessionStatus } from './waze-session.entity';

export interface SessionStatus {
  status: WazeSessionStatus;
  username: string | null;
  rank: number | null;
  lastValidatedAt: Date | null;
  lastError: string | null;
}

@Injectable()
export class WazeSessionService {
  private readonly logger = new Logger(WazeSessionService.name);

  constructor(
    @InjectRepository(WazeSessionEntity)
    private readonly repo: Repository<WazeSessionEntity>,
    private readonly waze: WazeClientService,
    private readonly country: CountryConfigService,
  ) {}

  /**
   * /login/get can report login=true while Descartes already rejects the
   * cookie (observed live: a 24h-old rolled cookie). The authoritative
   * probe is a tiny Features fetch.
   */
  private async probeFeatures(
    cookie: string,
    csrfToken: string | null,
  ): Promise<'ok' | 'expired'> {
    const [lon, lat] = this.country.polygon[0].outer[0];
    try {
      await this.waze.fetchFeatures(
        {
          west: lon - 0.005,
          south: lat - 0.005,
          east: lon + 0.005,
          north: lat + 0.005,
        },
        cookie,
        { roadTypes: [2, 3, 6, 7], csrfToken },
      );
      return 'ok';
    } catch (err) {
      if (err instanceof SessionExpiredError) return 'expired';
      throw err;
    }
  }

  async current(): Promise<WazeSessionEntity | null> {
    return this.repo.findOne({ where: {}, order: { createdAt: 'DESC' } });
  }

  async status(): Promise<SessionStatus> {
    const row = await this.current();
    if (!row) {
      return {
        status: 'missing',
        username: null,
        rank: null,
        lastValidatedAt: null,
        lastError: null,
      };
    }
    return {
      status: row.status,
      username: row.username,
      rank: row.rank,
      lastValidatedAt: row.lastValidatedAt,
      lastError: row.lastError,
    };
  }

  /** Returns the active cookie for scanner use, or null when unusable. */
  async activeCookie(): Promise<{
    cookie: string;
    csrfToken: string | null;
  } | null> {
    const row = await this.current();
    if (!row || row.status !== 'active') return null;
    return { cookie: row.cookie, csrfToken: row.csrfToken };
  }

  /** Paste a new _web_session (and optional _csrf_token); validates it. */
  async setSession(
    cookie: string,
    csrfToken?: string | null,
  ): Promise<SessionStatus> {
    const trimmed = cookie.trim();
    const result = await this.waze.loginGet(trimmed, csrfToken ?? null);
    let ok = result.ok;
    let error = result.ok ? null : (result.error ?? 'validation failed');
    if (ok) {
      const probe = await this.probeFeatures(trimmed, csrfToken ?? null);
      if (probe === 'expired') {
        ok = false;
        error = 'login/get accepted the cookie but Features rejects it';
      }
    }

    // Single-row model: replace whatever was stored before.
    await this.repo.clear();
    const row = this.repo.create({
      cookie: result.rolledCookie ?? trimmed,
      csrfToken: csrfToken?.trim() || null,
      username: result.username ?? null,
      wazeUserId: result.userId != null ? String(result.userId) : null,
      rank: result.rank ?? null,
      status: ok ? 'active' : 'invalid',
      lastValidatedAt: new Date(),
      lastError: error,
    });
    await this.repo.save(row);
    this.logger.log(
      result.ok
        ? `Session set for ${result.username} (rank ${result.rank})`
        : `Session rejected: ${result.error}`,
    );
    return this.status();
  }

  async clear(): Promise<void> {
    await this.repo.clear();
  }

  /** Called by the scanner when Waze answers "user is not logged in". */
  async markExpired(): Promise<void> {
    const row = await this.current();
    if (!row || row.status === 'expired') return;
    row.status = 'expired';
    row.lastError = 'Waze reported: user is not logged in (code 100)';
    await this.repo.save(row);
    this.logger.warn('Waze session marked expired — scanning paused');
  }

  /** Periodic keep-alive: revalidate and persist a rolled cookie. */
  @Cron('0 */4 * * *')
  async refresh(): Promise<void> {
    const row = await this.current();
    if (!row || row.status === 'invalid') return;
    try {
      const result = await this.waze.loginGet(row.cookie, row.csrfToken);
      row.lastValidatedAt = new Date();
      if (result.ok) {
        if (result.rolledCookie) {
          this.logger.log('Waze rolled the session cookie; persisting');
          row.cookie = result.rolledCookie;
        }
        // login/get lies near end-of-life — verify against Features too.
        const probe = await this.probeFeatures(row.cookie, row.csrfToken);
        if (probe === 'ok') {
          row.status = 'active';
          row.username = result.username ?? row.username;
          row.rank = result.rank ?? row.rank;
          row.lastError = null;
        } else {
          row.status = 'expired';
          row.lastError =
            'login/get still accepts the cookie but Features rejects it (code 100)';
          this.logger.warn('Session expired per Features probe');
        }
      } else {
        row.status = 'expired';
        row.lastError = result.error ?? 'login/get returned login=false';
      }
      await this.repo.save(row);
    } catch (err) {
      this.logger.warn(`Session refresh failed: ${String(err)}`);
    }
  }
}
