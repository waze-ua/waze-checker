import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import configuration from './config/configuration';
import { HealthController } from './health.controller';
import { WazeModule } from './waze/waze.module';
import { WazeSessionModule } from './waze-session/waze-session.module';
import { WazeDebugController } from './waze/waze-debug.controller';
import { CamerasModule } from './cameras/cameras.module';
import { ChecksModule } from './checks/checks.module';
import { CountryConfigModule } from './config/country-config.module';
import { ScannerModule } from './scanner/scanner.module';
import { ProblemsModule } from './problems/problems.module';
import { SegmentsModule } from './segments/segments.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.get<string>('databaseUrl'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    CountryConfigModule,
    WazeModule,
    WazeSessionModule,
    CamerasModule,
    ChecksModule,
    ScannerModule,
    ProblemsModule,
    SegmentsModule,
    SettingsModule,
  ],
  controllers: [HealthController, WazeDebugController],
})
export class AppModule {}
