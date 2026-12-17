import { Conflicto, guardarEstado, leerEstado, type Estado } from "@/lib/estado";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await leerEstado();
  if (!r) return Response.json({ error: "La base no tiene la configuración del edificio." }, { status: 404 });
  return Response.json(r, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  try {
    const { estado, revision } = (await req.json()) as { estado: Estado; revision: number };
    if (!estado || !Number.isInteger(revision)) return Response.json({ error: "Datos inválidos" }, { status: 400 });
    const nueva = await guardarEstado(estado, revision);
    return Response.json({ revision: nueva });
  } catch (e) {
    if (e instanceof Conflicto) return Response.json({ error: e.message, code: "conflict" }, { status: 409 });
    console.error(e);
    return Response.json({ error: e instanceof Error ? e.message : "Error al guardar" }, { status: 500 });
  }
}
