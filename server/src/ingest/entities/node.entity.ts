import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('nodes')
export class NodeEntity {
  /** Waze node id. */
  @PrimaryColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'geometry', spatialFeatureType: 'Point', srid: 4326 })
  geom!: string;

  @Column({ type: 'jsonb' })
  raw!: Record<string, unknown>;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;
}
