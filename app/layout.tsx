import type { Metadata } from "next";
import { cliente } from "@/cliente";
import { clasesFuentes } from "@/cliente/fuentes";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: cliente.nombre, template: `%s · ${cliente.nombre}` },
  description: cliente.descripcion,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${clasesFuentes} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
