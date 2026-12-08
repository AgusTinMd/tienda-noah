import type { ReactNode } from "react";

/** Íconos de trazo, del color del texto. Son decorativos: el control lleva su propio nombre. */
function Icono({ tamano = 24, children }: { tamano?: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const IconoMenu = ({ tamano }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M4 8h16M4 16h11" />
  </Icono>
);
export const IconoCerrar = ({ tamano }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icono>
);
export const IconoBolsa = ({ tamano = 20 }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M5 8h14l-1.2 12H6.2L5 8z" />
    <path d="M9 8a3 3 0 0 1 6 0" />
  </Icono>
);
export const IconoBuscar = ({ tamano = 20 }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icono>
);
export const IconoFlecha = ({ tamano = 18 }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M9 6l6 6-6 6" />
  </Icono>
);
export const IconoInstagram = ({ tamano = 20 }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <rect x="4" y="4" width="16" height="16" rx="5" />
    <circle cx="12" cy="12" r="3.6" />
    <circle cx="17" cy="7" r="0.6" fill="currentColor" />
  </Icono>
);
export const IconoDescargar = ({ tamano = 18 }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M12 4v11M7 10l5 5 5-5M5 19h14" />
  </Icono>
);
