import type { Metadata } from "next";
import { cliente } from "@/cliente";
import "./globals.css";

export const metadata: Metadata = {
  title: cliente.nombre,
  description: cliente.descripcion,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
