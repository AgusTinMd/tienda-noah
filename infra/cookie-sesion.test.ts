import { describe, expect, it } from "vitest";
import { cookieSesion } from "./cookie-sesion";

describe("cookieSesion", () => {
  it("en Vercel lleva el prefijo __Secure- y Secure, también al borrarla", () => {
    const env = { VERCEL: "1" };
    expect(cookieSesion("", 0, env)).toEqual({
      name: "__Secure-next-auth.session-token",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: true,
      maxAge: 0,
    });
    expect(cookieSesion("jwt", 60, env)).toMatchObject({ secure: true, maxAge: 60 });
  });

  it("en local con http no lleva prefijo ni Secure", () => {
    expect(cookieSesion("", 0, { NEXTAUTH_URL: "http://localhost:3000" })).toMatchObject({
      name: "next-auth.session-token",
      secure: false,
    });
  });
});
