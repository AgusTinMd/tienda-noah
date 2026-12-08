"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { tokenDesdeTexto } from "@/componentes/token-pedido";

/** Seguimiento sin cuenta: se pega el link del pedido (o su código) y se abre la página. */
export function BuscarPedido() {
  const router = useRouter();
  const [error, setError] = useState("");

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = String(new FormData(evento.currentTarget).get("link") ?? "");
    const token = tokenDesdeTexto(texto);
    if (!token) {
      setError("No reconocemos ese link. Copialo entero desde el mail del pedido.");
      return;
    }
    setError("");
    router.push(`/pedido/${encodeURIComponent(token)}`);
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <Campo
        etiqueta="Link o código de tu pedido"
        name="link"
        required
        autoComplete="off"
        placeholder="https://…/pedido/…"
        error={error || undefined}
        ayuda="Está en el mail que te llegó al hacer la compra."
      />
      <Boton type="submit" variante="oscuro" className="self-start">
        Ver mi pedido
      </Boton>
    </form>
  );
}
