import { Module, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProblemEntity } from '../problems/entities/problem.entity';
import { ChecksService } from './checks.service';
import { SpeedInSettlementCheck } from './checks/speed-in-settlement.check';
import { UnconnectedCrossingCheck } from './checks/unconnected-crossing.check';
import { NameWithoutCityCheck } from './checks/name-without-city.check';
import { StreetIdFragmentationCheck } from './checks/street-id-fragmentation.check';
import { RouteAlternateWithCityCheck } from './checks/route-alternate-with-city.check';
import {
  LowLockCheck,
  NewSegmentCheck,
  ReverseOnlyCheck,
  ShortSegmentCheck,
  TollCheck,
  UnpavedCheck,
  WithoutSpeedCheck,
} from './checks/simple.checks';
import {
  AvgFlagWithoutZoneCheck,
  AvgZoneNotFlaggedCheck,
  OfficialCameraMissingCheck,
  WazeCameraUnofficialCheck,
} from './checks/camera.checks';

const ALL_CHECKS = [
  SpeedInSettlementCheck,
  UnconnectedCrossingCheck,
  WithoutSpeedCheck,
  LowLockCheck,
  ShortSegmentCheck,
  NameWithoutCityCheck,
  UnpavedCheck,
  ReverseOnlyCheck,
  TollCheck,
  NewSegmentCheck,
  StreetIdFragmentationCheck,
  RouteAlternateWithCityCheck,
  AvgZoneNotFlaggedCheck,
  AvgFlagWithoutZoneCheck,
  OfficialCameraMissingCheck,
  WazeCameraUnofficialCheck,
];

@Module({
  imports: [TypeOrmModule.forFeature([ProblemEntity])],
  providers: [ChecksService, ...ALL_CHECKS],
  exports: [ChecksService],
})
export class ChecksModule implements OnModuleInit {
  constructor(
    private readonly checks: ChecksService,
    private readonly moduleRef: ModuleRef,
  ) {}

  onModuleInit() {
    for (const check of ALL_CHECKS) {
      this.checks.register(this.moduleRef.get(check));
    }
  }
}
