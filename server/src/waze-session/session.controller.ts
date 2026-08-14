import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiKeyGuard } from '../common/api-key.guard';
import { WazeSessionService } from './waze-session.service';

interface SetSessionDto {
  cookie?: string;
  csrfToken?: string;
}

@Controller('session')
@UseGuards(ApiKeyGuard)
export class SessionController {
  constructor(private readonly sessions: WazeSessionService) {}

  @Get('status')
  status() {
    return this.sessions.status();
  }

  @Post()
  async set(@Body() body: SetSessionDto) {
    const cookie = (body.cookie ?? '').trim();
    if (!cookie) throw new BadRequestException('cookie is required');
    return this.sessions.setSession(cookie, body.csrfToken ?? null);
  }

  @Delete()
  async remove() {
    await this.sessions.clear();
    return { status: 'missing' };
  }
}
