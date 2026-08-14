import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Lightweight stats for one full pass over the tile queue. */
@Entity('scan_runs')
export class ScanRunEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'int', name: 'pass_number' })
  passNumber!: number;

  @Column({ type: 'timestamptz', name: 'started_at' })
  startedAt!: Date;

  @Column({ type: 'timestamptz', name: 'finished_at', nullable: true })
  finishedAt!: Date | null;

  @Column({ type: 'int', name: 'tiles_scanned', default: 0 })
  tilesScanned!: number;

  @Column({ type: 'int', name: 'segments_added', default: 0 })
  segmentsAdded!: number;

  @Column({ type: 'int', name: 'segments_changed', default: 0 })
  segmentsChanged!: number;

  @Column({ type: 'int', name: 'segments_removed', default: 0 })
  segmentsRemoved!: number;
}
