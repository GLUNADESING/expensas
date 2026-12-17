import { prisma } from "@/lib/db";
import { datosComprobantes } from "@/lib/servicios";
import { pdfComprobantes, respuestaPdf } from "@/lib/pdf";
import { MESES, nombreArchivo } from "@/lib/calculos";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const liq = await prisma.liquidacion.findUnique({ where: { id } });
  if (!liq) return new Response("No encontrado", { status: 404 });
  const { config, cuotas } = await datosComprobantes({ liquidacionId: id });
  if (cuotas.length === 0) return new Response("La liquidación no tiene cuotas generadas", { status: 400 });
  const buf = await pdfComprobantes(cuotas, config, liq.observaciones);
  const nombre = nombreArchivo("Expensas", `${MESES[liq.mes - 1]} ${liq.anio}`, "Todas las unidades");
  return respuestaPdf(buf, nombre, new URL(req.url).searchParams.has("descargar"));
}
