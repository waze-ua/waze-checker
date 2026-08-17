export interface AppConfig {
  databaseUrl: string;
  port: number;
  adminApiKey: string;
  /** Country code matching a file in config/countries/<code>.json */
  country: string;
  wazeBase: string;
  /** Descartes server prefix: row-Descartes | Descartes | il-Descartes */
  wazeServer: string;
  /** Politeness delay between upstream Waze requests (ms); jitter is added on top. */
  requestDelayMs: number;
  httpTimeoutMs: number;
  /** Optional 5-field cron; when set it overrides the self-pacing spread. */
  scanCron: string;
  /** Target days for one full pass over all scan tiles. */
  scanFullPassDays: number;
  scanTilesPerRun: number;
  /** Re-scan a done tile after this many ms. */
  scanRescanAfterMs: number;
  /** Quad-split a tile when a fetch returns at least this many segments. */
  scannerSaturatedAt: number;
  maxQuadDepth: number;
  /** Persistent Chromium profile for credential-less session renewal. */
  wazeBrowserProfileDir: string;
}

export default (): AppConfig => ({
  databaseUrl: process.env.DATABASE_URL ?? '',
  port: Number(process.env.PORT ?? 3000),
  adminApiKey: process.env.ADMIN_API_KEY ?? '',
  country: (process.env.COUNTRY ?? 'belarus').trim().toLowerCase(),
  wazeBase: process.env.WAZE_BASE ?? 'https://www.waze.com',
  wazeServer: process.env.WAZE_SERVER ?? 'row-Descartes',
  requestDelayMs: Math.max(0, Number(process.env.REQUEST_DELAY_MS ?? 150)),
  httpTimeoutMs: Math.max(1000, Number(process.env.HTTP_TIMEOUT_MS ?? 45000)),
  scanCron: process.env.SCAN_CRON ?? '',
  // Fractional values allowed (0.2 = full pass in ~5 hours); the Waze
  // request delay still applies between fetches.
  scanFullPassDays: Math.max(
    0.05,
    Number(process.env.SCAN_FULL_PASS_DAYS ?? 7),
  ),
  scanTilesPerRun: Math.max(1, Number(process.env.SCAN_TILES_PER_RUN ?? 1)),
  scanRescanAfterMs: Math.max(
    60_000,
    Number(process.env.SCAN_RESCAN_AFTER_MS ?? 604_800_000),
  ),
  scannerSaturatedAt: Math.max(
    100,
    Number(process.env.SCANNER_SATURATED_AT ?? 3000),
  ),
  wazeBrowserProfileDir: process.env.WAZE_BROWSER_PROFILE_DIR ?? '',
  maxQuadDepth: Math.max(0, Number(process.env.MAX_QUAD_DEPTH ?? 8)),
});
