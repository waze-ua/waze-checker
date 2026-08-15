import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type OfficialCameraKind = 'stationary' | 'avg-zone' | 'monitoring';

/** Official enforcement equipment imported from speed-control.by. */
@Entity('official_cameras')
@Index(['kind'])
export class OfficialCameraEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 16 })
  kind!: OfficialCameraKind;

  /** Raw title, e.g. "M8-183.084/two ways/PoliScan M1HP/70/70". */
  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  route!: string | null;

  /** Point for cameras, LineString for average-speed zones. */
  @Column({ type: 'geometry', srid: 4326 })
  geom!: { type: string; coordinates: unknown };

  @Column({ type: 'jsonb', default: () => `'{}'` })
  props!: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz', name: 'imported_at' })
  importedAt!: Date;
}
