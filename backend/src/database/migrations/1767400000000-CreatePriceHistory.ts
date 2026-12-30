import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePriceHistory1767400000000 implements MigrationInterface {
  name = 'CreatePriceHistory1767400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "price_history" (
        "id" SERIAL NOT NULL,
        "public_id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" integer NOT NULL,
        "product_id" integer NOT NULL,
        "previous_cost_price" NUMERIC(14,2) NOT NULL,
        "new_cost_price" NUMERIC(14,2) NOT NULL,
        "previous_sale_price" NUMERIC(14,2) NOT NULL,
        "new_sale_price" NUMERIC(14,2) NOT NULL,
        "change_type" character varying(30) NOT NULL,
        "batch_id" uuid,
        "reason" character varying(255),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_price_history_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_price_history_public_id" UNIQUE ("public_id"),
        CONSTRAINT "CHK_price_history_previous_cost" CHECK ("previous_cost_price" >= 0),
        CONSTRAINT "CHK_price_history_new_cost" CHECK ("new_cost_price" >= 0),
        CONSTRAINT "CHK_price_history_previous_sale" CHECK ("previous_sale_price" > 0),
        CONSTRAINT "CHK_price_history_new_sale" CHECK ("new_sale_price" > 0),
        CONSTRAINT "CHK_price_history_change_type" CHECK (
          "change_type" IN ('MANUAL', 'CALCULATOR', 'BULK_UPDATE')
        ),
        CONSTRAINT "FK_price_history_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_price_history_product_id" FOREIGN KEY ("product_id")
          REFERENCES "products"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_price_history_user_id" ON "price_history" ("user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_price_history_product_id" ON "price_history" ("product_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_price_history_created_at" ON "price_history" ("created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_price_history_batch_id" ON "price_history" ("batch_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_price_history_batch_id"`);
    await queryRunner.query(`DROP INDEX "IDX_price_history_created_at"`);
    await queryRunner.query(`DROP INDEX "IDX_price_history_product_id"`);
    await queryRunner.query(`DROP INDEX "IDX_price_history_user_id"`);
    await queryRunner.query(`DROP TABLE "price_history"`);
  }
}
