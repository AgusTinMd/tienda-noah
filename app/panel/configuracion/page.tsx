import type { Metadata } from "next";
import { EnConstruccion } from "../_piezas/EnConstruccion";

export const metadata: Metadata = { title: "Configuración" };

export default function Pagina() {
  return <EnConstruccion titulo="Configuración" />;
}
