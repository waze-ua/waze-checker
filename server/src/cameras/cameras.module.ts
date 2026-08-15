import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OfficialCameraEntity } from './official-camera.entity';
import { WazeCameraEntity } from './waze-camera.entity';
import { CamerasService } from './cameras.service';
import { CamerasController } from './cameras.controller';

@Module({
  imports: [TypeOrmModule.forFeature([OfficialCameraEntity, WazeCameraEntity])],
  providers: [CamerasService],
  controllers: [CamerasController],
  exports: [CamerasService, TypeOrmModule],
})
export class CamerasModule {}
