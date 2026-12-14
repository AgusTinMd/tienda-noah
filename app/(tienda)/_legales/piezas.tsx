import Link from "next/link";
import { hrefMailto } from "@/componentes/mailto";
import type { ReactNode } from "react";
import {
  datosLegales,
  datosPendientes,
  MARCADORES,
  preliminar as esPreliminar,
  type DatoLegal,
  type DatosLegales,
} from "@/cliente/legales";

/** Un dato de Noah: el valor si está, o su marcador bien visible si falta. */
export function Dato({ clave, datos = datosLegales }: { clave: DatoLegal; datos?: DatosLegales }) {
  const valor = datos[clave]?.trim();
  if (valor) return <>{valor}</>;
  return (
    <mark className="rounded-sm bg-acento-claro box-decoration-clone px-1 font-extrabold text-texto outline-2 outline-contorno outline-dashed">
      {MARCADORES[clave]}
    </mark>
  );
}

/** El email de contacto como link, o su marcador. */
export function EmailContacto({ datos = datosLegales }: { datos?: DatosLegales }) {
  const email = datos.emailContacto?.trim();
  return email ? (
    <a href={hrefMailto(email)}>{email}</a>
  ) : (
    <Dato clave="emailContacto" datos={datos} />
  );
}

/**
 * Avisos arriba de la página: si es una versión preliminar (políticas sin confirmar) y si falta
 * algún dato. Así no llega a producción a medias.
 */
export function AvisoPendiente({
  claves,
  datos = datosLegales,
  preliminar = esPreliminar,
}: {
  claves: readonly DatoLegal[];
  datos?: DatosLegales;
  preliminar?: boolean;
}) {
  const faltan = datosPendientes(datos, claves);
  if (faltan.length === 0 && !preliminar) return null;
  return (
    <div
      role="note"
      className="flex flex-col gap-2 rounded-tarjeta bg-error-claro px-4 py-3 text-error contorno"
    >
      {preliminar ? (
        <div>
          <p className="font-extrabold">Versión preliminar, pendiente de confirmación</p>
          <p className="text-sm text-texto">
            Las políticas de esta página son una propuesta: la tienda todavía no las confirmó.
          </p>
        </div>
      ) : null}
      {faltan.length > 0 ? (
        <div>
          <p className="font-extrabold">Contenido pendiente de revisión</p>
          <p className="text-sm text-texto">
            Faltan datos de la tienda: {faltan.map((c) => MARCADORES[c]).join(", ")}. Este texto
            todavía no vale como versión final.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export interface SeccionLegal {
  id: string;
  titulo: string;
  contenido: ReactNode;
}

/** Página legal: título, aviso de pendiente, índice y secciones numeradas. */
export function PaginaLegal({
  titulo,
  bajada,
  claves,
  secciones,
  datos = datosLegales,
}: {
  titulo: string;
  bajada: ReactNode;
  /** Los datos de Noah que usa la página, para el aviso de pendiente. */
  claves: readonly DatoLegal[];
  secciones: SeccionLegal[];
  datos?: DatosLegales;
}) {
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-4 pb-6 md:px-8 md:pt-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-[1.9rem] leading-tight md:text-5xl">{titulo}</h1>
        <p className="leading-relaxed md:text-lg">{bajada}</p>
        <p className="text-sm text-texto-suave">
          Última actualización: <Dato clave="actualizadas" datos={datos} />
        </p>
      </header>
      <AvisoPendiente claves={[...claves, "actualizadas"]} datos={datos} />
      <nav aria-label="En esta página" className="rounded-tarjeta bg-banda px-4 py-3">
        <h2 className="text-base font-extrabold">En esta página</h2>
        <ol className="mt-1 list-decimal pl-5 text-[15px] leading-relaxed">
          {secciones.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>{s.titulo}</a>
            </li>
          ))}
        </ol>
      </nav>
      {secciones.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titulo`} className="scroll-mt-6">
          <h2 id={`${s.id}-titulo`} className="text-2xl md:text-3xl">
            {i + 1}. {s.titulo}
          </h2>
          <div className="mt-2 flex flex-col gap-3 leading-relaxed [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
            {s.contenido}
          </div>
        </section>
      ))}
      <p className="text-sm text-texto-suave">
        ¿Dudas? Escribinos a <EmailContacto datos={datos} />. Ver también{" "}
        <Link href="/terminos-y-condiciones">Términos y condiciones</Link>,{" "}
        <Link href="/privacidad">Privacidad</Link> y{" "}
        <Link href="/cambios-y-devoluciones">Cambios y devoluciones</Link>.
      </p>
    </article>
  );
}
