import { MigrationInterface, QueryRunner } from 'typeorm';

export class CameraTables1755250000000 implements MigrationInterface {
  name = 'CameraTables1755250000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "official_cameras" (
        "id" uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        "kind" varchar(16) NOT NULL,
        "title" text NOT NULL,
        "route" varchar(32),
        "geom" geometry(Geometry,4326) NOT NULL,
        "props" jsonb NOT NULL DEFAULT '{}',
        "imported_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_official_cameras_geom" ON "official_cameras" USING GiST ("geom")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_official_cameras_kind" ON "official_cameras" ("kind")`,
    );

    await queryRunner.query(`
      CREATE TABLE "waze_cameras" (
        "id" bigint PRIMARY KEY,
        "type" varchar(64),
        "speed" smallint,
        "geom" geometry(Point,4326) NOT NULL,
        "raw" jsonb NOT NULL,
        "first_seen_at" timestamptz NOT NULL,
        "last_seen_at" timestamptz NOT NULL,
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_waze_cameras_geom" ON "waze_cameras" USING GiST ("geom")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "waze_cameras"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "official_cameras"`);
  }
}
