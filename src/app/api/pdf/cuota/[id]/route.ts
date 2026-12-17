import { prisma } from "@/lib/db";
import { datosComprobantes } from "@/lib/servicios";
import { pdfComprobantes, respuestaPdf } from "@/lib/pdf";
import { MESES, nombreArchivo } from "@/lib/calculos";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { config, cuotas } = await datosComprobantes({ id });
  if (!cuotas[0]) return new Response("No encontrado", { status: 404 });
  const liq = await prisma.liquidacion.findFirstOrThrow({ where: { cuotas: { some: { id } } } });
  const c = cuotas[0];
  const nombre = nombreArchivo("Expensas", `${MESES[c.mes - 1]} ${c.anio}`, `UF ${c.codigo}`, c.inquilino || c.propietario);
  const buf = await pdfComprobantes(cuotas, config, liq.observaciones);
  return respuestaPdf(buf, nombre, new URL(req.url).searchParams.has("descargar"));
}
