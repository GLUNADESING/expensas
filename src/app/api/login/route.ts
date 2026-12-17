import { DURACION_S, cookieSesion as cookie, crearSesion, credenciales, iguales } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** Formulario de /login: si el usuario y la contraseña son correctos, deja la cookie de sesión. */
export async function POST(req: Request) {
  const f = await req.formData();
  const usuario = String(f.get("usuario") ?? "").trim();
  const clave = String(f.get("clave") ?? "");
  const c = credenciales();
  const ok = !c || (iguales(usuario, c.usuario) && iguales(clave, c.clave));
  const destino = new URL(ok ? "/" : "/login?error=1", req.url);
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos repetidos
    return new Response(null, { status: 303, headers: { Location: destino.pathname + destino.search } });
  }
  const valor = c ? await crearSesion(c.usuario, c.clave) : "";
  return new Response(null, {
    status: 303,
    headers: { Location: "/", "Set-Cookie": cookie(valor, DURACION_S, req) },
  });
}
