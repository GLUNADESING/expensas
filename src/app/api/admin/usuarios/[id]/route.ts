import { prisma } from "@/lib/db";
import { respuestaError, soloAdmin } from "@/lib/acceso";
import { hashClave, normalizarEmail, problemaClave } from "@/lib/claves";
import { error400, textoCorto } from "@/lib/admin";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Cambios en un acceso: { email?, nombre?, clave?, activo?, rol?, edificioId? }.
 * Cambiar la contraseña, desactivarlo, o cambiarle el rol o el edificio cierra sus sesiones abiertas.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const yo = await soloAdmin(req);
    const id = (await params).id;
    const u = await prisma.usuario.findUnique({ where: { id } });
    if (!u) return Response.json({ error: "Ese acceso no existe." }, { status: 404 });
    const b = (await req.json()) as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    let cerrarSesiones = false;

    if (b.email !== undefined) {
      const email = normalizarEmail(b.email);
      if (!email) throw new Error("El email no es válido.");
      if (email !== u.email && (await prisma.usuario.findUnique({ where: { email }, select: { id: true } }))) {
        throw new Error("Ya existe un acceso con ese email.");
      }
      data.email = email;
    }
    if (b.nombre !== undefined) data.nombre = textoCorto(b.nombre, "el nombre", 120, false);
    if (b.clave !== undefined) {
      const prob = problemaClave(b.clave);
      if (prob) throw new Error(prob);
      data.claveHash = await hashClave(b.clave as string);
      cerrarSesiones = true;
    }
    if (b.activo !== undefined) {
      if (id === yo.uid && b.activo === false) throw new Error("No podés desactivar tu propio acceso.");
      data.activo = !!b.activo;
      cerrarSesiones ||= !b.activo;
    }
    const rol = b.rol === undefined ? u.rol : b.rol === "ADMIN" ? "ADMIN" : "EDIFICIO";
    if (id === yo.uid && rol !== "ADMIN") throw new Error("No podés quitarte el rol de administrador.");
    let edificioId = u.edificioId;
    if (b.edificioId !== undefined) edificioId = b.edificioId == null ? null : Number(b.edificioId);
    if (rol === "ADMIN") edificioId = null;
    else if (!Number.isInteger(edificioId) || !(await prisma.edificio.findUnique({ where: { id: edificioId! }, select: { id: true } }))) {
      throw new Error("Falta elegir el edificio.");
    }
    if (rol !== u.rol || edificioId !== u.edificioId) cerrarSesiones = true;
    data.rol = rol;
    data.edificioId = edificioId;
    if (cerrarSesiones) data.version = { increment: 1 };

    await prisma.usuario.update({ where: { id }, data });
    return new Response(null, { status: 204 });
  } catch (e) {
    return error400(e) ?? respuestaError(e);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const yo = await soloAdmin(req);
    const id = (await params).id;
    if (id === yo.uid) return Response.json({ error: "No podés borrar tu propio acceso." }, { status: 400 });
    const r = await prisma.usuario.deleteMany({ where: { id } });
    if (!r.count) return Response.json({ error: "Ese acceso no existe." }, { status: 404 });
    return new Response(null, { status: 204 });
  } catch (e) {
    return respuestaError(e);
  }
}
