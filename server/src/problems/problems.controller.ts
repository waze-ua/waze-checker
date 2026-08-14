import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiKeyGuard } from '../common/api-key.guard';
import { ChecksService } from '../checks/checks.service';
import { ProblemEntity, ProblemStatus } from './entities/problem.entity';

const STATUSES: ProblemStatus[] = ['open', 'resolved', 'approved'];

@Controller()
@UseGuards(ApiKeyGuard)
export class ProblemsController {
  constructor(
    @InjectRepository(ProblemEntity)
    private readonly problems: Repository<ProblemEntity>,
    private readonly checks: ChecksService,
  ) {}

  @Get('checks')
  listChecks() {
    return this.checks.list();
  }

  @Get('problems')
  async list(
    @Query('check') check?: string,
    @Query('status') status?: string,
    @Query('bbox') bbox?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const take = Math.min(200, Math.max(1, Number(limit) || 50));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;
    const qb = this.problems
      .createQueryBuilder('p')
      .orderBy('p.first_detected_at', 'DESC')
      .take(take)
      .skip(skip);
    if (bbox) {
      const parts = bbox.split(',').map(Number);
      if (parts.length !== 4 || parts.some((v) => !Number.isFinite(v))) {
        throw new BadRequestException('bbox must be west,south,east,north');
      }
      qb.andWhere('p.geom_point && ST_MakeEnvelope(:w, :s, :e, :n, 4326)', {
        w: parts[0],
        s: parts[1],
        e: parts[2],
        n: parts[3],
      });
    }
    if (check) qb.andWhere('p.check_code = :check', { check });
    if (status) {
      if (!STATUSES.includes(status as ProblemStatus)) {
        throw new BadRequestException('invalid status');
      }
      qb.andWhere('p.status = :status', { status });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page: Number(page), limit: take };
  }

  @Get('problems/summary')
  async summary(@Query('bbox') bbox?: string) {
    let where = '';
    let params: number[] = [];
    if (bbox) {
      const parts = bbox.split(',').map(Number);
      if (parts.length !== 4 || parts.some((v) => !Number.isFinite(v))) {
        throw new BadRequestException('bbox must be west,south,east,north');
      }
      where = 'WHERE geom_point && ST_MakeEnvelope($1, $2, $3, $4, 4326)';
      params = parts;
    }
    const rows: { check_code: string; status: string; count: string }[] =
      await this.problems.query(
        `SELECT check_code, status, count(*)::text AS count
         FROM problems ${where} GROUP BY check_code, status`,
        params,
      );
    return rows.map((r) => ({
      checkCode: r.check_code,
      status: r.status,
      count: Number(r.count),
    }));
  }

  @Get('problems.geojson')
  async geojson(
    @Query('check') check?: string,
    @Query('status') status = 'open',
  ) {
    const qb = this.problems
      .createQueryBuilder('p')
      .where('p.status = :status', { status })
      .take(5000);
    if (check) qb.andWhere('p.check_code = :check', { check });
    const items = await qb.getMany();
    return {
      type: 'FeatureCollection',
      features: items.map((p) => ({
        type: 'Feature',
        geometry: p.geomPoint,
        properties: {
          id: p.id,
          checkCode: p.checkCode,
          segmentId: p.segmentId,
          secondarySegmentId: p.secondarySegmentId,
          status: p.status,
          details: p.details,
        },
      })),
    };
  }

  @Patch('problems/:id')
  async patch(
    @Param('id') id: string,
    @Body() body: { status?: string; note?: string },
  ) {
    const problem = await this.problems.findOne({ where: { id } });
    if (!problem) throw new NotFoundException();
    if (body.status !== undefined) {
      if (!STATUSES.includes(body.status as ProblemStatus)) {
        throw new BadRequestException('invalid status');
      }
      problem.status = body.status as ProblemStatus;
      if (body.status === 'resolved') problem.resolvedAt = new Date();
      if (body.status === 'open') problem.resolvedAt = null;
    }
    if (body.note !== undefined) problem.note = body.note || null;
    return this.problems.save(problem);
  }
}
