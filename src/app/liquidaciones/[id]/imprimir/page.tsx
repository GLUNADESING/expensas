import { prisma } from "@/lib/db";
import { datosComprobantes } from "@/lib/servicios";
import { Comprobante } from "@/components/Comprobante";
import { BotonImprimir } from "@/components/BotonImprimir";
import { LinkBoton } from "@/components/ui";

export default async function ImprimirTodos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const liq = await prisma.liquidacion.findUniqueOrThrow({ where: { id } });
  const { config, cuotas } = await datosComprobantes({ liquidacionId: id });
  return (
    <>
      <div className="no-print mb-4 flex justify-center gap-2">
        <BotonImprimir />
        <LinkBoton href={`/api/pdf/liquidacion/${id}`} target="_blank">Descargar PDF</LinkBoton>
        <LinkBoton href={`/liquidaciones/${id}`}>Volver</LinkBoton>
      </div>
      {cuotas.map((c) => <Comprobante key={c.id} c={c} config={config} observaciones={liq.observaciones} />)}
      {cuotas.length === 0 && <p className="text-center text-slate-500">La liquidación no tiene cuotas generadas.</p>}
    </>
  );
}
