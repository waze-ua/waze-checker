import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProblemEntity } from '../problems/entities/problem.entity';
import { ChecksService } from './checks.service';

@Module({
  imports: [TypeOrmModule.forFeature([ProblemEntity])],
  providers: [ChecksService],
  exports: [ChecksService],
})
export class ChecksModule {}
