import { edificioDelPedido, respuestaError, usuarioActual } from "@/lib/acceso";
import { Conflicto, DatosAjenos, guardarEstado, leerEstado, type Estado } from "@/lib/estado";

export const dynamic = "force-dynamic";

/** Estado completo del edificio: el del usuario, o ?edificio=ID para un administrador. */
export async function GET(req: Request) {
  try {
    const u = await usuarioActual(req);
    const edificioId = await edificioDelPedido(req, u);
    const r = await leerEstado(edificioId);
    if (!r) return Response.json({ error: "El edificio no existe." }, { status: 404 });
    return Response.json(
      { ...r, edificioId, sesion: { email: u.email, rol: u.rol } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return respuestaError(e);
  }
}

export async function PUT(req: Request) {
  try {
    const u = await usuarioActual(req);
    const edificioId = await edificioDelPedido(req, u);
    const { estado, revision } = (await req.json()) as { estado: Estado; revision: number };
    if (!estado || !Number.isInteger(revision)) return Response.json({ error: "Datos inválidos" }, { status: 400 });
    const nueva = await guardarEstado(edificioId, estado, revision);
    return Response.json({ revision: nueva });
  } catch (e) {
    if (e instanceof Conflicto) return Response.json({ error: e.message, code: "conflict" }, { status: 409 });
    if (e instanceof DatosAjenos) return Response.json({ error: e.message }, { status: 403 });
    return respuestaError(e);
  }
}
