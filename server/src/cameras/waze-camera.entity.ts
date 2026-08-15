import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Camera object from the Waze Features API. */
@Entity('waze_cameras')
export class WazeCameraEntity {
  /** Waze camera id. */
  @PrimaryColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  type!: string | null;

  @Column({ type: 'smallint', nullable: true })
  speed!: number | null;

  @Column({ type: 'geometry', spatialFeatureType: 'Point', srid: 4326 })
  geom!: { type: 'Point'; coordinates: [number, number] };

  @Column({ type: 'jsonb' })
  raw!: Record<string, unknown>;

  @Column({ type: 'timestamptz', name: 'first_seen_at' })
  firstSeenAt!: Date;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;

  @Column({ type: 'timestamptz', name: 'deleted_at', nullable: true })
  deletedAt!: Date | null;
}
