import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A normalized turn possibility: from segment (in direction dir) into
 * to_segment. Presence of the row means the turn is allowed.
 */
@Entity('connections')
@Index(['toSegmentId'])
export class ConnectionEntity {
  @PrimaryColumn({ type: 'bigint', name: 'from_segment_id' })
  fromSegmentId!: string;

  /** 'f' (forward, A→B) or 'r' (reverse, B→A). */
  @PrimaryColumn({ type: 'char', length: 1, name: 'from_dir' })
  fromDir!: 'f' | 'r';

  @PrimaryColumn({ type: 'bigint', name: 'to_segment_id' })
  toSegmentId!: string;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;
}
