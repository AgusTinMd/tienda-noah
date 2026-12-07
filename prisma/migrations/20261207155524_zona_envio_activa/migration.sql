-- AlterTable
ALTER TABLE "zonas_envio" ADD COLUMN     "activa" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "zonas_envio" ADD CONSTRAINT "zonas_envio_precio_no_negativo" CHECK ("precio" >= 0);
