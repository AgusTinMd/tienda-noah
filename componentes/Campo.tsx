import { useId, type ComponentProps, type ReactNode } from "react";
import { unir } from "./clases";

const caja =
  "w-full min-h-12 rounded-campo bg-fondo px-3.5 text-base text-texto border-2 border-contorno " +
  "placeholder:text-texto-suave disabled:cursor-not-allowed disabled:bg-deshabilitado disabled:text-sobre-deshabilitado " +
  "aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-claro";

interface PropsEtiqueta {
  etiqueta: string;
  /** Texto de ayuda debajo del campo. */
  ayuda?: ReactNode;
  /** Mensaje de error. Marca el campo como inválido y lo anuncia. */
  error?: string;
  /** Oculta la etiqueta a la vista (queda para lectores de pantalla). */
  etiquetaOculta?: boolean;
  className?: string;
}

function Envoltorio({
  id,
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  requerido,
  className,
  children,
}: PropsEtiqueta & { id: string; requerido?: boolean; children: ReactNode }) {
  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={unir("text-sm font-extrabold", etiquetaOculta && "sr-only")}>
        {etiqueta}
        {requerido ? <span className="font-semibold text-texto-suave"> (obligatorio)</span> : null}
      </label>
      {children}
      {ayuda && !error ? (
        <p id={`${id}-ayuda`} className="text-sm text-texto-suave">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-bold text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describir(id: string, ayuda: unknown, error: unknown) {
  if (error) return `${id}-error`;
  if (ayuda) return `${id}-ayuda`;
  return undefined;
}

/** Campo de texto con etiqueta, ayuda y error accesibles. */
export function Campo({
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  className,
  id: idPropio,
  ...input
}: PropsEtiqueta & Omit<ComponentProps<"input">, "className">) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  return (
    <Envoltorio
      id={id}
      etiqueta={etiqueta}
      ayuda={ayuda}
      error={error}
      etiquetaOculta={etiquetaOculta}
      requerido={input.required}
      className={className}
    >
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describir(id, ayuda, error)}
        className={caja}
        {...input}
      />
    </Envoltorio>
  );
}

/** Lista desplegable nativa con el mismo estilo que los campos. */
export function CampoSelector({
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  className,
  opciones,
  id: idPropio,
  ...select
}: PropsEtiqueta &
  Omit<ComponentProps<"select">, "className" | "children"> & {
    opciones: Array<{ valor: string; texto: string }>;
  }) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  return (
    <Envoltorio
      id={id}
      etiqueta={etiqueta}
      ayuda={ayuda}
      error={error}
      etiquetaOculta={etiquetaOculta}
      requerido={select.required}
      className={className}
    >
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describir(id, ayuda, error)}
          className={unir(caja, "appearance-none pr-10")}
          {...select}
        >
          {opciones.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.texto}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
    </Envoltorio>
  );
}

/** Texto largo (varias líneas) con el mismo estilo que los campos. */
export function CampoTexto({
  etiqueta,
  ayuda,
  error,
  etiquetaOculta,
  className,
  id: idPropio,
  ...area
}: PropsEtiqueta & Omit<ComponentProps<"textarea">, "className">) {
  const idAuto = useId();
  const id = idPropio ?? idAuto;
  return (
    <Envoltorio
      id={id}
      etiqueta={etiqueta}
      ayuda={ayuda}
      error={error}
      etiquetaOculta={etiquetaOculta}
      requerido={area.required}
      className={className}
    >
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={describir(id, ayuda, error)}
        className={unir(caja, "py-3 leading-relaxed")}
        {...area}
      />
    </Envoltorio>
  );
}
