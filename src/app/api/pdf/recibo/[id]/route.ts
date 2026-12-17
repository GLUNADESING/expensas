import { datosRecibo } from "@/lib/recibos";
import { pdfRecibo, respuestaPdf } from "@/lib/pdf";
import { MESES, nombreArchivo } from "@/lib/calculos";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await datosRecibo(id);
  if (!r) return new Response("No encontrado", { status: 404 });
  const buf = await pdfRecibo(r);
  const nombre = nombreArchivo(`Recibo ${String(r.numero).padStart(6, "0")}`, `${MESES[r.mes - 1]} ${r.anio}`, `UF ${r.codigo}`, r.inquilino || r.propietario);
  return respuestaPdf(buf, nombre, new URL(req.url).searchParams.has("descargar"));
}
