-- Botón de arrepentimiento (Res. 424/2020): solicitudes de revocar una compra.
-- Solo agrega una tabla: compatible con la versión en producción, que comparte la base.

-- CreateTable
CREATE TABLE "solicitudes_arrepentimiento" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "numeroPedido" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "motivo" TEXT,
    "pedidoId" TEXT,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailCompradorEn" TIMESTAMP(3),
    "avisoNoahEn" TIMESTAMP(3),
    "limitada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "solicitudes_arrepentimiento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "solicitudes_arrepentimiento_codigo_key" ON "solicitudes_arrepentimiento"("codigo");

-- CreateIndex
CREATE INDEX "solicitudes_arrepentimiento_creadaEn_idx" ON "solicitudes_arrepentimiento"("creadaEn");

-- AddForeignKey
ALTER TABLE "solicitudes_arrepentimiento" ADD CONSTRAINT "solicitudes_arrepentimiento_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Como el resto de las tablas: RLS sin políticas, la Data API no ve nada.
ALTER TABLE "solicitudes_arrepentimiento" ENABLE ROW LEVEL SECURITY;
