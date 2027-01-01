import type { Browser, BrowserContextOptions, Locator, Page } from "@playwright/test";
import { datosLegalesPorDefecto } from "@/cliente/legales";
import { esperarSinEsqueletos, pasarAxe, revisarAccesibilidad } from "./apoyo/accesibilidad";
import { reiniciarBaseE2E } from "./apoyo/base-e2e";
import {
  agregarDesdeCatalogo,
  CAMPO_EMAIL,
  completarDatos,
  completarDireccion,
  irAlCheckout,
  numeroLegible,
  opcionEmpresa,
  pedidoPorToken,
  tokenDe,
} from "./apoyo/compra";
import { PRODUCTOS, USUARIOS, ZONAS } from "./apoyo/datos";
import { borrarEmails } from "./apoyo/emails";
import { expect, test } from "./apoyo/fixtures";
import { SESION } from "./apoyo/sesion";

/*
 * Revisión automática de accesibilidad con axe (WCAG 2.1 A y AA), en celular y en compu. Axe
 * encuentra una parte de los problemas (contraste, nombres, roles, etiquetas): no reemplaza
 * probar con teclado y lector de pantalla.
 *
 * Las páginas se miran con datos: antes de empezar se hace una compra, se pide un
 * arrepentimiento y se deja un producto en el carrito. Después nadie cambia nada.
 */

const COMPRADOR = USUARIOS.comprador;
const STICKER = PRODUCTOS.sticker;

const TAMANIOS = {
  celular: { width: 390, height: 844 },
  compu: { width: 1280, height: 800 },
} as const;

type Estado = BrowserContextOptions["storageState"];

/** La sesión del comprador con un producto en el carrito. */
let conCarrito: Estado;
let numeroPedido = "";

test.beforeAll(async ({ browser }) => {
  test.setTimeout(90_000);
  reiniciarBaseE2E();
  borrarEmails();
  const contexto = await browser.newContext({ storageState: SESION.comprador });
  const page = await contexto.newPage();

  await agregarDesdeCatalogo(page, STICKER, "Físico");
  await irAlCheckout(page);
  await completarDatos(page, COMPRADOR);
  await completarDireccion(page, { provincia: "Tucumán", codigoPostal: "4000" });
  await expect(opcionEmpresa(page, "Andreani")).toBeVisible();
  await page.getByRole("radio", { name: /^Transferencia bancaria/ }).check();
  await page.getByRole("button", { name: "Confirmar pedido" }).click();
  await expect(page).toHaveURL(/\/pedido\/[^/]+$/);
  numeroPedido = numeroLegible((await pedidoPorToken(tokenDe(page.url()))).numero);

  await page.goto("/arrepentimiento");
  await page.getByLabel("Número de pedido").fill(numeroPedido);
  await page.getByLabel(CAMPO_EMAIL).fill(COMPRADOR.email);
  await page.getByLabel("Nombre y apellido").fill(COMPRADOR.nombre);
  await page.getByRole("button", { name: "Arrepentirme de la compra" }).click();
  await expect(
    page.getByRole("heading", { name: "Recibimos tu pedido de arrepentimiento" }),
  ).toBeVisible();

  await agregarDesdeCatalogo(page, STICKER, "Físico");
  conCarrito = await contexto.storageState();
  await contexto.close();
});

interface Revision {
  nombre: string;
  ruta: string;
  /** Lo que aparece recién con los datos: no alcanza con algo del HTML fijo, como el título. */
  listo: (page: Page) => Locator | Locator[];
  /** Pasos antes de revisar, para mirar un estado que no es el inicial. */
  antes?: (page: Page) => Promise<void>;
}

/** Las páginas legales leen sus textos de la base: se espera uno del seed y el aviso. */
const datosLegales = (dato: "localidad" | "plazoCambio" | "reintegro") => (page: Page) => [
  page.getByText(datosLegalesPorDefecto[dato]!).first(),
  page.getByRole("note").filter({ hasText: "Versión preliminar" }),
];

