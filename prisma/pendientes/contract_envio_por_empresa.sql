-- CONTRACT de 20261222120000_envio_por_empresa. NO va en prisma/migrations todavía.
--
-- Aplicar solo cuando la release con la empresa de envío elegida ya esté en main (producción):
-- antes, la versión anterior todavía lee zonas_envio.precio y escribe pedidos.empresaEnvio como
-- texto libre. Para aplicarla: moverla a prisma/migrations/<fecha>_envio_por_empresa_contract/,
-- y en el mismo PR sacar del schema zonas_envio.precio y plazoEstimado, pasar
-- Pedido.empresaEnvio a EmpresaEnvio?, y quitar textoDeEmpresa, empresaDesdeTexto,
-- precioHeredado y tarifasDeZona (core/envios/tipos.ts) de infra.

-- Zonas que la versión anterior haya creado sin tarifas: su precio único pasa a Andreani.
INSERT INTO "tarifas_envio" ("id", "zonaId", "empresa", "precio", "plazoEstimado")
SELECT gen_random_uuid()::text, z."id", 'andreani', z."precio", z."plazoEstimado"
FROM "zonas_envio" z
WHERE NOT EXISTS (SELECT 1 FROM "tarifas_envio" t WHERE t."zonaId" = z."id");

-- Las columnas del precio único.
ALTER TABLE "zonas_envio" DROP CONSTRAINT IF EXISTS "zonas_envio_precio_no_negativo";
ALTER TABLE "zonas_envio" DROP COLUMN "plazoEstimado",
DROP COLUMN "precio";

-- La empresa del pedido pasa de texto al enum (mismo criterio que empresaDesdeTexto).
ALTER TABLE "pedidos" ALTER COLUMN "empresaEnvio" TYPE "EmpresaEnvio" USING (
  CASE
    WHEN "empresaEnvio" IS NULL OR trim("empresaEnvio") = '' THEN NULL
    WHEN lower(translate("empresaEnvio", ' _-', '')) = 'correoargentino' THEN 'correo_argentino'::"EmpresaEnvio"
    ELSE 'andreani'::"EmpresaEnvio"
  END
);
