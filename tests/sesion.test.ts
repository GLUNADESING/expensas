import { describe, expect, it } from "vitest";
import { cookieSesion, crearSesion, sesionValida } from "../src/lib/sesion";

describe("sesión", () => {
  it("acepta la cookie que firmó y rechaza la alterada, la de otra clave y la vencida", async () => {
    const v = await crearSesion("admin", "clave1");
    expect(await sesionValida(v, "admin", "clave1")).toBe(true);
    expect(await sesionValida(v.replace(/.$/, (c) => (c === "0" ? "1" : "0")), "admin", "clave1")).toBe(false);
    expect(await sesionValida(v, "admin", "otra")).toBe(false);
    expect(await sesionValida(v, "otro", "clave1")).toBe(false);
    expect(await sesionValida(undefined, "admin", "clave1")).toBe(false);
    expect(await sesionValida("basura", "admin", "clave1")).toBe(false);
    const vieja = await crearSesion("admin", "clave1", Date.now() - 8 * 24 * 3600 * 1000);
    expect(await sesionValida(vieja, "admin", "clave1")).toBe(false);
  });

  it("la cookie es HttpOnly y Secure en https", () => {
    const c = cookieSesion("x", 0, new Request("https://ej.com/api/salir"));
    expect(c).toContain("HttpOnly");
    expect(c).toContain("Secure");
    expect(c).toContain("Max-Age=0");
    expect(cookieSesion("x", 1, new Request("http://localhost/"))).not.toContain("Secure");
  });
});
