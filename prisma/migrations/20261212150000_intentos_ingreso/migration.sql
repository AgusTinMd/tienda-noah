-- CreateTable
CREATE TABLE "intentos_ingreso" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intentos_ingreso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "intentos_ingreso_clave_creadoEn_idx" ON "intentos_ingreso"("clave", "creadoEn");

-- Igual que el resto de las tablas (ver 20261205013342_rls_cerrado): RLS sin políticas, para
-- que la Data API de Supabase no pueda leerla ni escribirla.
ALTER TABLE "intentos_ingreso" ENABLE ROW LEVEL SECURITY;
