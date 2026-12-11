-- Reseñas: nombre que se muestra, datos de moderación (motivo, cuándo y quién) y una reseña
-- por producto y por persona (antes era por pedido y producto). La tabla está vacía.
-- DropIndex
DROP INDEX "resenas_pedidoId_productoId_key";

-- AlterTable
ALTER TABLE "resenas" ADD COLUMN     "moderadoEn" TIMESTAMP(3),
ADD COLUMN     "moderador" TEXT,
ADD COLUMN     "motivoRechazo" TEXT,
ADD COLUMN     "nombre" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "resenas_estado_creadoEn_idx" ON "resenas"("estado", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "resenas_usuarioId_productoId_key" ON "resenas"("usuarioId", "productoId");

