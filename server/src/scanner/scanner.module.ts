import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChecksModule } from '../checks/checks.module';
import { IngestModule } from '../ingest/ingest.module';
import { WazeModule } from '../waze/waze.module';
import { WazeSessionModule } from '../waze-session/waze-session.module';
import { ScanRunEntity } from './entities/scan-run.entity';
import { ScanTileEntity } from './entities/scan-tile.entity';
import { ScannerController } from './scanner.controller';
import { ScannerService } from './scanner.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ScanTileEntity, ScanRunEntity]),
    WazeModule,
    WazeSessionModule,
    IngestModule,
    ChecksModule,
  ],
  providers: [ScannerService],
  controllers: [ScannerController],
  exports: [ScannerService],
})
export class ScannerModule {}
