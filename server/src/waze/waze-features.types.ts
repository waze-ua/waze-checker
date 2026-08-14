export interface WazeFeaturesError {
  code: number;
  details: string;
}

export interface WazeCollection<T> {
  objects: T[];
}

export interface WazeSegment {
  id: number;
  roadType: number;
  routingRoadType: number | null;
  lockRank: number | null;
  level: number;
  length: number;
  fwdDirection: boolean;
  revDirection: boolean;
  fwdMaxSpeed: number | null;
  revMaxSpeed: number | null;
  fwdToll: boolean;
  revToll: boolean;
  flags: number;
  fwdFlags: number;
  revFlags: number;
  fwdTurnsLocked: boolean;
  revTurnsLocked: boolean;
  allowNoDirection: boolean;
  fromNodeID: number | null;
  toNodeID: number | null;
  primaryStreetID: number | null;
  streetIDs: number[];
  junctionID: number | null;
  hasHNs: boolean;
  hasClosures: boolean;
  createdBy: number | null;
  createdOn: number | null;
  updatedBy: number | null;
  updatedOn: number | null;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  [key: string]: unknown;
}

export interface WazeNode {
  id: number;
  geometry: { type: 'Point'; coordinates: [number, number] };
  [key: string]: unknown;
}

export interface WazeStreet {
  id: number;
  name: string | null;
  cityID: number | null;
  [key: string]: unknown;
}

export interface WazeCity {
  id: number;
  name?: string | null;
  isEmpty?: boolean;
  stateID?: number | null;
  countryID?: number | null;
  [key: string]: unknown;
}

export interface WazeUser {
  id: number;
  userName: string;
  rank: number;
  [key: string]: unknown;
}

export interface WazeFeaturesResponse {
  errorLevel?: string;
  errorList?: WazeFeaturesError[];
  users?: WazeCollection<WazeUser>;
  segments?: WazeCollection<WazeSegment>;
  nodes?: WazeCollection<WazeNode>;
  streets?: WazeCollection<WazeStreet>;
  cities?: WazeCollection<WazeCity>;
  /** Shape verified at ingest time: either a keyed map or a collection. */
  connections?: unknown;
  [key: string]: unknown;
}

export interface WazeLoginReply {
  reply?: {
    error: number;
    message: string;
    user_id: number;
    rank: number;
    email?: string;
    session_age?: number;
    login: boolean;
  };
}

export interface Bbox {
  west: number;
  south: number;
  east: number;
  north: number;
}
