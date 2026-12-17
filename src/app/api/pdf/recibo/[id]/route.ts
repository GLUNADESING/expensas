import { datosRecibo } from "@/lib/recibos";
import { pdfRecibo, respuestaPdf } from "@/lib/pdf";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await datosRecibo(id);
  if (!r) return new Response("No encontrado", { status: 404 });
  const buf = await pdfRecibo(r);
  return respuestaPdf(buf, `recibo-${String(r.numero).padStart(6, "0")}.pdf`, new URL(req.url).searchParams.has("descargar"));
}
