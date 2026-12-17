import { notFound } from "next/navigation";
import { datosRecibo } from "@/lib/recibos";
import { nombrePeriodo } from "@/lib/calculos";
import { fecha, pesos } from "@/lib/formato";
import { BotonImprimir } from "@/components/BotonImprimir";
import { LinkBoton } from "@/components/ui";

export default async function Recibo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await datosRecibo(id);
  if (!r) notFound();
  const fila = (l: string, v: string) => (
    <tr className="border-b border-slate-200"><td className="py-1.5">{l}</td><td className="py-1.5 text-right tabular-nums">{v}</td></tr>
  );
  return (
    <>
      <div className="no-print mb-4 flex justify-center gap-2">
        <BotonImprimir />
        <LinkBoton href={`/api/pdf/recibo/${id}`} target="_blank">Descargar PDF</LinkBoton>
        <LinkBoton href="/cobranzas">Volver a cobranzas</LinkBoton>
      </div>
      <article className="hoja mx-auto max-w-[210mm] border border-slate-300 bg-white p-8 text-[13px] shadow-sm">
        <header className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="text-xl font-bold uppercase">{r.config.nombreEdificio}</h1>
            <p className="text-xs text-slate-600">Administración: {r.config.administrador} — Cel: {r.config.telefonoAdmin}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">RECIBO DE PAGO</p>
            <p className="text-sm">Nº {String(r.numero).padStart(6, "0")}</p>
            <p className="text-sm">Fecha: {fecha(r.fecha)}</p>
          </div>
        </header>
        <p className="mt-4 leading-relaxed">
          Recibimos de <b>{r.inquilino || r.propietario}</b>{r.inquilino && <> (propietario: {r.propietario})</>}, unidad <b>{r.codigo}</b>, la suma de{" "}
          <b>{pesos(r.monto)}</b> en concepto de expensas del período <b>{nombrePeriodo(r.mes, r.anio)}</b>
          {r.medio && <>, abonado por {r.medio.toLowerCase()}</>}{r.comprobante && <> (comprobante {r.comprobante})</>}.
        </p>
        <table className="mt-4 w-full">
          <tbody>
            {fila("Expensas comunes", pesos(r.expensasComunes))}
            {r.adicionales > 0 && fila("Conceptos adicionales", pesos(r.adicionales))}
            {r.recargo > 0 && fila("Recargo por mora", pesos(r.recargo))}
            {r.saldoAFavor > 0 && fila("Saldo a favor aplicado", `- ${pesos(r.saldoAFavor)}`)}
            {fila("Total del período", pesos(r.total))}
          </tbody>
        </table>
        <div className="mt-3 flex items-center justify-between rounded bg-emerald-700 px-4 py-2.5 text-white">
          <span className="font-bold tracking-wider">IMPORTE RECIBIDO</span>
          <span className="text-xl font-bold tabular-nums">{pesos(r.monto)}</span>
        </div>
        <p className="mt-2 text-right text-sm">{r.saldoRestante > 0 ? <>Saldo pendiente del período: <b>{pesos(r.saldoRestante)}</b></> : <b>Período cancelado en su totalidad.</b>}</p>
        {r.observaciones && <p className="mt-3 text-xs text-slate-600">Obs.: {r.observaciones}</p>}
        <div className="mt-16 flex justify-end">
          <div className="w-64 border-t border-slate-500 pt-1 text-center text-xs">{r.config.administrador}<br />Administración</div>
        </div>
      </article>
    </>
  );
}
