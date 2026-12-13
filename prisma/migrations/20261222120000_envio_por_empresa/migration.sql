-- El cliente elige la empresa de envío (Andreani o Correo Argentino).
-- Preserva los datos: el precio y el plazo de cada zona pasan a ser su tarifa de Andreani, y la
-- empresa que se haya guardado en un pedido (texto) pasa al enum. Los pedidos sin empresa
-- quedan en null: son de Andreani (lo resuelve la app).

-- CreateEnum
CREATE TYPE "EmpresaEnvio" AS ENUM ('andreani', 'correo_argentino');

-- CreateTable
CREATE TABLE "tarifas_envio" (
    "id" TEXT NOT NULL,
    "zonaId" TEXT NOT NULL,
    "empresa" "EmpresaEnvio" NOT NULL,
    "precio" INTEGER NOT NULL,
    "plazoEstimado" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "tarifas_envio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tarifas_envio_zonaId_empresa_key" ON "tarifas_envio"("zonaId", "empresa");

-- AddForeignKey
ALTER TABLE "tarifas_envio" ADD CONSTRAINT "tarifas_envio_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "zonas_envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- El mismo resguardo que tenía zonas_envio.precio.
ALTER TABLE "tarifas_envio" ADD CONSTRAINT "tarifas_envio_precio_no_negativo" CHECK ("precio" >= 0);

-- Como el resto de las tablas: RLS sin políticas, la Data API no ve nada.
ALTER TABLE "tarifas_envio" ENABLE ROW LEVEL SECURITY;

-- Datos: el precio actual de cada zona es su tarifa de Andreani.
INSERT INTO "tarifas_envio" ("id", "zonaId", "empresa", "precio", "plazoEstimado")
SELECT gen_random_uuid()::text, "id", 'andreani', "precio", "plazoEstimado" FROM "zonas_envio";

-- AlterTable: las columnas viejas, ya copiadas.
ALTER TABLE "zonas_envio" DROP CONSTRAINT IF EXISTS "zonas_envio_precio_no_negativo";
ALTER TABLE "zonas_envio" DROP COLUMN "plazoEstimado",
DROP COLUMN "precio";

-- AlterTable: la empresa del pedido pasa de texto libre al enum.
ALTER TABLE "pedidos" ALTER COLUMN "empresaEnvio" TYPE "EmpresaEnvio" USING (
  CASE
    WHEN "empresaEnvio" IS NULL THEN NULL
    WHEN lower(translate(trim("empresaEnvio"), ' _-', '')) = 'correoargentino' THEN 'correo_argentino'::"EmpresaEnvio"
    ELSE 'andreani'::"EmpresaEnvio"
  END
);
