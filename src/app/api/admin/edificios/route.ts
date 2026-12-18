import { prisma } from "@/lib/db";
import { respuestaError, soloAdmin } from "@/lib/acceso";
import { edificioNuevo, error400, textoCorto } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Lista de edificios con cuántas unidades, liquidaciones y accesos tiene cada uno. */
export async function GET(req: Request) {
  try {
    await soloAdmin(req);
    const eds = await prisma.edificio.findMany({
      orderBy: { nombreEdificio: "asc" },
      include: { _count: { select: { unidades: true, liquidaciones: true, usuarios: true } } },
    });
    return Response.json(
      eds.map((e) => ({
        id: e.id, nombre: e.nombreEdificio, direccion: e.direccion ?? "",
        unidades: e._count.unidades, liquidaciones: e._count.liquidaciones, accesos: e._count.usuarios,
      })),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return respuestaError(e);
  }
}

/** Alta de edificio: { nombre, direccion? } */
export async function POST(req: Request) {
  try {
    await soloAdmin(req);
    const b = (await req.json()) as { nombre?: unknown; direccion?: unknown };
    const nombre = textoCorto(b.nombre, "el nombre del edificio")!;
    const direccion = textoCorto(b.direccion, "la dirección", 200, false);
    const e = await prisma.edificio.create({ data: edificioNuevo(nombre, direccion) });
    return Response.json({ id: e.id }, { status: 201 });
  } catch (e) {
    return error400(e) ?? respuestaError(e);
  }
}
