import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ScanTileStatus = 'pending' | 'done' | 'failed';

@Entity('scan_tiles')
@Index(['status'])
@Index(['autoScanDisabled', 'status'])
export class ScanTileEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Region within the country the tile belongs to (single owner). */
  @Column({ type: 'varchar', length: 64, name: 'region_id' })
  regionId!: string;

  @Column({ type: 'double precision', name: 'min_lon' })
  minLon!: number;

  @Column({ type: 'double precision', name: 'min_lat' })
  minLat!: number;

  @Column({ type: 'double precision', name: 'max_lon' })
  maxLon!: number;

  @Column({ type: 'double precision', name: 'max_lat' })
  maxLat!: number;

  /** sha256 of region|depth|rounded bounds — idempotent reseed key. */
  @Column({ type: 'varchar', length: 128, name: 'tile_key', unique: true })
  tileKey!: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status!: ScanTileStatus;

  @Column({ type: 'int', default: 0 })
  depth!: number;

  @Column({
    type: 'varchar',
    length: 128,
    nullable: true,
    name: 'parent_tile_key',
  })
  parentTileKey!: string | null;

  @Column({ type: 'int', name: 'retry_count', default: 0 })
  retryCount!: number;

  @Column({ type: 'text', nullable: true, name: 'last_error' })
  lastError!: string | null;

  /** Skip flag for repeatedly empty tiles. */
  @Column({ type: 'boolean', name: 'auto_scan_disabled', default: false })
  autoScanDisabled!: boolean;

  /** Segment count from the last fetch — saturation telemetry. */
  @Column({ type: 'int', name: 'last_segment_count', nullable: true })
  lastSegmentCount!: number | null;

  @Column({
    type: 'timestamptz',
    nullable: true,
    name: 'last_scan_completed_at',
  })
  lastScanCompletedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt!: Date;
}
