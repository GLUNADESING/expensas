/**
 * Sesión con cookie firmada (HMAC-SHA256). Usa Web Crypto, así funciona igual en el proxy y en las rutas.
 * La cookie lleva quién es (id de usuario, o "env" para el administrador de las variables de entorno),
 * su rol y la "versión" del usuario. El proxy solo verifica la firma; las rutas de datos además comprueban
 * en la base que el usuario siga activo y con la misma versión (cambiar la contraseña cierra sus sesiones).
 * Cambiar SESION_SECRETO (o ACCESO_CLAVE si no está) cierra todas las sesiones.
 */
export const COOKIE = "expensas_sesion";
export const DURACION_S = 7 * 24 * 3600; // 7 días

export type RolSesion = "ADMIN" | "EDIFICIO";
export type Sesion = { uid: string; rol: RolSesion; ver: number; vence: number };

const enc = new TextEncoder();

async function firmar(texto: string, clave: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(texto)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Administrador "de emergencia" definido en las variables de entorno (siempre puede entrar). */
export function credenciales() {
  const usuario = process.env.ACCESO_USUARIO;
  const clave = process.env.ACCESO_CLAVE;
  return usuario && clave ? { usuario, clave } : null;
}

/** Clave con que se firman las sesiones. null = producción sin configurar (no se deja entrar a nadie). */
export function secreto(): string | null {
  const s = process.env.SESION_SECRETO || process.env.ACCESO_CLAVE;
  if (s) return s;
  return process.env.NODE_ENV === "production" ? null : "solo-desarrollo-local";
}

/** Valor de la cookie: "<uid>.<rol>.<versión>.<vencimiento en segundos>.<firma>". */
export async function crearSesion(s: { uid: string; rol: RolSesion; ver: number }, clave: string, ahora = Date.now()) {
  if (!/^[\w-]+$/.test(s.uid)) throw new Error("uid inválido");
  const vence = Math.floor(ahora / 1000) + DURACION_S;
  const cuerpo = `${s.uid}.${s.rol === "ADMIN" ? "A" : "E"}.${s.ver}.${vence}`;
  return `${cuerpo}.${await firmar(cuerpo, clave)}`;
}

export async function leerSesion(valor: string | undefined, clave: string, ahora = Date.now()): Promise<Sesion | null> {
  if (!valor) return null;
  const partes = valor.split(".");
  if (partes.length !== 5) return null;
  const [uid, r, v, venceTxt, sig] = partes;
  const vence = Number(venceTxt), ver = Number(v);
  if (!/^[\w-]+$/.test(uid) || (r !== "A" && r !== "E") || !Number.isInteger(ver) || !Number.isInteger(vence)) return null;
  if (vence * 1000 < ahora) return null;
  if (!iguales(sig, await firmar(partes.slice(0, 4).join("."), clave))) return null;
  return { uid, rol: r === "A" ? "ADMIN" : "EDIFICIO", ver, vence };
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
