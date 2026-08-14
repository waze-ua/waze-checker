import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A normalized turn: from segment traveled in from_dir into to_segment
 * entered in to_dir. Mirrors the Features `connections` map:
 * `"<fromId><f|r>" -> { "<toId><f|r>": { navigable, ... } }`.
 * navigable=false rows are kept — the withoutTurns check needs them.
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

  @PrimaryColumn({ type: 'char', length: 1, name: 'to_dir' })
  toDir!: 'f' | 'r';

  @Column({ type: 'boolean', default: true })
  navigable!: boolean;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;
}
