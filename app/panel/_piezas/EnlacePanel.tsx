"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { esSeccionActiva, type SeccionPanel } from "../navegacion";

interface Props {
  seccion: SeccionPanel;
  className: string;
  children: ReactNode;
  /** Ruta fija, para la vista previa. Si no se pasa, sale de la URL. */
  ruta?: string;
}

function EnlaceSegunRuta({ seccion, className, children, ruta }: Props) {
  const actual = usePathname();
  const activo = esSeccionActiva(ruta ?? actual, seccion);
  return (
    <Link href={seccion.href} aria-current={activo ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}

/** Enlace del menú del panel, marcado con aria-current en la sección actual. */
export function EnlacePanel(props: Props) {
  const { seccion, className, children } = props;
  return (
    <Suspense
      fallback={
        <Link href={seccion.href} className={className}>
          {children}
        </Link>
      }
    >
      <EnlaceSegunRuta {...props} />
    </Suspense>
  );
}
