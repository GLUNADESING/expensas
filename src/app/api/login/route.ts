import { prisma } from "@/lib/db";
import { normalizarEmail, verificarClave } from "@/lib/claves";
import { DURACION_S, cookieSesion, crearSesion, credenciales, iguales, secreto } from "@/lib/sesion";

export const dynamic = "force-dynamic";

const HASH_FALSO = "scrypt$00000000000000000000000000000000$" + "0".repeat(128);

/**
 * Formulario de /login. Entra el administrador de las variables de entorno (ACCESO_USUARIO / ACCESO_CLAVE)
 * o cualquier acceso activo cargado en la base (email y contraseña).
 */
export async function POST(req: Request) {
  const f = await req.formData();
  const usuario = String(f.get("usuario") ?? "").trim();
  const clave = String(f.get("clave") ?? "");
  const firma = secreto();
  if (!firma) return new Response("Falta configurar el acceso.", { status: 503 });

  let sesion: { uid: string; rol: "ADMIN" | "EDIFICIO"; ver: number } | null = null;
  const env = credenciales();
  if (env && iguales(usuario, env.usuario) && iguales(clave, env.clave)) {
    sesion = { uid: "env", rol: "ADMIN", ver: 0 };
  } else {
    const email = normalizarEmail(usuario);
    const u = email ? await prisma.usuario.findUnique({ where: { email } }) : null;
    // Sin usuario igual se calcula un hash, para no delatar por el tiempo qué emails existen
    const ok = await verificarClave(clave, u?.claveHash ?? HASH_FALSO);
    if (u && ok && u.activo && (u.rol === "ADMIN" || u.edificioId != null)) {
      sesion = { uid: u.id, rol: u.rol, ver: u.version };
      await prisma.usuario.update({ where: { id: u.id }, data: { ultimoAcceso: new Date() } });
    }
  }

  if (!sesion) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos repetidos
    return new Response(null, { status: 303, headers: { Location: "/login?error=1" } });
  }
  return new Response(null, {
    status: 303,
    headers: {
      Location: sesion.rol === "ADMIN" ? "/admin" : "/",
      "Set-Cookie": cookieSesion(await crearSesion(sesion, firma), DURACION_S, req),
    },
  });
}
