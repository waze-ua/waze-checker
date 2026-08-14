import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('cities')
export class CityEntity {
  /** Waze city id. */
  @PrimaryColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text', nullable: true })
  name!: string | null;

  /** True when the city has no name (Waze "empty city"). */
  @Column({ type: 'boolean', name: 'is_empty', default: false })
  isEmpty!: boolean;

  @Column({ type: 'bigint', name: 'state_id', nullable: true })
  stateId!: string | null;

  @Column({ type: 'bigint', name: 'country_id', nullable: true })
  countryId!: string | null;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;
}
