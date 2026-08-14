import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('streets')
export class StreetEntity {
  /** Waze street id. */
  @PrimaryColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text', nullable: true })
  name!: string | null;

  @Index()
  @Column({ type: 'bigint', name: 'city_id', nullable: true })
  cityId!: string | null;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;
}
