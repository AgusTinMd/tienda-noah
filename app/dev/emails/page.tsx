import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import type { DatosEmailPedido, TipoEmailPedido } from "@/core/emails/tipos";
import { plantillasPedido } from "@/emails/plantillas";
import { plantillasNewsletter } from "@/emails/plantillas-newsletter";

// Página interna para revisar los emails con datos de prueba. No está enlazada y no se indexa
// (robots.ts bloquea /dev/). No manda nada: solo muestra el HTML y el texto de cada plantilla.
export const metadata: Metadata = {
  title: "Emails (interno)",
  robots: { index: false, follow: false },
};

function datosDePrueba(origen: string, cambios: Partial<DatosEmailPedido> = {}): DatosEmailPedido {
  return {
    tienda: cliente.nombre,
    numero: `${cliente.prefijoPedido}-0042`,
    nombre: "Comprador de Prueba",
    linkPedido: `${origen}/pedido/token-de-ejemplo`,
    medioPago: "transferencia",
    items: [
      { nombre: "Print de ejemplo", formato: "fisico", cantidad: 1, subtotal: 600000 },
      { nombre: "Sticker de ejemplo", formato: "fisico", cantidad: 2, subtotal: 300000 },
      { nombre: "Print de ejemplo", formato: "digital", cantidad: 1, subtotal: 250000 },
    ],
    subtotal: 1150000,
    costoEnvio: 300000,
    total: 1450000,
    venceEn: new Date("2026-12-12T18:30:00Z"),
    transferencia: {
      alias: "EJEMPLO.NO.TRANSFERIR",
      cbu: "0000000000000000000000",
      titular: "Titular de ejemplo (no transferir)",
    },
    tieneDigitales: true,
    tieneFisicos: true,
    numeroSeguimiento: null,
    empresaEnvio: null,
    urlSeguimiento: null,
    cancelacion: null,
    motivoRechazo: null,
    ...cambios,
  };
}

const soloDigital: Partial<DatosEmailPedido> = {
  items: [{ nombre: "Print de ejemplo", formato: "digital", cantidad: 1, subtotal: 250000 }],
  subtotal: 250000,
  costoEnvio: 0,
  total: 250000,
  tieneFisicos: false,
};

const ejemplos: {
  clave: string;
  titulo: string;
  tipo: TipoEmailPedido;
  cambios?: Partial<DatosEmailPedido>;
}[] = [
  {
    clave: "recibido-transferencia",
    titulo: "Pedido recibido (transferencia)",
    tipo: "pedido_recibido",
  },
  {
    clave: "recibido-mercadopago",
    titulo: "Pedido recibido (Mercado Pago)",
    tipo: "pedido_recibido",
    cambios: { medioPago: "mercadopago", transferencia: null },
  },
  {
    clave: "recordatorio",
    titulo: "Recordatorio de transferencia",
    tipo: "recordatorio_transferencia",
  },
  {
    clave: "comprobante",
    titulo: "Comprobante recibido",
    tipo: "comprobante_recibido",
    cambios: { venceEn: null, transferencia: null },
  },
  {
    clave: "pago-no-confirmado",
    titulo: "Pago no confirmado (comprobante rechazado)",
    tipo: "pago_no_confirmado",
    cambios: { motivoRechazo: "El monto del comprobante no coincide con el total." },
  },
  {
    clave: "pago-digital",
    titulo: "Pago confirmado (solo digital)",
    tipo: "pago_confirmado",
    cambios: { ...soloDigital, venceEn: null, transferencia: null, medioPago: "mercadopago" },
  },
  {
    clave: "pago-mixto",
    titulo: "Pago confirmado (físico y digital)",
    tipo: "pago_confirmado",
    cambios: { venceEn: null, transferencia: null },
  },
  {
    clave: "cancelado",
    titulo: "Cancelado por vencimiento",
    tipo: "pedido_cancelado",
    cambios: { venceEn: null, transferencia: null },
  },
  {
    clave: "despachado",
    titulo: "Despachado",
    tipo: "pedido_despachado",
    cambios: { venceEn: null, transferencia: null, numeroSeguimiento: "360002123456789" },
  },
];

const newsletter = { clave: "newsletter-confirmar", titulo: "Newsletter: confirmar suscripción" };

async function Emails() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origen = `${protocolo}://${host}`;

  const todos = [
    ...ejemplos.map((ejemplo) => ({
      ...ejemplo,
      email: plantillasPedido[ejemplo.tipo](datosDePrueba(origen, ejemplo.cambios)),
    })),
    {
      ...newsletter,
      email: plantillasNewsletter.confirmarSuscripcion({
        tienda: cliente.nombre,
        nombre: "Cami",
        linkConfirmar: `${origen}/newsletter/confirmar/token-de-ejemplo`,
        linkBaja: `${origen}/newsletter/baja/token-de-ejemplo`,
        horas: 48,
      }),
    },
  ];
  return todos.map(({ email, ...ejemplo }) => {
    return (
      <section key={ejemplo.clave} id={ejemplo.clave} className="border-t-2 border-banda py-10">
        <h2 className="text-2xl">{ejemplo.titulo}</h2>
        <p className="mt-1 text-sm text-texto-suave">
          Asunto: <strong className="text-texto">{email.asunto}</strong>
        </p>
        <div className="mt-5 flex flex-wrap items-start gap-6">
          <figure>
            <figcaption className="mb-2 text-sm font-extrabold">Compu (640 px)</figcaption>
            <iframe
              title={`${ejemplo.titulo}, vista de compu`}
              srcDoc={email.html}
              sandbox="allow-same-origin"
              className="h-[900px] w-[640px] max-w-full rounded-campo bg-fondo contorno"
            />
          </figure>
          <figure>
            <figcaption className="mb-2 text-sm font-extrabold">Celular (375 px)</figcaption>
            <iframe
              title={`${ejemplo.titulo}, vista de celular`}
              srcDoc={email.html}
              sandbox="allow-same-origin"
              className="h-[900px] w-[375px] max-w-full rounded-campo bg-fondo contorno"
            />
          </figure>
        </div>
        <details className="mt-5">
          <summary className="cursor-pointer font-extrabold">Versión de texto plano</summary>
          <pre className="mt-3 max-w-2xl overflow-x-auto rounded-campo bg-banda p-4 text-sm whitespace-pre-wrap">
            {email.texto}
          </pre>
        </details>
      </section>
    );
  });
}

export default function VistaEmails() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8">
      <h1 className="mt-10 text-4xl md:text-5xl">Emails</h1>
      <p className="mt-3 max-w-2xl text-lg">
        Las plantillas de <code>emails/</code> con datos de prueba. Esta página no manda nada.
      </p>
      <nav aria-label="Emails" className="mt-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 font-extrabold">
          {[...ejemplos, newsletter].map((ejemplo) => (
            <li key={ejemplo.clave}>
              <a href={`#${ejemplo.clave}`} className="text-texto">
                {ejemplo.titulo}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-8">
        <Suspense fallback={<p>Armando los emails…</p>}>
          <Emails />
        </Suspense>
      </div>
    </main>
  );
}
