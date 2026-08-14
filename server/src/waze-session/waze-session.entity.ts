import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type WazeSessionStatus = 'active' | 'expired' | 'invalid' | 'missing';

/** One row per pasted session; the newest active row is the one in use. */
@Entity('waze_sessions')
export class WazeSessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** _web_session cookie value. */
  @Column({ type: 'text' })
  cookie!: string;

  @Column({ type: 'text', name: 'csrf_token', nullable: true })
  csrfToken!: string | null;

  @Column({ type: 'text', nullable: true })
  username!: string | null;

  @Column({ type: 'bigint', name: 'waze_user_id', nullable: true })
  wazeUserId!: string | null;

  @Column({ type: 'smallint', nullable: true })
  rank!: number | null;

  @Column({ type: 'varchar', length: 16, default: 'missing' })
  status!: WazeSessionStatus;

  @Column({ type: 'timestamptz', name: 'last_validated_at', nullable: true })
  lastValidatedAt!: Date | null;

  @Column({ type: 'text', name: 'last_error', nullable: true })
  lastError!: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt!: Date;
}