const PUBLICAS: Revision[] = [
  {
    nombre: "portada",
    ruta: "/",
    listo: (p) => p.getByRole("link", { name: STICKER.nombre }).first(),
  },
  {
    nombre: "tienda",
    ruta: "/tienda",
    listo: (p) => p.getByRole("link", { name: STICKER.nombre }).first(),
  },
  {
    nombre: "ficha de producto",
    ruta: `/tienda/${STICKER.slug}`,
    listo: (p) => p.getByRole("button", { name: "Agregar al carrito" }),
  },
  {
    nombre: "ficha de un producto agotado",
    ruta: `/tienda/${PRODUCTOS.pinAgotado.slug}`,
    listo: (p) => p.getByRole("button", { name: "Agotado" }),
  },
  {
    nombre: "ingresar y crear cuenta",
    ruta: "/ingresar",
    listo: (p) => p.getByRole("button", { name: "Crear cuenta" }),
  },
  {
    nombre: "crear cuenta con un error",
    ruta: "/ingresar",
    listo: (p) => p.getByRole("button", { name: "Crear cuenta" }),
    antes: async (p) => {
      const form = p.getByRole("region", { name: "Creá tu cuenta" });
      await form.getByLabel("Nombre").fill("Lucía");
      await form.getByLabel("Email").fill("lucia@ejemplo");
      await form.getByRole("button", { name: "Crear cuenta" }).click();
      await expect(form.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    },
  },
  {
    nombre: "términos y condiciones",
    ruta: "/terminos-y-condiciones",
    listo: datosLegales("localidad"),
  },
  { nombre: "privacidad", ruta: "/privacidad", listo: datosLegales("localidad") },
  {
    nombre: "cambios y devoluciones",
    ruta: "/cambios-y-devoluciones",
    listo: datosLegales("plazoCambio"),
  },
  {
    nombre: "arrepentimiento",
    ruta: "/arrepentimiento",
    listo: datosLegales("reintegro"),
  },
  {
    nombre: "arrepentimiento con errores",
    ruta: "/arrepentimiento",
    listo: datosLegales("reintegro"),
    antes: async (p) => {
      await p.getByRole("button", { name: "Arrepentirme de la compra" }).click();
      await expect(p.getByLabel("Número de pedido")).toHaveAttribute("aria-invalid", "true");
    },
  },
];

const DEL_COMPRADOR: Revision[] = [
  {
    nombre: "carrito",
    ruta: "/carrito",
    listo: (p) => p.getByRole("link", { name: "Iniciar compra" }),
  },
  {
    nombre: "checkout",
    ruta: "/checkout",
    listo: (p) => p.getByRole("button", { name: "Confirmar pedido" }),
  },
  {
    nombre: "checkout con el envío cotizado",
    ruta: "/checkout",
    listo: (p) => p.getByRole("button", { name: "Confirmar pedido" }),
    antes: async (p) => {
      await completarDireccion(p, { provincia: "Tucumán", codigoPostal: "4000" });
      await expect(opcionEmpresa(p, "Andreani")).toBeVisible();
    },
  },
  { nombre: "Mi cuenta", ruta: "/cuenta", listo: (p) => p.getByText(numeroPedido).first() },
];

const DEL_PANEL: Revision[] = [
  {
    nombre: "panel: inicio",
    ruta: "/panel",
    listo: (p) => p.getByText("Arrepentimiento pendiente").first(),
  },
  {
    nombre: "panel: pedidos",
    ruta: "/panel/pedidos",
    listo: (p) => p.getByText(numeroPedido).first(),
  },
  {
    nombre: "panel: zonas",
    ruta: "/panel/zonas",
    listo: (p) => p.getByRole("link", { name: ZONAS[0].nombre, exact: true }),
  },
  {
    nombre: "panel: datos legales",
    ruta: "/panel/datos-legales",
    listo: (p) => p.getByLabel("Nombre o razón social"),
  },
  {
    nombre: "panel: datos legales con un error",
    ruta: "/panel/datos-legales",
    listo: (p) => p.getByLabel("Nombre o razón social"),
    antes: async (p) => {
      await p.getByLabel("CUIT").fill("123");
      await p.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(p.getByLabel("CUIT")).toHaveAttribute("aria-invalid", "true");
    },
  },
  {
    nombre: "panel: arrepentimientos",
    ruta: "/panel/arrepentimientos",
    listo: (p) => p.getByRole("link", { name: new RegExp(COMPRADOR.email) }),
  },
];

async function revisar(
  browser: Browser,
  r: Revision,
  tamanio: keyof typeof TAMANIOS,
  storageState?: Estado,
) {
  // Sin animaciones: a mitad de una transición, axe mide un contraste que nadie llega a ver.
  const contexto = await browser.newContext({
    viewport: TAMANIOS[tamanio],
    storageState,
    reducedMotion: "reduce",
  });
  try {
    const page = await contexto.newPage();
    await page.goto(r.ruta);
    for (const contenido of [r.listo(page)].flat()) await expect(contenido).toBeVisible();
    await r.antes?.(page);
    await esperarSinEsqueletos(page);
    await revisarAccesibilidad(page, `${r.nombre}, en ${tamanio}`);
  } finally {
    await contexto.close();
  }
}

/** Control: si axe dejara de mirar la página, todo lo demás pasaría sin revisar nada. */
test("la revisión encuentra errores puestos a propósito", async ({ page }) => {
  await page.goto("/tienda");
  await expect(page.getByRole("link", { name: STICKER.nombre }).first()).toBeVisible();
  await page.locator("main").evaluate((main) => {
    main.insertAdjacentHTML(
      "afterbegin",
      `<p style="color:#bbb;background:#fff">Texto casi invisible</p>
       <button type="button"></button><input type="text">`,
    );
  });
  const reglas = (await pasarAxe(page)).problemas.map((p) => /^\[([^\]]+)\]/.exec(p)?.[1]);
  expect(reglas.sort()).toEqual(["button-name", "color-contrast", "label"]);
});

for (const tamanio of ["celular", "compu"] as const) {
  test.describe(`accesibilidad en ${tamanio}`, () => {
    for (const r of PUBLICAS) {
      test(r.nombre, async ({ browser }) => {
        await revisar(browser, r, tamanio);
      });
    }
    for (const r of DEL_COMPRADOR) {
      test(r.nombre, async ({ browser }) => {
        await revisar(browser, r, tamanio, conCarrito);
      });
    }
    for (const r of DEL_PANEL) {
      test(r.nombre, async ({ browser }) => {
        await revisar(browser, r, tamanio, SESION.admin);
      });
    }
  });
}
