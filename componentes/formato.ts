import type { Centavos } from "@/core/compartido/dinero";
import type { Mes } from "@/core/compartido/fechas";

const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 150000 centavos → "$ 1.500". Muestra centavos solo si los hay. */
export function formatearPrecio(centavos: Centavos): string {
  return pesos.format(centavos / 100).replace(/ /g, " ");
}

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-12" → "diciembre". */
export function nombreMes(mes: Mes): string {
  const numero = Number(mes.split("-")[1]);
  const nombre = MESES[numero - 1];
  if (!nombre) throw new RangeError(`Mes inválido: ${mes}`);
  return nombre;
}
