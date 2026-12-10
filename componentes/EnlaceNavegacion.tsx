"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { esRutaActiva } from "./navegacion";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  /** Fuerza el estado. Si no se pasa, sale de la ruta actual. */
  activo?: boolean;
};

function EnlaceSegunRuta({ href, activo, ...resto }: Props) {
  const ruta = usePathname();
  const marcado = activo ?? esRutaActiva(ruta, href);
  return <Link href={href} aria-current={marcado ? "page" : undefined} {...resto} />;
}

/**
 * Enlace de navegación que se marca con aria-current cuando estás en esa sección.
 * En páginas con parámetros que se conocen recién al pedirlas (la ficha de un producto), la ruta
 * no existe al prerenderizar: mientras tanto se muestra el enlace sin marcar.
 */
export function EnlaceNavegacion(props: Props) {
  const { activo, ...resto } = props;
  return (
    <Suspense fallback={<Link {...resto} aria-current={activo ? "page" : undefined} />}>
      <EnlaceSegunRuta {...props} />
    </Suspense>
  );
}
