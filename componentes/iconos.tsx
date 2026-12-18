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
      // Junto a un texto largo (p. ej. "Arrepentimientos" en el menú) no se achica.
      className="shrink-0"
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

/** Logo de Google con sus colores (así lo piden sus pautas para el botón de ingreso). */
export const LogoGoogle = ({ tamano = 18 }: { tamano?: number }) => (
  <svg aria-hidden="true" focusable="false" width={tamano} height={tamano} viewBox="0 0 48 48">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

/* Íconos del panel de la tienda. */
type PropsIcono = { tamano?: number };
export const IconoInicio = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M4 11l8-6.5 8 6.5" />
    <path d="M6 10v9h12v-9" />
  </Icono>
);
export const IconoPedidos = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </Icono>
);
export const IconoProductos = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M3 12l9-9h8v8l-9 9z" />
    <circle cx="15.5" cy="8.5" r="1.4" />
  </Icono>
);
export const IconoMas = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <circle cx="5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="19" cy="12" r="1.2" />
  </Icono>
);
export const IconoCarpeta = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M3 6h6l2 2h10v11H3z" />
  </Icono>
);
export const IconoSobre = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </Icono>
);
export const IconoMapa = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Icono>
);
export const IconoAjustes = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
  </Icono>
);
export const IconoTienda = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M4 9h16l-1 11H5z" />
    <path d="M8 9a4 4 0 0 1 8 0" />
  </Icono>
);
export const IconoArchivo = ({ tamano = 24 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4" />
  </Icono>
);
export const IconoCamion = ({ tamano = 24 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </Icono>
);
export const IconoAlerta = ({ tamano = 24 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M12 4l9 16H3z" />
    <path d="M12 10v4M12 17h.01" />
  </Icono>
);
export const IconoReloj = ({ tamano = 24 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </Icono>
);
/** Flecha que vuelve: devoluciones y arrepentimientos. */
export const IconoDevolver = ({ tamano = 24 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icono>
);
export const IconoSumar = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <path d="M12 5v14M5 12h14" />
  </Icono>
);
export const IconoArrastrar = ({ tamano = 22 }: PropsIcono) => (
  <Icono tamano={tamano}>
    <circle cx="9" cy="6" r="1.2" />
    <circle cx="15" cy="6" r="1.2" />
    <circle cx="9" cy="12" r="1.2" />
    <circle cx="15" cy="12" r="1.2" />
    <circle cx="9" cy="18" r="1.2" />
    <circle cx="15" cy="18" r="1.2" />
  </Icono>
);
export const IconoEstrella = ({ tamano }: { tamano?: number }) => (
  <Icono tamano={tamano}>
    <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
  </Icono>
);
