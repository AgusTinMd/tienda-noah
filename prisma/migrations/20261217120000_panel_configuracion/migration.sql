-- Panel de configuración: banco, interruptores de avisos y auditoría (cambios_configuracion).

-- AlterTable
ALTER TABLE "config_tienda" ADD COLUMN     "avisosEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "avisosWhatsapp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "banco" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "cambios_configuracion" (
    "id" TEXT NOT NULL,
    "detalle" TEXT NOT NULL,
    "usuarioId" TEXT,
    "email" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambios_configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cambios_configuracion_creadoEn_idx" ON "cambios_configuracion"("creadoEn");

-- AddForeignKey
ALTER TABLE "cambios_configuracion" ADD CONSTRAINT "cambios_configuracion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Como el resto de las tablas: solo el servidor (Prisma) la lee; nada por la API pública.
ALTER TABLE "cambios_configuracion" ENABLE ROW LEVEL SECURITY;
