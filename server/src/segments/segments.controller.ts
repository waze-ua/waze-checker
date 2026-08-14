import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiKeyGuard } from '../common/api-key.guard';
import { ProblemEntity } from '../problems/entities/problem.entity';
import { SegmentEntity } from '../ingest/entities/segment.entity';

const GEOJSON_CAP = 8000;
const MAX_GEOJSON_SPAN_DEG = 0.3;

function parseBbox(bbox?: string): [number, number, number, number] | null {
  if (!bbox) return null;
  const parts = bbox.split(',').map(Number);
  if (parts.length !== 4 || parts.some((v) => !Number.isFinite(v))) {
    throw new BadRequestException('bbox must be west,south,east,north');
  }
  return parts as [number, number, number, number];
}

@Controller()
@UseGuards(ApiKeyGuard)
export class SegmentsController {
  constructor(
    @InjectRepository(SegmentEntity)
    private readonly segments: Repository<SegmentEntity>,
    @InjectRepository(ProblemEntity)
    private readonly problems: Repository<ProblemEntity>,
  ) {}

  @Get('segments')
  async list(
    @Query('bbox') bbox?: string,
    @Query('roadType') roadType?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const take = Math.min(200, Math.max(1, Number(limit) || 50));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;
    const qb = this.segments
      .createQueryBuilder('s')
      .addSelect('ST_X(ST_PointOnSurface(s.geom))', 'point_lon')
      .addSelect('ST_Y(ST_PointOnSurface(s.geom))', 'point_lat')
      .where('s.deleted_at IS NULL')
      .orderBy('s.id', 'ASC')
      .take(take)
      .skip(skip);
    const box = parseBbox(bbox);
    if (box) {
      qb.andWhere('s.geom && ST_MakeEnvelope(:w, :s2, :e, :n, 4326)', {
        w: box[0],
        s2: box[1],
        e: box[2],
        n: box[3],
      });
    }
    if (roadType) {
      const types = roadType.split(',').map(Number).filter(Number.isFinite);
      if (types.length) qb.andWhere('s.road_type IN (:...types)', { types });
    }
    const total = await qb.getCount();
    const { entities, raw } = await qb.getRawAndEntities<{
      point_lon: number;
      point_lat: number;
    }>();
    return {
      items: entities.map((s, i) => ({
        ...s,
        geom: undefined,
        raw: undefined,
        lon: Number(raw[i]?.point_lon),
        lat: Number(raw[i]?.point_lat),
      })),
      total,
      page: Number(page),
      limit: take,
    };
  }

  @Get('segments.geojson')
  async geojson(@Query('bbox') bbox?: string) {
    const box = parseBbox(bbox);
    if (!box) throw new BadRequestException('bbox is required');
    const [w, s, e, n] = box;
    if (e - w > MAX_GEOJSON_SPAN_DEG || n - s > MAX_GEOJSON_SPAN_DEG) {
      throw new BadRequestException(
        `bbox span too large (max ${MAX_GEOJSON_SPAN_DEG} deg)`,
      );
    }
    const rows: {
      id: string;
      road_type: number;
      fwd_max_speed: number | null;
      rev_max_speed: number | null;
      lock_rank: number | null;
      geometry: string;
    }[] = await this.segments.query(
      `SELECT id, road_type, fwd_max_speed, rev_max_speed, lock_rank,
              ST_AsGeoJSON(geom) AS geometry
       FROM segments
       WHERE deleted_at IS NULL
         AND geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
       LIMIT ${GEOJSON_CAP}`,
      [w, s, e, n],
    );
    return {
      type: 'FeatureCollection',
      features: rows.map((r) => ({
        type: 'Feature',
        geometry: JSON.parse(r.geometry) as object,
        properties: {
          id: String(r.id),
          roadType: r.road_type,
          fwdMaxSpeed: r.fwd_max_speed,
          revMaxSpeed: r.rev_max_speed,
          lockRank: r.lock_rank,
        },
      })),
    };
  }

  @Get('segments/:id')
  async byId(@Param('id') id: string) {
    if (!/^\d+$/.test(id)) throw new BadRequestException('numeric id expected');
    const segment = await this.segments.findOne({ where: { id } });
    if (!segment) throw new NotFoundException();
    const problems = await this.problems.find({
      where: [{ segmentId: id }, { secondarySegmentId: id }],
    });
    return { segment, problems };
  }
}
