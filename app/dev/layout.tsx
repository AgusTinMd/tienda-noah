import { notFound } from "next/navigation";
import { rutasDevHabilitadas } from "./habilitado";

/** Todo /dev da 404 en el deploy de producción (ver `rutasDevHabilitadas`). */
export default function LayoutDev({ children }: LayoutProps<"/dev">) {
  if (
    !rutasDevHabilitadas({
      NODE_ENV: process.env.NODE_ENV,
      VERCEL_ENV: process.env.VERCEL_ENV,
    })
  )
    notFound();
  return children;
}
