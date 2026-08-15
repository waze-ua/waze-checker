import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import type {
  Bbox,
  WazeFeaturesResponse,
  WazeLoginReply,
} from './waze-features.types';

export class SessionExpiredError extends Error {
  constructor() {
    super('Waze session is expired or missing (error code 100)');
  }
}

export class WazeThrottledError extends Error {
  constructor(status: number) {
    super(`Waze responded with HTTP ${status}`);
  }
}

export interface LoginGetResult {
  ok: boolean;
  username?: string;
  userId?: number;
  rank?: number;
  sessionAge?: number;
  /** Fresh _web_session value when Waze rolled the cookie. */
  rolledCookie?: string;
  error?: string;
}

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

/**
 * Low-level Waze HTTP client. All calls are serialized (concurrency 1) with a
 * politeness delay + jitter between them, and exponential backoff after
 * 429/5xx streaks. Session cookies are passed in by the caller
 * (WazeSessionService owns persistence).
 */
@Injectable()
export class WazeClientService {
  private readonly logger = new Logger(WazeClientService.name);
  private readonly http: AxiosInstance;
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;
  private consecutiveErrors = 0;

  constructor(private readonly config: ConfigService) {
    this.http = axios.create({
      timeout: this.config.get<number>('httpTimeoutMs') ?? 45000,
      validateStatus: () => true,
      headers: { 'User-Agent': USER_AGENT },
    });
  }

  private get base(): string {
    return this.config.get<string>('wazeBase') ?? 'https://www.waze.com';
  }

  private get server(): string {
    return this.config.get<string>('wazeServer') ?? 'row-Descartes';
  }

  /** Serialize requests and respect delay + jitter + error backoff. */
  private schedule<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const baseDelay = this.config.get<number>('requestDelayMs') ?? 150;
      const jitter = baseDelay * (0.7 + Math.random() * 0.6);
      const backoff =
        this.consecutiveErrors > 0
          ? Math.min(30 * 60_000, 30_000 * 2 ** (this.consecutiveErrors - 1))
          : 0;
      const waitUntil = this.lastRequestAt + Math.max(jitter, backoff);
      const wait = waitUntil - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastRequestAt = Date.now();
      return job();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private cookieHeader(webSession: string, csrfToken?: string | null): string {
    const parts = [`_web_session=${webSession}`];
    if (csrfToken) parts.push(`_csrf_token=${csrfToken}`);
    return parts.join('; ');
  }

  async fetchFeatures(
    bbox: Bbox,
    webSession: string,
    opts: {
      roadTypes: number[];
      csrfToken?: string | null;
      language?: string;
    },
  ): Promise<WazeFeaturesResponse> {
    return this.schedule(async () => {
      const params = new URLSearchParams({
        bbox: `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`,
        language: opts.language ?? 'en',
        v: '2',
        apiV2: 'true',
        roadTypes: opts.roadTypes.join(','),
        cameras: 'true',
        permanentHazards: 'true',
        zoomLevel: '17',
      });
      const url = `${this.base}/${this.server}/app/Features?${params}`;
      const res = await this.http.get<WazeFeaturesResponse>(url, {
        headers: {
          Cookie: this.cookieHeader(webSession, opts.csrfToken),
          Referer: `${this.base}/editor`,
        },
      });

      if (res.status === 429 || res.status >= 500) {
        this.consecutiveErrors += 1;
        this.logger.warn(
          `Features HTTP ${res.status} (error streak ${this.consecutiveErrors})`,
        );
        throw new WazeThrottledError(res.status);
      }

      const body = res.data;
      if (body && body.errorLevel === 'ERROR') {
        const codes = (body.errorList ?? []).map((e) => e.code);
        if (codes.includes(100)) {
          // Session death is not an upstream failure; no backoff.
          this.consecutiveErrors = 0;
          throw new SessionExpiredError();
        }
        this.consecutiveErrors += 1;
        throw new Error(
          `Features error: ${JSON.stringify(body.errorList ?? [])}`,
        );
      }
      if (res.status !== 200 || !body || typeof body !== 'object') {
        this.consecutiveErrors += 1;
        throw new Error(`Features unexpected HTTP ${res.status}`);
      }

      this.consecutiveErrors = 0;
      return body;
    });
  }

  /** Validate a session via /login/get; captures a rolled cookie if any. */
  async loginGet(
    webSession: string,
    csrfToken?: string | null,
  ): Promise<LoginGetResult> {
    return this.schedule(async () => {
      const res = await this.http.get<WazeLoginReply>(
        `${this.base}/login/get`,
        {
          // Note: Waze answers HTTP 406 when an Accept: application/json
          // header is sent to /login/get — send no Accept header at all.
          headers: {
            Cookie: this.cookieHeader(webSession, csrfToken),
          },
        },
      );

      if (res.status === 429 || res.status >= 500) {
        this.consecutiveErrors += 1;
        throw new WazeThrottledError(res.status);
      }
      this.consecutiveErrors = 0;

      const reply = res.data?.reply;
      if (!reply || !reply.login) {
        return {
          ok: false,
          error: `login/get HTTP ${res.status}: ${JSON.stringify(res.data ?? null).slice(0, 200)}`,
        };
      }

      let rolledCookie: string | undefined;
      const setCookies = res.headers['set-cookie'];
      if (Array.isArray(setCookies)) {
        for (const sc of setCookies) {
          const m = /_web_session=([^;]+)/.exec(sc);
          if (m && m[1] && m[1] !== webSession) rolledCookie = m[1];
        }
      }

      return {
        ok: true,
        username: reply.message,
        userId: reply.user_id,
        rank: reply.rank,
        sessionAge: reply.session_age,
        rolledCookie,
      };
    });
  }
}
