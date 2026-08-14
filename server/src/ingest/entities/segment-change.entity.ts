import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type SegmentChangeType = 'added' | 'changed' | 'removed';
export type SegmentChangeStatus = 'new' | 'approved';

/**
 * Append-only change log between scans — the foundation of the phase-2
 * diff/approve feed. geom_point is a representative point of the segment
 * (GiST index in migration) for zone filtering.
 */
@Entity('segment_changes')
@Index(['status', 'detectedAt'])
@Index(['roadType'])
@Index(['segmentId'])
export class SegmentChangeEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'bigint', name: 'segment_id' })
  segmentId!: string;

  @Column({ type: 'varchar', length: 16, name: 'change_type' })
  changeType!: SegmentChangeType;

  /** field → { old, new } for 'changed'; null otherwise. */
  @Column({ type: 'jsonb', name: 'changed_fields', nullable: true })
  changedFields!: Record<string, { old: unknown; new: unknown }> | null;

  /** Denormalized for cheap Primary/Highway filtering. */
  @Column({ type: 'smallint', name: 'road_type' })
  roadType!: number;

  /** GeoJSON Point — TypeORM serializes geometry columns via GeoJSON. */
  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    name: 'geom_point',
  })
  geomPoint!: { type: 'Point'; coordinates: [number, number] };

  @Column({ type: 'varchar', length: 16, default: 'new' })
  status!: SegmentChangeStatus;

  @Column({ type: 'text', name: 'approved_by', nullable: true })
  approvedBy!: string | null;

  @Column({ type: 'timestamptz', name: 'approved_at', nullable: true })
  approvedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'detected_at' })
  detectedAt!: Date;
}
