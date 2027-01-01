-- CONTRACT de 20261222120000_envio_por_empresa. NO va en prisma/migrations todavía.
--
-- Va en dos partes, porque la base es compartida entre producción y DEV:
--
-- 1) Borrar el precio único de la zona (abajo). Aplicar solo cuando la versión que ya no lee
--    ni escribe esas columnas (20261231120000_envio_por_empresa_aflojar) esté en producción.
--    Para aplicarla: moverla a prisma/migrations/<fecha>_envio_por_empresa_contract/. El schema
--    de Prisma ya no tiene esas columnas, así que no cambia nada más.
--
-- 2) Pasar pedidos.empresaEnvio de texto al enum NO se puede hacer de una vez: la versión en
--    producción escribe texto ("Andreani", "Correo Argentino") y se rompería al convertir la
--    columna. Necesita su propio expand/contract: columna nueva con el enum, escribir las dos,
--    copiar los datos con el criterio de empresaDesdeTexto, leer la nueva, y recién después
--    borrar la vieja y quitar textoDeEmpresa y empresaDesdeTexto (core/envios/tipos.ts).

-- Las columnas del precio único. Las zonas sin tarifas ya recibieron su tarifa de Andreani en
-- 20261231120000_envio_por_empresa_aflojar.
ALTER TABLE "zonas_envio" DROP CONSTRAINT IF EXISTS "zonas_envio_precio_no_negativo";
ALTER TABLE "zonas_envio" DROP COLUMN "plazoEstimado",
DROP COLUMN "precio";
