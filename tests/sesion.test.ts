import { describe, expect, it } from "vitest";
import { cookieSesion, crearSesion, leerSesion } from "../src/lib/sesion";
import { hashClave, normalizarEmail, problemaClave, verificarClave } from "../src/lib/claves";

describe("sesión", () => {
  it("lee la cookie que firmó (usuario, rol, versión) y rechaza la alterada, la de otra clave y la vencida", async () => {
    const v = await crearSesion({ uid: "abc123", rol: "EDIFICIO", ver: 3 }, "clave1");
    expect(await leerSesion(v, "clave1")).toMatchObject({ uid: "abc123", rol: "EDIFICIO", ver: 3 });
    // cambiar el rol a administrador sin la clave no sirve
    expect(await leerSesion(v.replace(".E.", ".A."), "clave1")).toBeNull();
    expect(await leerSesion(v.replace(/.$/, (c) => (c === "0" ? "1" : "0")), "clave1")).toBeNull();
    expect(await leerSesion(v, "otra")).toBeNull();
    expect(await leerSesion(undefined, "clave1")).toBeNull();
    expect(await leerSesion("basura", "clave1")).toBeNull();
    const vieja = await crearSesion({ uid: "env", rol: "ADMIN", ver: 0 }, "clave1", Date.now() - 8 * 24 * 3600 * 1000);
    expect(await leerSesion(vieja, "clave1")).toBeNull();
  });

  it("la cookie es HttpOnly y Secure en https", () => {
    const c = cookieSesion("x", 0, new Request("https://ej.com/api/salir"));
    expect(c).toContain("HttpOnly");
    expect(c).toContain("Secure");
    expect(c).toContain("Max-Age=0");
    expect(cookieSesion("x", 1, new Request("http://localhost/"))).not.toContain("Secure");
  });
});

describe("contraseñas", () => {
  it("guarda un hash con sal (distinto cada vez) y lo verifica", async () => {
    const a = await hashClave("una clave larga");
    const b = await hashClave("una clave larga");
    expect(a).not.toBe(b);
    expect(a).not.toContain("una clave");
    expect(await verificarClave("una clave larga", a)).toBe(true);
    expect(await verificarClave("una clave largA", a)).toBe(false);
    expect(await verificarClave("x", "basura")).toBe(false);
  });

  it("valida contraseña y email", () => {
    expect(problemaClave("corta")).toMatch(/8 caracteres/);
    expect(problemaClave("suficiente")).toBeNull();
    expect(normalizarEmail("  Juan@Mail.COM ")).toBe("juan@mail.com");
    expect(normalizarEmail("sin-arroba")).toBeNull();
  });
});
