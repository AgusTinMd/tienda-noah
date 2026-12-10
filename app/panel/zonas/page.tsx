import type { Metadata } from "next";
import { EnConstruccion } from "../_piezas/EnConstruccion";

export const metadata: Metadata = { title: "Zonas de envío" };

export default function Pagina() {
  return <EnConstruccion titulo="Zonas de envío" />;
}
