-- Newsletter: nombre, consentimiento (origen y fecha del alta), vencimiento del link de
-- confirmación y fecha de baja. Solo agrega columnas opcionales y un enum: no toca datos.
-- CreateEnum
CREATE TYPE "OrigenSuscripcion" AS ENUM ('portada', 'checkout', 'cuenta', 'mail_club');

-- AlterTable
ALTER TABLE "suscriptores" ADD COLUMN     "bajaEn" TIMESTAMP(3),
ADD COLUMN     "confirmacionVence" TIMESTAMP(3),
ADD COLUMN     "consentimientoEn" TIMESTAMP(3),
ADD COLUMN     "nombre" TEXT,
ADD COLUMN     "origen" "OrigenSuscripcion";

