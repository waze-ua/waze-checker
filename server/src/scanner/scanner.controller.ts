import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiKeyGuard } from '../common/api-key.guard';
import { ScannerService } from './scanner.service';

@Controller('scanner')
@UseGuards(ApiKeyGuard)
export class ScannerController {
  constructor(private readonly scanner: ScannerService) {}

  @Get('status')
  status() {
    return this.scanner.status();
  }

  @Post('reseed')
  reseed() {
    return this.scanner.reseed();
  }

  @Post('tick')
  async tick() {
    await this.scanner.runTick();
    return this.scanner.status();
  }
}
