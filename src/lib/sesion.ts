/**
 * Sesión con cookie firmada (HMAC-SHA256 con ACCESO_CLAVE), para poder entrar con un formulario
 * y cerrar sesión. Usa Web Crypto, así funciona igual en el proxy y en las rutas.
 * Cambiar ACCESO_CLAVE invalida todas las sesiones abiertas.
 */
export const COOKIE = "expensas_sesion";
export const DURACION_S = 7 * 24 * 3600; // 7 días

const enc = new TextEncoder();

async function firmar(texto: string, clave: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(texto)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function credenciales() {
  const usuario = process.env.ACCESO_USUARIO;
  const clave = process.env.ACCESO_CLAVE;
  return usuario && clave ? { usuario, clave } : null;
}

/** Valor de la cookie: "<vencimiento en segundos>.<firma>". */
export async function crearSesion(usuario: string, clave: string, ahora = Date.now()) {
  const vence = Math.floor(ahora / 1000) + DURACION_S;
  return `${vence}.${await firmar(`${usuario}:${vence}`, clave)}`;
}

export async function sesionValida(valor: string | undefined, usuario: string, clave: string, ahora = Date.now()) {
  if (!valor) return false;
  const [v, sig] = valor.split(".");
  const vence = Number(v);
  if (!Number.isInteger(vence) || vence * 1000 < ahora || !sig) return false;
  return iguales(sig, await firmar(`${usuario}:${vence}`, clave));
}

/** Comparación en tiempo constante (no revela cuántos caracteres coinciden). */
export function iguales(a: string, b: string) {
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

/** Encabezado Set-Cookie de la sesión (maxAge 0 la borra). */
export function cookieSesion(valor: string, maxAge: number, req: Request) {
  const segura = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${segura}`;
}
