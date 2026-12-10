import { IconoFlecha } from "./iconos";

/** Link a la página de seguimiento de la empresa de envío. Se abre en otra pestaña. */
export function EnlaceSeguimiento({ url, empresa }: { url: string; empresa: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-oscuro px-5 font-extrabold text-sobre-oscuro no-underline hover:opacity-90"
    >
      Seguir en {empresa}
      <span aria-hidden="true" className="flex">
        <IconoFlecha />
      </span>
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}
