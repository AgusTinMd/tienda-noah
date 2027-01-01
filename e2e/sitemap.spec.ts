import { PRODUCTOS } from "./apoyo/datos";
import { expect, test } from "./apoyo/fixtures";

test("robots.txt nombra el sitemap, y el sitemap lista el catálogo público", async ({
  request,
  baseURL,
}) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain(`Sitemap: ${baseURL}/sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const xml = await sitemap.text();
  expect(xml).toContain(`<loc>${baseURL}/tienda/${PRODUCTOS.sticker.slug}</loc>`);
  expect(xml).toContain(`<loc>${baseURL}/tienda?categoria=stickers</loc>`);
  expect(xml).toContain(`<loc>${baseURL}/privacidad</loc>`);
  expect(xml).not.toMatch(/\/(panel|cuenta|carrito|checkout|dev)\b/);
});
