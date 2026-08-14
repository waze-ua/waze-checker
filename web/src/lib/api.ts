const API_KEY_STORAGE = 'waze-checker-api-key'

export function getApiKey(): string {
  return localStorage.getItem(API_KEY_STORAGE) ?? ''
}

export function setApiKey(key: string) {
  localStorage.setItem(API_KEY_STORAGE, key)
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Api-Key': getApiKey(),
    ...(init?.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
  }
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string>) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  })
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { message?: string | string[] }
      if (body.message) {
        message = Array.isArray(body.message)
          ? body.message.join(', ')
          : body.message
      }
    } catch {
      // keep default message
    }
    throw new ApiError(res.status, message)
  }
  return res.json() as Promise<T>
}

export interface SessionStatus {
  status: 'active' | 'expired' | 'invalid' | 'missing'
  username: string | null
  rank: number | null
  lastValidatedAt: string | null
  lastError: string | null
}

export interface ScannerStatus {
  enabled: boolean
  tileCounts: Record<string, number>
  disabledTiles: number
  lastTickAt: string | null
  lastTickResult: string | null
  sessionStatus: string
}

export interface CheckInfo {
  code: string
  label: string
  description: string
}

export interface Problem {
  id: string
  checkCode: string
  segmentId: string
  secondarySegmentId: string | null
  geomPoint: { type: 'Point'; coordinates: [number, number] }
  details: Record<string, unknown>
  status: 'open' | 'resolved' | 'approved'
  note: string | null
  firstDetectedAt: string
  lastConfirmedAt: string
}

export interface ProblemSummaryRow {
  checkCode: string
  status: string
  count: number
}

export interface SegmentListItem {
  id: string
  roadType: number
  lockRank: number | null
  level: number
  lengthM: number
  fwdMaxSpeed: number | null
  revMaxSpeed: number | null
  fwdDirection: boolean
  revDirection: boolean
  hasClosures: boolean
  updatedOn: string | null
  firstSeenAt: string
  lastSeenAt: string
  /** Representative point (ST_PointOnSurface). */
  lon: number
  lat: number
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export const ROAD_TYPE_NAMES: Record<number, string> = {
  1: 'Street',
  2: 'Primary Street',
  3: 'Freeway',
  4: 'Ramp',
  5: 'Walking Trail',
  6: 'Major Highway',
  7: 'Minor Highway',
  8: 'Off-road',
  10: 'Pedestrian Bw.',
  15: 'Ferry',
  16: 'Stairway',
  17: 'Private Road',
  18: 'Railroad',
  19: 'Runway',
  20: 'Parking Lot Road',
  22: 'Narrow Street',
}

export function wmeSegmentUrl(
  lon: number,
  lat: number,
  ids: (string | null | undefined)[],
): string {
  const segments = ids.filter(Boolean).join(',')
  return `https://www.waze.com/editor?env=row&lon=${lon}&lat=${lat}&zoomLevel=17&segments=${segments}`
}
