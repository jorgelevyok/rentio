import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProducts1767300000000 implements MigrationInterface {
  name = 'CreateProducts1767300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "categories"
      ADD CONSTRAINT "UQ_categories_id_user_id" UNIQUE ("id", "user_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" SERIAL NOT NULL,
        "public_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" integer NOT NULL,
        "category_id" integer NOT NULL,
        "name" character varying(150) NOT NULL,
        "description" character varying(500),
        "sku" character varying(50),
        "cost_price" NUMERIC(14,2) NOT NULL,
        "sale_price" NUMERIC(14,2) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_products_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_products_public_id" UNIQUE ("public_id"),
        CONSTRAINT "CHK_products_cost_price" CHECK ("cost_price" >= 0),
        CONSTRAINT "CHK_products_sale_price" CHECK ("sale_price" > 0),
        CONSTRAINT "FK_products_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_products_category_user" FOREIGN KEY ("category_id", "user_id")
          REFERENCES "categories"("id", "user_id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_products_user_id" ON "products" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_products_category_id" ON "products" ("category_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_products_user_id_active"
      ON "products" ("user_id", "is_active")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_products_user_id_sku_normalized"
      ON "products" ("user_id", (lower(btrim("sku"))))
      WHERE "sku" IS NOT NULL AND "deleted_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_products_user_id_sku_normalized"`);
    await queryRunner.query(`DROP INDEX "IDX_products_user_id_active"`);
    await queryRunner.query(`DROP INDEX "IDX_products_category_id"`);
    await queryRunner.query(`DROP INDEX "IDX_products_user_id"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(
      `ALTER TABLE "categories" DROP CONSTRAINT "UQ_categories_id_user_id"`,
    );
  }
}
