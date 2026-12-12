import { notFound } from "next/navigation";
import { rutasDevHabilitadas } from "./habilitado";

/** Todo /dev da 404 en producción (ver `rutasDevHabilitadas`). */
export default function LayoutDev({ children }: LayoutProps<"/dev">) {
  if (!rutasDevHabilitadas(process.env.NODE_ENV)) notFound();
  return children;
}
