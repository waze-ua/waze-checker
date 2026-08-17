import 'dotenv/config';
import { join } from 'path';
import { chromium } from 'playwright-core';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { WazeSessionService } from '../waze-session/waze-session.service';
import { WME_URL } from '../waze-session/browser-session.service';

/**
 * One-time interactive login: opens a headed Chromium with the persistent
 * profile, waits for you to complete the Waze login (email code / SSO,
 * check "Remember this device"), then stores the captured session.
 */
async function main() {
  process.env.SCANNER_DISABLED = '1';
  const profileDir =
    process.env.WAZE_BROWSER_PROFILE_DIR ??
    join(process.cwd(), 'data', 'waze-profile');

  console.log(`Opening Chromium with profile: ${profileDir}`);
  console.log('Log into the Waze Map Editor in the opened window.');
  console.log('Tip: check "Remember this device" during login.');

  const context = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    viewport: { width: 1366, height: 900 },
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(WME_URL, { waitUntil: 'domcontentloaded' });

  // Poll until the browser is actually logged in (up to 10 minutes) —
  // a bare _web_session cookie can exist for anonymous visitors too.
  let cookieValue: string | null = null;
  let csrfToken: string | null = null;
  for (let i = 0; i < 300; i++) {
    await page.waitForTimeout(2000);
    let loggedIn = false;
    try {
      const reply = await page.evaluate(async () => {
        const res = await fetch('/login/get', { credentials: 'include' });
        return (await res.json()) as { reply?: { login?: boolean } };
      });
      loggedIn = Boolean(reply?.reply?.login);
    } catch {
      // page may be navigating mid-login — just retry
    }
    if (!loggedIn) continue;
    const cookies = await context.cookies('https://www.waze.com');
    cookieValue = cookies.find((c) => c.name === '_web_session')?.value ?? null;
    csrfToken = cookies.find((c) => c.name === '_csrf_token')?.value ?? null;
    if (cookieValue) break;
  }
  await context.close();

  if (!cookieValue) {
    console.error('No _web_session cookie captured — login not completed.');
    process.exit(1);
  }

  console.log('Cookie captured; validating and storing…');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const sessions = app.get(WazeSessionService);
    const status = await sessions.setSession(cookieValue, csrfToken);
    console.log(
      `Session status: ${status.status}` +
        (status.username ? ` (${status.username}, rank ${status.rank})` : '') +
        (status.lastError ? ` — ${status.lastError}` : ''),
    );
    process.exit(status.status === 'active' ? 0 : 1);
  } finally {
    await app.close();
  }
}

void main();
