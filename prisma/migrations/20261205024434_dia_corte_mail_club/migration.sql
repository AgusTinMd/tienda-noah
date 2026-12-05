-- AlterTable
ALTER TABLE "config_tienda" ADD COLUMN     "diaCorteMailClub" INTEGER NOT NULL DEFAULT 20;

-- El corte tiene que existir en todos los meses.
ALTER TABLE "config_tienda" ADD CONSTRAINT "config_tienda_dia_corte_valido" CHECK ("diaCorteMailClub" BETWEEN 1 AND 28);
