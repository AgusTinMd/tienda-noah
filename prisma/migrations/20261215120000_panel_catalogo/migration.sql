-- Panel de catálogo: productos archivados y auditoría de cambios (cambios_catalogo).

-- CreateEnum
CREATE TYPE "EntidadCatalogo" AS ENUM ('producto', 'categoria');

-- AlterTable
ALTER TABLE "productos" ADD COLUMN     "archivadoEn" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "cambios_catalogo" (
    "id" TEXT NOT NULL,
    "entidad" "EntidadCatalogo" NOT NULL,
    "entidadId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "detalle" TEXT NOT NULL,
    "usuarioId" TEXT,
    "email" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambios_catalogo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cambios_catalogo_entidad_entidadId_creadoEn_idx" ON "cambios_catalogo"("entidad", "entidadId", "creadoEn");

-- AddForeignKey
ALTER TABLE "cambios_catalogo" ADD CONSTRAINT "cambios_catalogo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Como el resto de las tablas: solo el servidor (Prisma) la lee; nada por la API pública.
ALTER TABLE "cambios_catalogo" ENABLE ROW LEVEL SECURITY;
