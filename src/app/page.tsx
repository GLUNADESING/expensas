import Link from "next/link";
import { prisma } from "@/lib/db";
import { nombrePeriodo, sumar, aCentavos } from "@/lib/calculos";
import { fecha, pesos, porcentaje } from "@/lib/formato";
import { resumenLiquidacion, ultimaLiquidacion } from "@/lib/consultas";
import { Aviso, Estado, Kpi, LinkBoton, Titulo } from "@/components/ui";

export default async function Dashboard() {
  const [ult, unidades] = await Promise.all([ultimaLiquidacion(), prisma.unidad.findMany({ where: { activa: true } })]);
  const sumaPct = sumar(unidades.map((u) => Math.round(Number(u.porcentual) * 10000))) / 10000;

  if (!ult) {
    return (
      <>
        <Titulo>Dashboard</Titulo>
        <Aviso>Todavía no hay liquidaciones. <Link className="underline" href="/liquidaciones">Creá la primera</Link>.</Aviso>
      </>
    );
  }
  const r = await resumenLiquidacion(ult.id);
  const avance = r.totalLiquidado ? Math.round((r.recaudado / r.totalLiquidado) * 100) : 0;

  return (
    <>
      <Titulo
        sub={<>Liquidación actual: <b>{nombrePeriodo(ult.mes, ult.anio)}</b> · vence {fecha(ult.fechaVencimiento)} · <Estado estado={ult.estado} /></>}
        acciones={
          <>
            <LinkBoton href={`/liquidaciones/${ult.id}`}>Gastos del mes</LinkBoton>
            <LinkBoton href={`/cobranzas?liq=${ult.id}`}>Registrar pagos</LinkBoton>
            <LinkBoton href={`/api/pdf/liquidacion/${ult.id}`} target="_blank" variante="primario">PDF de todos los comprobantes</LinkBoton>
          </>
        }
      >
        Dashboard
      </Titulo>

      {Math.abs(sumaPct - 100) > 0.0001 && (
        <Aviso tono="alerta">
          La suma de porcentuales de las unidades activas es <b>{porcentaje(sumaPct)}</b> (debería ser 100%). Revisá{" "}
          <Link href="/unidades" className="underline">Unidades</Link>.
        </Aviso>
      )}
      {!ult.generadaAt && <Aviso tono="alerta">La liquidación todavía no fue generada: no hay montos por unidad.</Aviso>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi titulo="Total gastos a liquidar" valor={pesos(r.totalGastos)} detalle={`${r.liq.gastos.length} conceptos comunes`} />
        <Kpi titulo="Recaudado" valor={pesos(r.recaudado)} detalle={`${avance}% de ${pesos(r.totalLiquidado)}`} tono="ok" />
        <Kpi titulo="Pendiente de cobro" valor={pesos(r.pendiente)} detalle={`${r.cuotas.filter((c) => c.estado !== "PAGADO").length} unidades sin saldar`} tono="alerta" />
        <Kpi titulo="Unidades morosas" valor={String(r.morosas.length)} detalle={`de ${r.cuotas.length} unidades liquidadas`} tono={r.morosas.length ? "malo" : "ok"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Unidades morosas</h2>
          {r.morosas.length === 0 ? (
            <p className="text-sm text-slate-500">No hay unidades vencidas impagas.</p>
          ) : (
            <table className="tabla">
              <thead><tr><th>Unidad</th><th>Propietario</th><th className="num">Saldo + recargo</th></tr></thead>
              <tbody>
                {r.morosas.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.codigo}</td>
                    <td>{c.unidad.propietario}</td>
                    <td className="num text-red-700">{pesos(c.saldoConMora)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Estado por unidad</h2>
          <table className="tabla">
            <thead><tr><th>Unidad</th><th>Propietario</th><th>Inquilino</th><th className="num">Total</th><th className="num">Pagado</th><th>Estado</th></tr></thead>
            <tbody>
              {r.cuotas.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">{c.codigo}</td>
                  <td>{c.unidad.propietario}</td>
                  <td>{c.unidad.inquilino ?? "—"}{c.unidad.telefonoInquilino && <div className="text-xs text-slate-500">Tel. {c.unidad.telefonoInquilino}</div>}</td>
                  <td className="num">{pesos(c.totalC)}</td>
                  <td className={`num ${c.pagado > 0 ? "font-semibold text-emerald-700" : ""}`}>{pesos(c.pagado)}</td>
                  <td><Estado estado={c.vencida ? "VENCIDO" : c.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-slate-500">
            Total cobrado histórico: {pesos(sumar((await prisma.pago.findMany({ select: { monto: true } })).map((p) => aCentavos(p.monto))))}
          </p>
        </section>
      </div>
    </>
  );
}
