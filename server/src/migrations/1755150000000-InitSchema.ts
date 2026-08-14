import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1755150000000 implements MigrationInterface {
  name = 'InitSchema1755150000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);

    await queryRunner.query(`
      CREATE TABLE "scan_tiles" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "region_id" varchar(64) NOT NULL,
        "min_lon" double precision NOT NULL,
        "min_lat" double precision NOT NULL,
        "max_lon" double precision NOT NULL,
        "max_lat" double precision NOT NULL,
        "tile_key" varchar(128) NOT NULL UNIQUE,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "depth" int NOT NULL DEFAULT 0,
        "parent_tile_key" varchar(128),
        "retry_count" int NOT NULL DEFAULT 0,
        "last_error" text,
        "auto_scan_disabled" boolean NOT NULL DEFAULT false,
        "last_segment_count" int,
        "last_scan_completed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_scan_tiles_status" ON "scan_tiles" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_scan_tiles_auto_status" ON "scan_tiles" ("auto_scan_disabled", "status")`,
    );

    await queryRunner.query(`
      CREATE TABLE "segments" (
        "id" bigint PRIMARY KEY,
        "geom" geometry(LineString,4326) NOT NULL,
        "road_type" smallint NOT NULL,
        "routing_road_type" smallint,
        "lock_rank" smallint,
        "level" smallint NOT NULL DEFAULT 0,
        "length_m" int NOT NULL,
        "fwd_direction" boolean NOT NULL,
        "rev_direction" boolean NOT NULL,
        "fwd_max_speed" smallint,
        "rev_max_speed" smallint,
        "fwd_toll" boolean NOT NULL DEFAULT false,
        "rev_toll" boolean NOT NULL DEFAULT false,
        "flags" int NOT NULL DEFAULT 0,
        "fwd_flags" int NOT NULL DEFAULT 0,
        "rev_flags" int NOT NULL DEFAULT 0,
        "fwd_turns_locked" boolean NOT NULL DEFAULT false,
        "rev_turns_locked" boolean NOT NULL DEFAULT false,
        "allow_no_direction" boolean NOT NULL DEFAULT false,
        "from_node_id" bigint,
        "to_node_id" bigint,
        "primary_street_id" bigint,
        "street_ids" jsonb NOT NULL DEFAULT '[]',
        "junction_id" bigint,
        "has_hns" boolean NOT NULL DEFAULT false,
        "has_closures" boolean NOT NULL DEFAULT false,
        "created_by" bigint,
        "created_on" bigint,
        "updated_by" bigint,
        "updated_on" bigint,
        "raw" jsonb NOT NULL,
        "attrs_hash" char(64) NOT NULL,
        "first_seen_at" timestamptz NOT NULL,
        "last_seen_at" timestamptz NOT NULL,
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_segments_geom" ON "segments" USING GiST ("geom")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segments_road_type" ON "segments" ("road_type")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segments_primary_street" ON "segments" ("primary_street_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segments_last_seen" ON "segments" ("last_seen_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segments_alive" ON "segments" ("id") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "nodes" (
        "id" bigint PRIMARY KEY,
        "geom" geometry(Point,4326) NOT NULL,
        "raw" jsonb NOT NULL,
        "last_seen_at" timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_nodes_geom" ON "nodes" USING GiST ("geom")`,
    );

    await queryRunner.query(`
      CREATE TABLE "streets" (
        "id" bigint PRIMARY KEY,
        "name" text,
        "city_id" bigint,
        "last_seen_at" timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_streets_city" ON "streets" ("city_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "cities" (
        "id" bigint PRIMARY KEY,
        "name" text,
        "is_empty" boolean NOT NULL DEFAULT false,
        "state_id" bigint,
        "country_id" bigint,
        "last_seen_at" timestamptz NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "connections" (
        "from_segment_id" bigint NOT NULL,
        "from_dir" char(1) NOT NULL,
        "to_segment_id" bigint NOT NULL,
        "to_dir" char(1) NOT NULL,
        "navigable" boolean NOT NULL DEFAULT true,
        "last_seen_at" timestamptz NOT NULL,
        PRIMARY KEY ("from_segment_id", "from_dir", "to_segment_id", "to_dir")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_connections_to" ON "connections" ("to_segment_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "segment_changes" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "segment_id" bigint NOT NULL,
        "change_type" varchar(16) NOT NULL,
        "changed_fields" jsonb,
        "road_type" smallint NOT NULL,
        "geom_point" geometry(Point,4326) NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'new',
        "approved_by" text,
        "approved_at" timestamptz,
        "detected_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_segment_changes_status" ON "segment_changes" ("status", "detected_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segment_changes_road_type" ON "segment_changes" ("road_type")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segment_changes_segment" ON "segment_changes" ("segment_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_segment_changes_geom" ON "segment_changes" USING GiST ("geom_point")`,
    );

    await queryRunner.query(`
      CREATE TABLE "problems" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "check_code" varchar(64) NOT NULL,
        "segment_id" bigint NOT NULL,
        "secondary_segment_id" bigint,
        "dedupe_key" varchar(191) NOT NULL UNIQUE,
        "geom_point" geometry(Point,4326) NOT NULL,
        "details" jsonb NOT NULL DEFAULT '{}',
        "status" varchar(16) NOT NULL DEFAULT 'open',
        "note" text,
        "first_detected_at" timestamptz NOT NULL DEFAULT now(),
        "last_confirmed_at" timestamptz NOT NULL,
        "resolved_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_problems_check_status" ON "problems" ("check_code", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_problems_segment" ON "problems" ("segment_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_problems_geom" ON "problems" USING GiST ("geom_point")`,
    );

    await queryRunner.query(`
      CREATE TABLE "waze_sessions" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "cookie" text NOT NULL,
        "csrf_token" text,
        "username" text,
        "waze_user_id" bigint,
        "rank" smallint,
        "status" varchar(16) NOT NULL DEFAULT 'missing',
        "last_validated_at" timestamptz,
        "last_error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "scan_runs" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "pass_number" int NOT NULL,
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz,
        "tiles_scanned" int NOT NULL DEFAULT 0,
        "segments_added" int NOT NULL DEFAULT 0,
        "segments_changed" int NOT NULL DEFAULT 0,
        "segments_removed" int NOT NULL DEFAULT 0
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "app_settings" (
        "key" varchar(64) PRIMARY KEY,
        "value" jsonb NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "app_settings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "scan_runs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "waze_sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "problems"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "segment_changes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "connections"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "cities"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "streets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "nodes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "segments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "scan_tiles"`);
  }
}
