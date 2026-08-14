import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type ProblemStatus = 'open' | 'resolved' | 'approved';

/**
 * A materialized check finding. dedupe_key = `<check_code>:<sorted subject ids>`
 * keeps re-detections idempotent. Status semantics:
 * - open: currently detected
 * - resolved: auto-cleared when the condition stops holding
 * - approved: human marked "intentional"; survives re-detection
 */
@Entity('problems')
@Index(['checkCode', 'status'])
@Index(['segmentId'])
export class ProblemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 64, name: 'check_code' })
  checkCode!: string;

  @Column({ type: 'bigint', name: 'segment_id' })
  segmentId!: string;

  /** Second segment for pair checks (unconnected-crossing). */
  @Column({ type: 'bigint', name: 'secondary_segment_id', nullable: true })
  secondarySegmentId!: string | null;

  @Column({ type: 'varchar', length: 191, name: 'dedupe_key', unique: true })
  dedupeKey!: string;

  /** GeoJSON Point — TypeORM serializes geometry columns via GeoJSON. */
  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    name: 'geom_point',
  })
  geomPoint!: { type: 'Point'; coordinates: [number, number] };

  @Column({ type: 'jsonb', default: () => `'{}'` })
  details!: Record<string, unknown>;

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status!: ProblemStatus;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'first_detected_at' })
  firstDetectedAt!: Date;

  @Column({ type: 'timestamptz', name: 'last_confirmed_at' })
  lastConfirmedAt!: Date;

  @Column({ type: 'timestamptz', name: 'resolved_at', nullable: true })
  resolvedAt!: Date | null;
}
