import type { Bbox } from '../waze/waze-features.types';
import type { CountryRules } from '../config/country-config.service';

export interface CheckFinding {
  segmentId: string;
  secondarySegmentId?: string | null;
  /**
   * Stable identity for dedupe when the subject is not the segment itself
   * (e.g. an official camera id) — anchor segments may vary between runs.
   */
  dedupeId?: string;
  /** Representative point for the map and zone filtering. */
  lon: number;
  lat: number;
  details: Record<string, unknown>;
}

export interface CheckContext {
  bbox: Bbox;
  rules: CountryRules;
}

export interface CheckDefinition {
  code: string;
  label: string;
  description: string;
  /** Returns current findings inside the bbox (+buffer applied by caller). */
  run(ctx: CheckContext): Promise<CheckFinding[]>;
}
