-- Registra cuándo se bajó por primera vez cada archivo digital (art. 1116 CCyC: un digital
-- descargado no tiene arrepentimiento). Solo agrega una columna que acepta NULL: compatible
-- con la versión en producción, que comparte la base.

-- AlterTable
ALTER TABLE "descargas" ADD COLUMN     "primeraDescargaEn" TIMESTAMP(3);

