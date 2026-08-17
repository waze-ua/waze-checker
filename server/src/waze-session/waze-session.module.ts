import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WazeModule } from '../waze/waze.module';
import { WazeSessionEntity } from './waze-session.entity';
import { WazeSessionService } from './waze-session.service';
import { BrowserSessionService } from './browser-session.service';
import { SessionController } from './session.controller';

@Module({
  imports: [TypeOrmModule.forFeature([WazeSessionEntity]), WazeModule],
  providers: [WazeSessionService, BrowserSessionService],
  controllers: [SessionController],
  exports: [WazeSessionService, BrowserSessionService],
})
export class WazeSessionModule {}
