import "server-only";
import { prisma } from "./db";
import { COOKIE, credenciales, leerSesion, secreto } from "./sesion";

export type Usuario = { uid: string; email: string; rol: "ADMIN" | "EDIFICIO"; edificioId: number | null };

export class SinAcceso extends Error {
  constructor(msg: string, readonly status = 401) {
    super(msg);
  }
}

function cookieDe(req: Request) {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`));
  return m?.[1];
}

/** Quién hace el pedido, comprobado contra la base (activo y misma versión). Lanza SinAcceso si nadie. */
export async function usuarioActual(req: Request): Promise<Usuario> {
  const clave = secreto();
  if (!clave) throw new SinAcceso("Falta configurar el acceso.", 503);
  // En desarrollo local sin usuario configurado, se entra como administrador
  if (!credenciales() && process.env.NODE_ENV !== "production" && !cookieDe(req)) {
    return { uid: "env", email: "admin (desarrollo)", rol: "ADMIN", edificioId: null };
  }
  const s = await leerSesion(cookieDe(req), clave);
  if (!s) throw new SinAcceso("La sesión se cerró. Volvé a entrar.");
  if (s.uid === "env") {
    const c = credenciales();
    if (!c && process.env.NODE_ENV === "production") throw new SinAcceso("La sesión se cerró. Volvé a entrar.");
    return { uid: "env", email: c?.usuario ?? "admin", rol: "ADMIN", edificioId: null };
  }
  const u = await prisma.usuario.findUnique({ where: { id: s.uid } });
  if (!u || !u.activo || u.version !== s.ver || u.rol !== s.rol) throw new SinAcceso("La sesión se cerró. Volvé a entrar.");
  if (u.rol === "EDIFICIO" && u.edificioId == null) throw new SinAcceso("Tu acceso no tiene edificio asignado.", 403);
  return { uid: u.id, email: u.email, rol: u.rol, edificioId: u.edificioId };
}

export async function soloAdmin(req: Request) {
  const u = await usuarioActual(req);
  if (u.rol !== "ADMIN") throw new SinAcceso("Solo para administradores.", 403);
  return u;
}

/**
 * Edificio con el que trabaja el pedido: el del usuario, o para un administrador el que indica
 * ?edificio=ID (debe existir).
 */
export async function edificioDelPedido(req: Request, u: Usuario): Promise<number> {
  if (u.rol === "EDIFICIO") return u.edificioId!;
  const id = Number(new URL(req.url).searchParams.get("edificio"));
  if (!Number.isInteger(id) || id <= 0) throw new SinAcceso("Elegí un edificio.", 400);
  const e = await prisma.edificio.findUnique({ where: { id }, select: { id: true } });
  if (!e) throw new SinAcceso("Ese edificio no existe.", 404);
  return id;
}

/** Convierte los errores de acceso (y otros) en respuestas JSON. */
export function respuestaError(e: unknown) {
  if (e instanceof SinAcceso) {
    return Response.json({ error: e.message, code: e.status === 401 ? "sesion" : "acceso" }, { status: e.status });
  }
  console.error(e);
  return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 });
}
