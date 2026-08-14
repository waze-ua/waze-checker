import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProblemEntity } from '../problems/entities/problem.entity';
import { SegmentEntity } from '../ingest/entities/segment.entity';
import { SegmentsController } from './segments.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SegmentEntity, ProblemEntity])],
  controllers: [SegmentsController],
})
export class SegmentsModule {}
