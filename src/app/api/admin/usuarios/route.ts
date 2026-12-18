import { prisma } from "@/lib/db";
import { respuestaError, soloAdmin } from "@/lib/acceso";
import { hashClave, normalizarEmail, problemaClave } from "@/lib/claves";
import { error400, textoCorto } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Accesos (nunca se devuelve la contraseña ni su hash). */
export async function GET(req: Request) {
  try {
    const yo = await soloAdmin(req);
    const us = await prisma.usuario.findMany({
      orderBy: [{ rol: "asc" }, { email: "asc" }],
      include: { edificio: { select: { nombreEdificio: true } } },
    });
    return Response.json(
      us.map((u) => ({
        id: u.id, email: u.email, nombre: u.nombre ?? "", rol: u.rol, edificioId: u.edificioId,
        edificio: u.edificio?.nombreEdificio ?? null, activo: u.activo,
        ultimoAcceso: u.ultimoAcceso?.toISOString() ?? null, yo: u.id === yo.uid,
      })),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return respuestaError(e);
  }
}

/** Alta de acceso: { email, clave, nombre?, rol: "ADMIN" | "EDIFICIO", edificioId? } */
export async function POST(req: Request) {
  try {
    await soloAdmin(req);
    const b = (await req.json()) as Record<string, unknown>;
    const email = normalizarEmail(b.email);
    if (!email) throw new Error("El email no es válido.");
    const prob = problemaClave(b.clave);
    if (prob) throw new Error(prob);
    const rol = b.rol === "ADMIN" ? "ADMIN" : "EDIFICIO";
    let edificioId: number | null = null;
    if (rol === "EDIFICIO") {
      edificioId = Number(b.edificioId);
      if (!Number.isInteger(edificioId) || !(await prisma.edificio.findUnique({ where: { id: edificioId }, select: { id: true } }))) {
        throw new Error("Falta elegir el edificio.");
      }
    }
    if (await prisma.usuario.findUnique({ where: { email }, select: { id: true } })) {
      throw new Error("Ya existe un acceso con ese email.");
    }
    const u = await prisma.usuario.create({
      data: {
        email, nombre: textoCorto(b.nombre, "el nombre", 120, false), rol, edificioId,
        claveHash: await hashClave(b.clave as string),
      },
    });
    return Response.json({ id: u.id }, { status: 201 });
  } catch (e) {
    return error400(e) ?? respuestaError(e);
  }
}
