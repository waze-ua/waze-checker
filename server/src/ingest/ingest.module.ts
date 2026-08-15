import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WazeCameraEntity } from '../cameras/waze-camera.entity';
import { CityEntity } from './entities/city.entity';
import { ConnectionEntity } from './entities/connection.entity';
import { NodeEntity } from './entities/node.entity';
import { SegmentChangeEntity } from './entities/segment-change.entity';
import { SegmentEntity } from './entities/segment.entity';
import { StreetEntity } from './entities/street.entity';
import { IngestService } from './ingest.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SegmentEntity,
      SegmentChangeEntity,
      NodeEntity,
      StreetEntity,
      CityEntity,
      ConnectionEntity,
      WazeCameraEntity,
    ]),
  ],
  providers: [IngestService],
  exports: [IngestService],
})
export class IngestModule {}
