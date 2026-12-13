-- El cliente elige la empresa de envío (Andreani o Correo Argentino).
--
-- Solo expande (expand/contract): producción y DEV comparten la base, y la versión anterior
-- sigue leyendo zonas_envio.precio y pedidos.empresaEnvio (texto). Acá no se borra ni se cambia
-- el tipo de nada: se agregan las tarifas por empresa. La app nueva mantiene zonas_envio.precio
-- igual a la tarifa de Andreani y guarda la empresa del pedido como texto ("Andreani",
-- "Correo Argentino"). La migración que borra lo viejo está en
-- prisma/pendientes/contract_envio_por_empresa.sql, para cuando la release llegue a main.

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

-- El mismo resguardo que tiene zonas_envio.precio.
ALTER TABLE "tarifas_envio" ADD CONSTRAINT "tarifas_envio_precio_no_negativo" CHECK ("precio" >= 0);

-- Como el resto de las tablas: RLS sin políticas, la Data API no ve nada.
ALTER TABLE "tarifas_envio" ENABLE ROW LEVEL SECURITY;

-- Datos: el precio actual de cada zona es su tarifa de Andreani.
INSERT INTO "tarifas_envio" ("id", "zonaId", "empresa", "precio", "plazoEstimado")
SELECT gen_random_uuid()::text, "id", 'andreani', "precio", "plazoEstimado" FROM "zonas_envio";
