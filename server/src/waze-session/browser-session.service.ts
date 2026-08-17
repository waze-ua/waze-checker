import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { existsSync } from 'fs';
import { join } from 'path';
import { chromium } from 'playwright-core';
import { WazeSessionService } from './waze-session.service';

export const WME_URL = 'https://www.waze.com/editor?env=row';

export function defaultProfileDir(config: ConfigService): string {
  const configured = config.get<string>('wazeBrowserProfileDir');
  return configured && configured.trim()
    ? configured
    : join(process.cwd(), 'data', 'waze-profile');
}

/**
 * Keeps the Waze session alive without storing any credentials: after a
 * one-time interactive login (npm run waze:login) the persistent Chromium
 * profile holds Waze's own remember-me tokens. When the API session dies,
 * we open the profile headlessly, let the browser renew the session, and
 * lift the fresh _web_session cookie out of the context.
 */
@Injectable()
export class BrowserSessionService {
  private readonly logger = new Logger(BrowserSessionService.name);
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly sessions: WazeSessionService,
  ) {}

  private get profileDir(): string {
    return defaultProfileDir(this.config);
  }

  hasProfile(): boolean {
    return existsSync(join(this.profileDir, 'Default'));
  }

  /** Open the profile headlessly and harvest a fresh session cookie. */
  async refreshFromBrowser(): Promise<{
    ok: boolean;
    status: string;
    error?: string;
  }> {
    if (this.running) return { ok: false, status: 'already-running' };
    if (!this.hasProfile()) {
      return {
        ok: false,
        status: 'no-profile',
        error: `No browser profile at ${this.profileDir} — run "npm run waze:login" once`,
      };
    }
    this.running = true;
    try {
      const context = await chromium.launchPersistentContext(this.profileDir, {
        headless: true,
        viewport: { width: 1280, height: 800 },
      });
      try {
        const page = context.pages()[0] ?? (await context.newPage());
        await page.goto(WME_URL, {
          waitUntil: 'domcontentloaded',
          timeout: 60_000,
        });

        // Give WME time to renew the session; poll for the cookie.
        let cookieValue: string | null = null;
        let csrfToken: string | null = null;
        for (let attempt = 0; attempt < 15; attempt++) {
          await page.waitForTimeout(2000);
          const cookies = await context.cookies('https://www.waze.com');
          cookieValue =
            cookies.find((c) => c.name === '_web_session')?.value ?? null;
          csrfToken =
            cookies.find((c) => c.name === '_csrf_token')?.value ?? null;
          if (cookieValue) break;
        }
        if (!cookieValue) {
          return {
            ok: false,
            status: 'no-cookie',
            error:
              'Browser profile is logged out — re-run "npm run waze:login"',
          };
        }

        // Full validation (login/get + Features probe) and persistence.
        const status = await this.sessions.setSession(cookieValue, csrfToken);
        const ok = status.status === 'active';
        this.logger.log(
          ok
            ? `Browser refresh OK — session active for ${status.username}`
            : `Browser refresh got a cookie but validation says ${status.status}`,
        );
        return {
          ok,
          status: status.status,
          error: status.lastError ?? undefined,
        };
      } finally {
        await context.close();
      }
    } catch (err) {
      this.logger.error(`Browser refresh failed: ${String(err)}`);
      return { ok: false, status: 'error', error: String(err) };
    } finally {
      this.running = false;
    }
  }

  /** Hourly: if the API session is not active, try the browser profile. */
  @Cron('30 * * * *')
  async autoRefresh(): Promise<void> {
    if (!this.hasProfile()) return;
    const status = await this.sessions.status();
    if (status.status === 'active') return;
    this.logger.log(
      `Session is ${status.status} — attempting browser auto-login`,
    );
    await this.refreshFromBrowser();
  }
}
