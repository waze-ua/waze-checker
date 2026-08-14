import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WazeModule } from '../waze/waze.module';
import { WazeSessionEntity } from './waze-session.entity';
import { WazeSessionService } from './waze-session.service';
import { SessionController } from './session.controller';

@Module({
  imports: [TypeOrmModule.forFeature([WazeSessionEntity]), WazeModule],
  providers: [WazeSessionService],
  controllers: [SessionController],
  exports: [WazeSessionService],
})
export class WazeSessionModule {}
