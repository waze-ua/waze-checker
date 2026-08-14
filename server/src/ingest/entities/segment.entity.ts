import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Current state of a Waze segment. History lives in segment_changes.
 * geom is geometry(LineString,4326) with a GiST index (created in migration).
 */
@Entity('segments')
@Index(['roadType'])
@Index(['primaryStreetId'])
@Index(['lastSeenAt'])
export class SegmentEntity {
  /** Waze segment id. */
  @PrimaryColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'geometry', spatialFeatureType: 'LineString', srid: 4326 })
  geom!: string;

  @Column({ type: 'smallint', name: 'road_type' })
  roadType!: number;

  @Column({ type: 'smallint', name: 'routing_road_type', nullable: true })
  routingRoadType!: number | null;

  @Column({ type: 'smallint', name: 'lock_rank', nullable: true })
  lockRank!: number | null;

  @Column({ type: 'smallint', default: 0 })
  level!: number;

  @Column({ type: 'int', name: 'length_m' })
  lengthM!: number;

  @Column({ type: 'boolean', name: 'fwd_direction' })
  fwdDirection!: boolean;

  @Column({ type: 'boolean', name: 'rev_direction' })
  revDirection!: boolean;

  @Column({ type: 'smallint', name: 'fwd_max_speed', nullable: true })
  fwdMaxSpeed!: number | null;

  @Column({ type: 'smallint', name: 'rev_max_speed', nullable: true })
  revMaxSpeed!: number | null;

  @Column({ type: 'boolean', name: 'fwd_toll', default: false })
  fwdToll!: boolean;

  @Column({ type: 'boolean', name: 'rev_toll', default: false })
  revToll!: boolean;

  @Column({ type: 'int', default: 0 })
  flags!: number;

  @Column({ type: 'int', name: 'fwd_flags', default: 0 })
  fwdFlags!: number;

  @Column({ type: 'int', name: 'rev_flags', default: 0 })
  revFlags!: number;

  @Column({ type: 'boolean', name: 'fwd_turns_locked', default: false })
  fwdTurnsLocked!: boolean;

  @Column({ type: 'boolean', name: 'rev_turns_locked', default: false })
  revTurnsLocked!: boolean;

  @Column({ type: 'boolean', name: 'allow_no_direction', default: false })
  allowNoDirection!: boolean;

  @Column({ type: 'bigint', name: 'from_node_id', nullable: true })
  fromNodeId!: string | null;

  @Column({ type: 'bigint', name: 'to_node_id', nullable: true })
  toNodeId!: string | null;

  @Column({ type: 'bigint', name: 'primary_street_id', nullable: true })
  primaryStreetId!: string | null;

  @Column({ type: 'jsonb', name: 'street_ids', default: () => `'[]'` })
  streetIds!: number[];

  @Column({ type: 'bigint', name: 'junction_id', nullable: true })
  junctionId!: string | null;

  @Column({ type: 'boolean', name: 'has_hns', default: false })
  hasHns!: boolean;

  @Column({ type: 'boolean', name: 'has_closures', default: false })
  hasClosures!: boolean;

  @Column({ type: 'bigint', name: 'created_by', nullable: true })
  createdBy!: string | null;

  @Column({ type: 'bigint', name: 'created_on', nullable: true })
  createdOn!: string | null;

  @Column({ type: 'bigint', name: 'updated_by', nullable: true })
  updatedBy!: string | null;

  @Column({ type: 'bigint', name: 'updated_on', nullable: true })
  updatedOn!: string | null;

  /** Full raw Features object — preserves fields not mapped to columns. */
  @Column({ type: 'jsonb' })
  raw!: Record<string, unknown>;

  /** sha256 over normalized attributes + geometry; drives change detection. */
  @Column({ type: 'char', length: 64, name: 'attrs_hash' })
  attrsHash!: string;

  @Column({ type: 'timestamptz', name: 'first_seen_at' })
  firstSeenAt!: Date;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;

  /** Soft delete: segment vanished from a fully covering scan. */
  @Column({ type: 'timestamptz', name: 'deleted_at', nullable: true })
  deletedAt!: Date | null;
}
