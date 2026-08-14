import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChecksModule } from '../checks/checks.module';
import { ProblemEntity } from './entities/problem.entity';
import { ProblemsController } from './problems.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ProblemEntity]), ChecksModule],
  controllers: [ProblemsController],
})
export class ProblemsModule {}
