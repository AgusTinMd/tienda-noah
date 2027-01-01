-- Paso intermedio del contract de 20261222120000_envio_por_empresa. Solo afloja: no borra ni
-- cambia el tipo de nada, así que la versión en producción (que todavía escribe el precio único)
-- sigue andando igual.
--
-- Desde acá la app deja de leer y escribir zonas_envio.precio y "plazoEstimado": cada zona usa
-- sus tarifas por empresa. Para que pueda crear zonas sin esas columnas, el precio pasa a tener
-- valor por defecto ("plazoEstimado" ya lo tenía). Las columnas se borran en el contract de
-- prisma/pendientes/, cuando esta versión ya esté en producción.

-- AlterTable
ALTER TABLE "zonas_envio" ALTER COLUMN "precio" SET DEFAULT 0;

-- Datos: una zona sin tarifas (solo posible si la creó una versión anterior) recibe su precio
-- único como tarifa de Andreani, para que siga cotizando ahora que ese precio no se lee.
INSERT INTO "tarifas_envio" ("id", "zonaId", "empresa", "precio", "plazoEstimado")
SELECT gen_random_uuid()::text, z."id", 'andreani', z."precio", z."plazoEstimado"
FROM "zonas_envio" z
WHERE NOT EXISTS (SELECT 1 FROM "tarifas_envio" t WHERE t."zonaId" = z."id");
