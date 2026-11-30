-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('admin', 'manager');

-- CreateEnum
CREATE TYPE "import_row_status" AS ENUM ('IMPORTED', 'IMPORTED_WITH_WARNINGS', 'DUPLICATE', 'REJECTED');

-- CreateTable
CREATE TABLE "category" (
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100),

    CONSTRAINT "category_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "subcategory" (
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),
    "category_code" VARCHAR(10) NOT NULL,

    CONSTRAINT "subcategory_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "product" (
    "id" SERIAL NOT NULL,
    "upc_code" CHAR(12) NOT NULL,
    "upc_precision_loss" BOOLEAN NOT NULL DEFAULT false,
    "upc_description" VARCHAR(255),
    "subcategory_code" VARCHAR(20) NOT NULL,
    "date_added" TIMESTAMPTZ(0) NOT NULL,
    "updated_date" TIMESTAMPTZ(0) NOT NULL,
    "added_by" VARCHAR(100) NOT NULL,
    "modified_by" VARCHAR(100) NOT NULL,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_user" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_row" (
    "id" SERIAL NOT NULL,
    "source_file" VARCHAR(255) NOT NULL,
    "line_number" INTEGER NOT NULL,
    "row_hash" CHAR(64) NOT NULL,
    "source_id" VARCHAR(50),
    "raw_line" TEXT NOT NULL,
    "raw_data" JSONB NOT NULL,
    "normalized_data" JSONB,
    "status" "import_row_status" NOT NULL,
    "issues" JSONB NOT NULL DEFAULT '[]',
    "product_id" INTEGER,
    "processed_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_row_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subcategory_category_code_idx" ON "subcategory"("category_code");

-- CreateIndex
CREATE UNIQUE INDEX "product_upc_code_key" ON "product"("upc_code");

-- CreateIndex
CREATE INDEX "product_subcategory_code_idx" ON "product"("subcategory_code");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_username_key" ON "app_user"("username");

-- CreateIndex
CREATE INDEX "import_row_status_idx" ON "import_row"("status");

-- CreateIndex
CREATE INDEX "import_row_product_id_idx" ON "import_row"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "import_row_source_file_line_number_key" ON "import_row"("source_file", "line_number");

-- AddForeignKey
ALTER TABLE "subcategory" ADD CONSTRAINT "subcategory_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "category"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_subcategory_code_fkey" FOREIGN KEY ("subcategory_code") REFERENCES "subcategory"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "import_row" ADD CONSTRAINT "import_row_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE RESTRICT;

-- ---------------------------------------------------------------------------
-- Restricciones de integridad adicionales (no expresables en schema.prisma).
-- Defensa en profundidad: la base de datos rechaza datos inválidos aunque
-- una capa superior falle en validarlos.
-- ---------------------------------------------------------------------------

-- Códigos normalizados en mayúsculas.
ALTER TABLE "category"
  ADD CONSTRAINT "category_code_format_chk" CHECK ("code" ~ '^[A-Z0-9]+$');

ALTER TABLE "subcategory"
  ADD CONSTRAINT "subcategory_code_format_chk" CHECK ("code" ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$');

-- UPC: exactamente 12 dígitos (texto para preservar ceros iniciales).
ALTER TABLE "product"
  ADD CONSTRAINT "product_upc_code_format_chk" CHECK ("upc_code" ~ '^[0-9]{12}$'),
  ADD CONSTRAINT "product_dates_order_chk" CHECK ("updated_date" >= "date_added"),
  ADD CONSTRAINT "product_added_by_not_blank_chk" CHECK (btrim("added_by") <> ''),
  ADD CONSTRAINT "product_modified_by_not_blank_chk" CHECK (btrim("modified_by") <> ''),
  ADD CONSTRAINT "product_description_not_blank_chk"
    CHECK ("upc_description" IS NULL OR btrim("upc_description") <> '');

-- Usuario normalizado (minúsculas, sin espacios) para evitar duplicados por formato.
ALTER TABLE "app_user"
  ADD CONSTRAINT "app_user_username_normalized_chk"
    CHECK ("username" = lower(btrim("username")) AND "username" <> '');

-- Trazabilidad de importación.
ALTER TABLE "import_row"
  ADD CONSTRAINT "import_row_line_number_chk" CHECK ("line_number" > 0),
  ADD CONSTRAINT "import_row_hash_format_chk" CHECK ("row_hash" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "import_row_issues_array_chk" CHECK (jsonb_typeof("issues") = 'array'),
  -- Una fila duplicada o rechazada nunca referencia un producto.
  ADD CONSTRAINT "import_row_unlinked_when_not_imported_chk"
    CHECK ("status" IN ('IMPORTED', 'IMPORTED_WITH_WARNINGS') OR "product_id" IS NULL);
