-- La identidad de una importación pasa a ser el contenido del archivo (SHA-256)
-- en lugar de (nombre de archivo, línea). import_row estaba vacía al aplicar este cambio.

-- DropIndex
DROP INDEX "import_row_source_file_line_number_key";

-- AlterTable
ALTER TABLE "import_row" DROP COLUMN "source_file",
ADD COLUMN     "batch_id" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "import_batch" (
    "id" SERIAL NOT NULL,
    "source_name" VARCHAR(255) NOT NULL,
    "content_sha256" CHAR(64) NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "triggered_by" VARCHAR(254) NOT NULL,
    "total_rows" INTEGER NOT NULL,
    "imported_rows" INTEGER NOT NULL,
    "imported_with_warnings" INTEGER NOT NULL,
    "duplicate_rows" INTEGER NOT NULL,
    "rejected_rows" INTEGER NOT NULL,
    "precision_loss_rows" INTEGER NOT NULL,
    "categories_created" INTEGER NOT NULL,
    "subcategories_created" INTEGER NOT NULL,
    "products_created" INTEGER NOT NULL,
    "started_at" TIMESTAMPTZ(0) NOT NULL,
    "finished_at" TIMESTAMPTZ(0) NOT NULL,

    CONSTRAINT "import_batch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "import_batch_content_sha256_key" ON "import_batch"("content_sha256");

-- CreateIndex
CREATE INDEX "import_row_row_hash_idx" ON "import_row"("row_hash");

-- CreateIndex
CREATE UNIQUE INDEX "import_row_batch_id_line_number_key" ON "import_row"("batch_id", "line_number");

-- AddForeignKey
ALTER TABLE "import_row" ADD CONSTRAINT "import_row_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "import_batch"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Restricciones de integridad del lote.
ALTER TABLE "import_batch"
  ADD CONSTRAINT "import_batch_sha256_format_chk" CHECK ("content_sha256" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "import_batch_counts_non_negative_chk" CHECK (
    "byte_size" >= 0 AND "total_rows" >= 0 AND "imported_rows" >= 0
    AND "imported_with_warnings" >= 0 AND "duplicate_rows" >= 0 AND "rejected_rows" >= 0
    AND "precision_loss_rows" >= 0 AND "categories_created" >= 0
    AND "subcategories_created" >= 0 AND "products_created" >= 0),
  -- Cada fila del archivo termina exactamente en uno de los cuatro estados.
  ADD CONSTRAINT "import_batch_counts_balance_chk" CHECK (
    "total_rows" = "imported_rows" + "imported_with_warnings" + "duplicate_rows" + "rejected_rows"),
  ADD CONSTRAINT "import_batch_dates_order_chk" CHECK ("finished_at" >= "started_at");
