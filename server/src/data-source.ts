import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { ScanTileEntity } from './scanner/entities/scan-tile.entity';
import { ScanRunEntity } from './scanner/entities/scan-run.entity';
import { SegmentEntity } from './ingest/entities/segment.entity';
import { NodeEntity } from './ingest/entities/node.entity';
import { StreetEntity } from './ingest/entities/street.entity';
import { CityEntity } from './ingest/entities/city.entity';
import { ConnectionEntity } from './ingest/entities/connection.entity';
import { SegmentChangeEntity } from './ingest/entities/segment-change.entity';
import { ProblemEntity } from './problems/entities/problem.entity';
import { WazeSessionEntity } from './waze-session/waze-session.entity';
import { AppSettingEntity } from './settings/app-setting.entity';
import { InitSchema1755150000000 } from './migrations/1755150000000-InitSchema';

dotenv.config();

export const allEntities = [
  ScanTileEntity,
  ScanRunEntity,
  SegmentEntity,
  NodeEntity,
  StreetEntity,
  CityEntity,
  ConnectionEntity,
  SegmentChangeEntity,
  ProblemEntity,
  WazeSessionEntity,
  AppSettingEntity,
];

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: allEntities,
  migrations: [InitSchema1755150000000],
  synchronize: false,
  logging: false,
});
