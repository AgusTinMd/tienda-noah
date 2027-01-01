import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { urlPublica } from "@/infra/rutas";

/** Se arma en cada pedido: el dominio sale del entorno, que el build del CI no tiene. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dev/", "/panel"],
    },
    sitemap: `${urlPublica()}/sitemap.xml`,
  };
}
