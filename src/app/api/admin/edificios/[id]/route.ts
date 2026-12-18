import { prisma } from "@/lib/db";
import { respuestaError, soloAdmin } from "@/lib/acceso";

export const dynamic = "force-dynamic";

/**
 * Baja de edificio. Solo si no tiene liquidaciones (para no perder historia por error);
 * se borran con él sus unidades y sus accesos.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await soloAdmin(req);
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return Response.json({ error: "Edificio inválido" }, { status: 400 });
    const e = await prisma.edificio.findUnique({ where: { id }, include: { _count: { select: { liquidaciones: true } } } });
    if (!e) return Response.json({ error: "Ese edificio no existe." }, { status: 404 });
    if (e._count.liquidaciones > 0) {
      return Response.json(
        { error: `No se puede borrar: tiene ${e._count.liquidaciones} liquidación(es). Borralas primero desde el edificio.` },
        { status: 409 },
      );
    }
    await prisma.edificio.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (e) {
    return respuestaError(e);
  }
}
