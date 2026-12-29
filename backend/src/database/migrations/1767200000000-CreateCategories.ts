import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCategories1767200000000 implements MigrationInterface {
  name = 'CreateCategories1767200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" SERIAL NOT NULL,
        "public_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" integer NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" character varying(255),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categories_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_categories_public_id" UNIQUE ("public_id"),
        CONSTRAINT "FK_categories_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_categories_user_id" ON "categories" ("user_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_categories_user_id_name_normalized"
      ON "categories" ("user_id", (lower(btrim("name"))))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "UQ_categories_user_id_name_normalized"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_categories_user_id"`);
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
