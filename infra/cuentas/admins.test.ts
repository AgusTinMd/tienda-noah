import { describe, expect, it } from "vitest";
import { emailsAdmin } from "./admins";

describe("emailsAdmin", () => {
  it("separa por coma, punto y coma o espacios", () => {
    expect(emailsAdmin(" noah@example.com, agus@example.com;otra@example.com  ")).toEqual([
      "noah@example.com",
      "agus@example.com",
      "otra@example.com",
    ]);
    expect(emailsAdmin(undefined)).toEqual([]);
    expect(emailsAdmin("")).toEqual([]);
  });
});
