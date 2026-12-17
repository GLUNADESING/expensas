import Link from "next/link";
import { prisma } from "@/lib/db";
import { aCentavos, nombrePeriodo } from "@/lib/calculos";
import { fecha, fechaInput, pesos } from "@/lib/formato";
import { hoyUTC, resumenLiquidacion, ultimaLiquidacion } from "@/lib/consultas";
import { ajustarCuota, eliminarPago } from "@/app/acciones";
import { Aviso, Estado, Kpi, Titulo } from "@/components/ui";
import { FormPago } from "@/components/FormPago";
import { BotonConfirmar } from "@/components/BotonConfirmar";

export default async function Cobranzas({ searchParams }: { searchParams: Promise<{ liq?: string; error?: string; u?: string }> }) {
  const { liq: liqId, error, u } = await searchParams;
  const liqs = await prisma.liquidacion.findMany({ where: { NOT: { generadaAt: null } }, orderBy: [{ anio: "desc" }, { mes: "desc" }] });
  const actual = liqId ?? liqs[0]?.id ?? (await ultimaLiquidacion())?.id;
  if (!actual) return (<><Titulo>Cobranzas</Titulo><Aviso>No hay liquidaciones generadas.</Aviso></>);
  const r = await resumenLiquidacion(actual);
  const volver = `/cobranzas?liq=${actual}`;
  const hoy = fechaInput(hoyUTC());

  return (
    <>
      <Titulo
        sub={<>Vencimiento {fecha(r.liq.fechaVencimiento)} · recargo {Number(r.config.recargoMensualPct)}% mensual</>}
        acciones={
          <form className="flex gap-2">
            <select name="liq" defaultValue={actual} className="input">
              {liqs.map((l) => <option key={l.id} value={l.id}>{nombrePeriodo(l.mes, l.anio)}</option>)}
            </select>
            <button className="btn-secundario">Ver</button>
          </form>
        }
      >
        Cobranzas · {nombrePeriodo(r.liq.mes, r.liq.anio)}
      </Titulo>
      {error && <Aviso tono="error">{error}</Aviso>}
      {!r.liq.generadaAt && <Aviso tono="alerta">Esta liquidación aún no fue generada.</Aviso>}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi titulo="Total liquidado" valor={pesos(r.totalLiquidado)} />
        <Kpi titulo="Recaudado" valor={pesos(r.recaudado)} tono="ok" />
        <Kpi titulo="Pendiente" valor={pesos(r.pendiente)} tono="alerta" />
        <Kpi titulo="Morosas" valor={String(r.morosas.length)} tono={r.morosas.length ? "malo" : "ok"} detalle={r.morosas.length ? `Con mora: ${pesos(r.morosas.reduce((a, c) => a + c.saldoConMora, 0))}` : undefined} />
      </div>

      <section className="card overflow-x-auto p-0">
        <table className="tabla">
          <thead>
            <tr><th>Unidad</th><th>Propietario</th><th className="num">Total</th><th className="num">Pagado</th><th className="num">Saldo</th><th className="num">Mora sugerida</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {r.cuotas.map((c) => {
              const abierto = u === c.id;
              return [
                <tr key={c.id} className={abierto ? "bg-marca-50" : ""}>
                  <td className="font-semibold">{c.codigo}</td>
                  <td>{c.unidad.propietario}{c.unidad.inquilino && <div className="text-xs text-slate-500">Inq.: {c.unidad.inquilino}{c.unidad.telefonoInquilino && <> · Tel. {c.unidad.telefonoInquilino}</>}</div>}</td>
                  <td className="num">{pesos(c.totalC)}</td>
                  <td className={`num ${c.pagado > 0 ? "font-semibold text-emerald-700" : ""}`}>{pesos(c.pagado)}</td>
                  <td className="num font-semibold">{pesos(c.saldo)}</td>
                  <td className="num text-red-700">{c.vencida && c.recargoSugerido > c.recargoActual ? `+ ${pesos(c.recargoSugerido - c.recargoActual)} (${c.mesesMora} m)` : "—"}</td>
                  <td><Estado estado={c.vencida ? "VENCIDO" : c.estado} /></td>
                  <td className="space-x-3 text-right whitespace-nowrap">
                    <Link className="text-marca-600 hover:underline" href={abierto ? volver : `${volver}&u=${c.id}#u-${c.id}`}>{abierto ? "Cerrar" : c.estado === "PAGADO" ? "Detalle" : "Registrar pago"}</Link>
                    <Link className="text-marca-600 hover:underline" href={`/comprobantes/${c.id}`} target="_blank">Comprobante</Link>
                  </td>
                </tr>,
                abierto && (
                  <tr key={`${c.id}-det`} id={`u-${c.id}`} className="bg-marca-50">
                    <td colSpan={8} className="space-y-3 !py-3">
                      {c.estado !== "PAGADO" && (
                        <FormPago
                          cuotaId={c.id} volver={volver} vencimiento={fechaInput(r.liq.fechaVencimiento)} base={c.base}
                          recargoActual={c.recargoActual} saldoAFavor={c.saldoAFavorC} pagado={c.pagado}
                          recargoPct={Number(r.config.recargoMensualPct).toString()} hoy={hoy}
                        />
                      )}
                      {c.pagos.length > 0 && (
                        <table className="tabla rounded border border-slate-200 bg-white">
                          <thead><tr><th>Recibo</th><th>Fecha</th><th className="num">Monto</th><th>Medio</th><th>Comprobante</th><th>Obs.</th><th></th></tr></thead>
                          <tbody>
                            {c.pagos.map((p) => (
                              <tr key={p.id}>
                                <td>Nº {String(p.numero).padStart(6, "0")}</td>
                                <td>{fecha(p.fecha)}</td>
                                <td className="num">{pesos(aCentavos(p.monto))}</td>
                                <td>{p.medio ?? "—"}</td>
                                <td>{p.comprobante ?? "—"}</td>
                                <td>{p.observaciones ?? ""}</td>
                                <td className="space-x-2 text-right whitespace-nowrap">
                                  <Link className="text-marca-600 hover:underline" href={`/recibos/${p.id}`} target="_blank">Recibo</Link>
                                  <Link className="text-marca-600 hover:underline" href={`/api/pdf/recibo/${p.id}`} target="_blank">PDF</Link>
                                  <form action={eliminarPago} className="inline">
                                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="volver" value={`${volver}&u=${c.id}`} />
                                    <BotonConfirmar mensaje="¿Anular este pago?" className="text-red-600 hover:underline cursor-pointer">Anular</BotonConfirmar>
                                  </form>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      <form action={ajustarCuota} className="flex flex-wrap items-end gap-2 text-sm">
                        <input type="hidden" name="id" value={c.id} /><input type="hidden" name="volver" value={`${volver}&u=${c.id}`} />
                        <span className="pb-2 text-xs text-slate-500">Ajuste manual:</span>
                        <div><label className="label">Recargo</label><input className="input !w-32 text-right" name="recargo" defaultValue={(c.recargoActual / 100).toFixed(2).replace(".", ",")} /></div>
                        <div><label className="label">Saldo a favor</label><input className="input !w-32 text-right" name="saldoAFavor" defaultValue={(c.saldoAFavorC / 100).toFixed(2).replace(".", ",")} /></div>
                        <button className="btn-secundario">Guardar ajuste</button>
                      </form>
                    </td>
                  </tr>
                ),
              ];
            })}
            {r.cuotas.length === 0 && <tr><td colSpan={8} className="text-slate-500">Sin cuotas.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
