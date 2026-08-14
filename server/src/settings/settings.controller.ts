import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiKeyGuard } from '../common/api-key.guard';
import { AppSettingEntity } from './app-setting.entity';

@Controller('settings')
@UseGuards(ApiKeyGuard)
export class SettingsController {
  constructor(
    @InjectRepository(AppSettingEntity)
    private readonly settings: Repository<AppSettingEntity>,
  ) {}

  @Get()
  async get() {
    const rows = await this.settings.find();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  @Put()
  async put(@Body() body: Record<string, unknown>) {
    for (const [key, value] of Object.entries(body ?? {})) {
      await this.settings.upsert(
        { key, value: value as Record<string, unknown> },
        ['key'],
      );
    }
    return this.get();
  }
}
