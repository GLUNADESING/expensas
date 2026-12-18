import { respuestaError, usuarioActual } from "@/lib/acceso";

export const dynamic = "force-dynamic";

/** Quién está conectado. */
export async function GET(req: Request) {
  try {
    const u = await usuarioActual(req);
    return Response.json({ email: u.email, rol: u.rol, edificioId: u.edificioId, admin: u.uid === "env" ? "env" : "base" });
  } catch (e) {
    return respuestaError(e);
  }
}
