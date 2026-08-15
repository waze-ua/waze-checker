import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiKeyGuard } from '../common/api-key.guard';
import { CamerasService } from './cameras.service';

@Controller('cameras')
@UseGuards(ApiKeyGuard)
export class CamerasController {
  constructor(private readonly cameras: CamerasService) {}

  @Post('import-official')
  importOfficial() {
    return this.cameras.importOfficial();
  }

  @Get('official.geojson')
  officialGeojson() {
    return this.cameras.officialGeojson();
  }

  @Get('waze.geojson')
  wazeGeojson() {
    return this.cameras.wazeGeojson();
  }
}
