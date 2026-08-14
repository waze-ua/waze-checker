import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  piecesFromGeoJson,
  pointInPieces,
  type PolygonPiece,
} from '../scanner/geometry';

export interface CountryRules {
  settlementExpectedSpeeds: number[];
  settlementSpeedFlagAt: number;
  checksEnabled: string[];
  /** roadType -> minimum lockRank (low-lock check). */
  lockMinimums?: Record<string, number>;
  /** Words that mark a street-style name (name-without-city check). */
  streetNameWords?: string[];
  /** Regex for route numbers like М1/Р23/Е30 (route-alternate checks). */
  routeNumberPattern?: string;
}

export interface CountryConfig {
  code: string;
  name: string;
  wazeServer: string;
  polygonFile: string;
  seedCellDeg: number;
  roadTypes: number[];
  rules: CountryRules;
}

@Injectable()
export class CountryConfigService {
  private readonly logger = new Logger(CountryConfigService.name);
  private cached: CountryConfig | null = null;
  private cachedPieces: PolygonPiece[] | null = null;

  constructor(private readonly config: ConfigService) {}

  private get dir(): string {
    // config/ sits next to dist/ in the runtime image and next to src/ in dev.
    return join(process.cwd(), 'config', 'countries');
  }

  get country(): CountryConfig {
    if (!this.cached) {
      const code = this.config.get<string>('country') ?? 'belarus';
      const file = join(this.dir, `${code}.json`);
      this.cached = JSON.parse(readFileSync(file, 'utf8')) as CountryConfig;
      this.logger.log(`Loaded country config: ${this.cached.name}`);
    }
    return this.cached;
  }

  /** Country outline pieces; requires the polygon file to exist. */
  get polygon(): PolygonPiece[] {
    if (!this.cachedPieces) {
      const file = join(this.dir, this.country.polygonFile);
      const geojson: unknown = JSON.parse(readFileSync(file, 'utf8'));
      this.cachedPieces = piecesFromGeoJson(geojson);
      this.logger.log(
        `Loaded country polygon: ${this.cachedPieces.length} piece(s)`,
      );
    }
    return this.cachedPieces;
  }

  /** True when the point lies inside the country outline. */
  containsPoint(lon: number, lat: number): boolean {
    return pointInPieces(lon, lat, this.polygon);
  }
}
