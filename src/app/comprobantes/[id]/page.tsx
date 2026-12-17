import { notFound } from "next/navigation";
import { datosComprobantes } from "@/lib/servicios";
import { prisma } from "@/lib/db";
import { Comprobante } from "@/components/Comprobante";
import { BotonImprimir } from "@/components/BotonImprimir";
import { LinkBoton } from "@/components/ui";

export default async function VerComprobante({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { config, cuotas } = await datosComprobantes({ id });
  if (!cuotas[0]) notFound();
  const cuota = await prisma.cuota.findUniqueOrThrow({ where: { id }, include: { liquidacion: true } });
  return (
    <>
      <div className="no-print mb-4 flex justify-center gap-2">
        <BotonImprimir />
        <LinkBoton href={`/api/pdf/cuota/${id}`} target="_blank">Descargar PDF</LinkBoton>
        <LinkBoton href={`/liquidaciones/${cuota.liquidacionId}`}>Volver a la liquidación</LinkBoton>
      </div>
      <Comprobante c={cuotas[0]} config={config} observaciones={cuota.liquidacion.observaciones} />
    </>
  );
}
