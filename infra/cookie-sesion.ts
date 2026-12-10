/** HTTPS: en Vercel siempre; en local, según NEXTAUTH_URL. */
export const cookiesSeguras = (env: Record<string, string | undefined> = process.env) =>
  !!env.VERCEL || (env.NEXTAUTH_URL ?? "").startsWith("https://");

/** Nombre de la cookie de sesión, el mismo que usa Auth.js. */
export const nombreCookieSesion = (env: Record<string, string | undefined> = process.env) =>
  `${cookiesSeguras(env) ? "__Secure-" : ""}next-auth.session-token`;

/**
 * La cookie de sesión con todos sus atributos. Para borrarla se usa la misma con valor vacío y
 * maxAge 0: con el prefijo `__Secure-`, el navegador ignora un Set-Cookie sin `Secure`, así que
 * borrarla solo por nombre (cookies().delete) no la borra en producción.
 */
export function cookieSesion(
  valor: string,
  maxAge: number,
  env: Record<string, string | undefined> = process.env,
) {
  return {
    name: nombreCookieSesion(env),
    value: valor,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: cookiesSeguras(env),
    maxAge,
  };
}
