import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import axios from 'axios';
import {
  OfficialCameraEntity,
  OfficialCameraKind,
} from './official-camera.entity';
import { WazeCameraEntity } from './waze-camera.entity';

/** speed-control.by Yandex Map Constructor ids (see docs/waze-api.md). */
const CONSTRUCTOR_MAPS: Record<OfficialCameraKind, string> = {
  stationary:
    '1a6a98c1ff99efc81f8b96b63cccd99b956b382b40c414973cf63055f1c11ad9',
  'avg-zone':
    'b9dca9f133ac523042b24e007bdb9ac0715a63a6867fe3d96507e6cf28b11101',
  monitoring:
    'ca79079eca62c02e5c2b5494272d317ded9bf6d9d0c47dbdd93de016e9f52194',
};

const ROUTE_RE = /[МMРPЕEНH]-?\d+/u;

interface ConstructorFeature {
  type: 'placemark' | 'line' | string;
  title?: string;
  coordinates?: [number, number];
  geometry?: { type: string; coordinates: unknown };
}

@Injectable()
export class CamerasService {
  private readonly logger = new Logger(CamerasService.name);

  constructor(
    @InjectRepository(OfficialCameraEntity)
    private readonly official: Repository<OfficialCameraEntity>,
    @InjectRepository(WazeCameraEntity)
    private readonly wazeCameras: Repository<WazeCameraEntity>,
  ) {}

  /** Download the three official maps and replace official_cameras. */
  async importOfficial(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    const rows: Partial<OfficialCameraEntity>[] = [];

    for (const [kind, umId] of Object.entries(CONSTRUCTOR_MAPS) as [
      OfficialCameraKind,
      string,
    ][]) {
      const url = `https://yandex.ru/map-widget/v1/?um=constructor%3A${umId}&lang=ru_RU`;
      const res = await axios.get<string>(url, {
        timeout: 60_000,
        headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64)' },
        responseType: 'text',
      });
      const match = /class="config-view"[^>]*>(.*?)<\/script>/s.exec(res.data);
      if (!match) throw new Error(`No config-view JSON in widget for ${kind}`);
      const config = JSON.parse(unescapeHtml(match[1])) as {
        userMap?: { features?: ConstructorFeature[] };
      };
      const features = config.userMap?.features ?? [];
      counts[kind] = features.length;

      for (const f of features) {
        const title = f.title ?? '';
        const route = ROUTE_RE.exec(title)?.[0]?.replace('-', '') ?? null;
        let geom: { type: string; coordinates: unknown } | null = null;
        if (f.type === 'placemark' && Array.isArray(f.coordinates)) {
          geom = { type: 'Point', coordinates: f.coordinates };
        } else if (f.geometry?.type === 'LineString') {
          geom = f.geometry;
        }
        if (!geom) continue;
        rows.push({ kind, title, route, geom, props: { srcType: f.type } });
      }
    }

    await this.official.clear();
    await this.official.save(this.official.create(rows), { chunk: 200 });
    this.logger.log(
      `Imported official cameras: ${JSON.stringify(counts)} (${rows.length} rows)`,
    );
    return counts;
  }

  async officialGeojson() {
    const rows = await this.official.find();
    return {
      type: 'FeatureCollection',
      features: rows.map((r) => ({
        type: 'Feature',
        geometry: r.geom,
        properties: {
          id: r.id,
          kind: r.kind,
          title: r.title,
          route: r.route,
        },
      })),
    };
  }

  async wazeGeojson() {
    const rows = await this.wazeCameras.find({
      where: { deletedAt: IsNull() },
    });
    return {
      type: 'FeatureCollection',
      features: rows.map((r) => ({
        type: 'Feature',
        geometry: r.geom,
        properties: { id: r.id, type: r.type, speed: r.speed },
      })),
    };
  }
}

function unescapeHtml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
