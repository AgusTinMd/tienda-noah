-- Seguimiento de las solicitudes de arrepentimiento en el panel: estado y nota de Noah, y el
-- historial de cambios. Solo agrega (columnas con default o que aceptan NULL, un tipo y una
-- tabla): compatible con la versión en producción, que comparte la base.

-- CreateEnum
CREATE TYPE "EstadoArrepentimiento" AS ENUM ('pendiente', 'en_curso', 'resuelta', 'rechazada');

-- AlterTable
ALTER TABLE "solicitudes_arrepentimiento" ADD COLUMN     "actualizadaEn" TIMESTAMP(3),
ADD COLUMN     "estado" "EstadoArrepentimiento" NOT NULL DEFAULT 'pendiente',
ADD COLUMN     "nota" TEXT;

-- CreateTable
CREATE TABLE "eventos_arrepentimiento" (
    "id" TEXT NOT NULL,
    "solicitudId" TEXT NOT NULL,
    "de" "EstadoArrepentimiento" NOT NULL,
    "a" "EstadoArrepentimiento" NOT NULL,
    "nota" TEXT,
    "actorUsuarioId" TEXT,
    "actorEmail" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventos_arrepentimiento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_arrepentimiento_solicitudId_creadoEn_idx" ON "eventos_arrepentimiento"("solicitudId", "creadoEn");

-- CreateIndex
CREATE INDEX "solicitudes_arrepentimiento_estado_creadaEn_idx" ON "solicitudes_arrepentimiento"("estado", "creadaEn");

-- AddForeignKey
ALTER TABLE "eventos_arrepentimiento" ADD CONSTRAINT "eventos_arrepentimiento_solicitudId_fkey" FOREIGN KEY ("solicitudId") REFERENCES "solicitudes_arrepentimiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_arrepentimiento" ADD CONSTRAINT "eventos_arrepentimiento_actorUsuarioId_fkey" FOREIGN KEY ("actorUsuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Como el resto de las tablas: RLS sin políticas, la Data API no ve nada.
ALTER TABLE "eventos_arrepentimiento" ENABLE ROW LEVEL SECURITY;
