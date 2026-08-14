import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WazeClientService } from '../waze/waze-client.service';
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
  ) {}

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

    // Single-row model: replace whatever was stored before.
    await this.repo.clear();
    const row = this.repo.create({
      cookie: result.rolledCookie ?? trimmed,
      csrfToken: csrfToken?.trim() || null,
      username: result.username ?? null,
      wazeUserId: result.userId != null ? String(result.userId) : null,
      rank: result.rank ?? null,
      status: result.ok ? 'active' : 'invalid',
      lastValidatedAt: new Date(),
      lastError: result.ok ? null : (result.error ?? 'validation failed'),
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
        row.status = 'active';
        row.username = result.username ?? row.username;
        row.rank = result.rank ?? row.rank;
        row.lastError = null;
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
