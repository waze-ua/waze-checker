import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProblemEntity } from '../problems/entities/problem.entity';
import { ChecksService } from './checks.service';
import { SpeedInSettlementCheck } from './checks/speed-in-settlement.check';
import { UnconnectedCrossingCheck } from './checks/unconnected-crossing.check';

@Module({
  imports: [TypeOrmModule.forFeature([ProblemEntity])],
  providers: [ChecksService, SpeedInSettlementCheck, UnconnectedCrossingCheck],
  exports: [ChecksService],
})
export class ChecksModule implements OnModuleInit {
  constructor(
    private readonly checks: ChecksService,
    private readonly speed: SpeedInSettlementCheck,
    private readonly crossing: UnconnectedCrossingCheck,
  ) {}

  onModuleInit() {
    this.checks.register(this.speed);
    this.checks.register(this.crossing);
  }
}
