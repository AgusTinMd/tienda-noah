"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ChangeEvent } from "react";
import { confirmarComprobante, prepararComprobante } from "@/app/acciones/pedido";
import type { LimitesComprobante } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { unir } from "@/componentes/clases";

const megas = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

/**
 * Subida del comprobante en tres pasos (contrato en app/acciones/tipos.ts): pedir la URL firmada,
 * subir el archivo directo a Storage y confirmarlo. Al terminar se vuelve a leer el pedido.
 */
export function SubirComprobante({
  token,
  limites,
}: {
  token: string;
  limites: LimitesComprobante;
}) {
  const router = useRouter();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<{ tipo: "error" | "ok" | "info"; texto: string } | null>(
    null,
  );
  const [subiendo, iniciar] = useTransition();

  function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (archivo.size > limites.tamanioMaximoBytes) {
      setEstado({
        tipo: "error",
        texto: `El archivo pesa más de ${megas(limites.tamanioMaximoBytes)}. Probá con una foto más liviana o un PDF.`,
      });
      return;
    }
    setEstado({ tipo: "info", texto: `Subiendo ${archivo.name}…` });
    iniciar(async () => {
      try {
        const preparado = await prepararComprobante(token);
        if (!preparado.ok) {
          setEstado({ tipo: "error", texto: preparado.mensaje });
          return;
        }
        const subida = await fetch(preparado.urlSubida, {
          method: "PUT",
          body: archivo,
          headers: { "content-type": archivo.type || "application/octet-stream" },
        });
        if (!subida.ok) {
          setEstado({ tipo: "error", texto: "No pudimos subir el archivo. Probá de nuevo." });
          return;
        }
        const confirmado = await confirmarComprobante(token, preparado.ruta);
        if (!confirmado.ok) {
          setEstado({ tipo: "error", texto: confirmado.mensaje });
          return;
        }
        setEstado({ tipo: "ok", texto: "¡Listo! Recibimos tu comprobante." });
        router.refresh();
      } catch {
        setEstado({ tipo: "error", texto: "No pudimos subir el archivo. Probá de nuevo." });
      }
    });
  }

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="rounded-tarjeta border-[2.5px] border-dashed border-contorno bg-fondo p-5 text-center"
    >
      <h2 id={`${id}-titulo`} className="text-xl">
        Subí el comprobante
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Es obligatorio. Imagen o PDF, hasta {megas(limites.tamanioMaximoBytes)}.
      </p>
      <input
        ref={entrada}
        id={`${id}-archivo`}
        type="file"
        accept={limites.tiposPermitidos.join(",")}
        onChange={alElegir}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <Boton
        type="button"
        variante="oscuro"
        className="mt-4"
        disabled={subiendo}
        aria-busy={subiendo}
        onClick={() => entrada.current?.click()}
      >
        {subiendo ? "Subiendo…" : "Elegir archivo"}
      </Boton>
      <p
        role="status"
        aria-live="polite"
        className={unir(
          "mt-3 text-sm font-bold empty:hidden",
          estado?.tipo === "error" && "text-error",
        )}
      >
        {estado?.texto}
      </p>
    </section>
  );
}
