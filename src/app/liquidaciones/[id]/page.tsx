import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { aCentavos, codigoUnidad, nombrePeriodo, sumar } from "@/lib/calculos";
import { fecha, fechaInput, pesos, porcentaje } from "@/lib/formato";
import { ordenarUnidades } from "@/lib/servicios";
import {
  actualizarConcepto, actualizarGasto, asignarGasto, actualizarLiquidacion, agregarConcepto, agregarGasto, cerrarLiquidacion,
  eliminarConcepto, eliminarGasto, eliminarLiquidacion, generarLiquidacion, reabrirLiquidacion,
} from "@/app/acciones";
import { Aviso, Estado, LinkBoton, Titulo } from "@/components/ui";
import { SelectorUnidades } from "@/components/SelectorUnidades";
import { BotonConfirmar } from "@/components/BotonConfirmar";

const montoTxt = (d: { toString(): string }) =>
  new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(d.toString()));

export default async function DetalleLiquidacion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const liq = await prisma.liquidacion.findUnique({
    where: { id },
    include: {
      gastos: { orderBy: { orden: "asc" }, include: { exclusiones: true } },
      conceptos: { orderBy: { orden: "asc" }, include: { asignaciones: { include: { unidad: true } } } },
      cuotas: { include: { unidad: true, pagos: true } },
    },
  });
  if (!liq) notFound();
  const unidades = ordenarUnidades(await prisma.unidad.findMany({ where: { activa: true } })).map((u) => ({
    id: u.id, piso: u.piso, codigo: codigoUnidad(u.piso, u.departamento),
  }));
  const editable = liq.estado === "BORRADOR";
  const totalGastos = sumar(liq.gastos.map((g) => aCentavos(g.monto)));
  const cuotas = ordenarUnidades(liq.cuotas.map((c) => ({ ...c, piso: c.unidad.piso, departamento: c.unidad.departamento })));
  const tienePagos = liq.cuotas.some((c) => c.pagos.length > 0);
  const totalLiquidado = sumar(cuotas.map((c) => aCentavos(c.total)));

  return (
    <>
      <Titulo
        sub={<><Estado estado={liq.estado} /> · Vence {fecha(liq.fechaVencimiento)}{liq.generadaAt && <> · Calculada {liq.generadaAt.toLocaleString("es-AR")}</>}</>}
        acciones={
          <>
            <LinkBoton href="/liquidaciones">Volver</LinkBoton>
            {liq.generadaAt && <LinkBoton href={`/cobranzas?liq=${liq.id}`}>Cobranzas</LinkBoton>}
            {liq.generadaAt && <LinkBoton href={`/liquidaciones/${liq.id}/imprimir`} target="_blank">Imprimir todos</LinkBoton>}
            {liq.generadaAt && <LinkBoton href={`/api/pdf/liquidacion/${liq.id}`} target="_blank">PDF todos</LinkBoton>}
            {editable && (
              <form action={generarLiquidacion}><input type="hidden" name="id" value={liq.id} />
                <button className="btn-primario">{liq.generadaAt ? "Recalcular" : "Generar liquidación"}</button>
              </form>
            )}
            {editable ? (
              <form action={cerrarLiquidacion}><input type="hidden" name="id" value={liq.id} />
                <BotonConfirmar mensaje="Se recalcula y se cierra la liquidación (no se podrán editar gastos). ¿Continuar?" className="btn-ok">Cerrar liquidación</BotonConfirmar>
              </form>
            ) : (
              <form action={reabrirLiquidacion}><input type="hidden" name="id" value={liq.id} />
                <button className="btn-secundario">Reabrir</button>
              </form>
            )}
          </>
        }
      >
        Liquidación {nombrePeriodo(liq.mes, liq.anio)}
      </Titulo>

      {error && <Aviso tono="error">{error}</Aviso>}
      {ok === "generada" && <Aviso tono="ok">Liquidación calculada para {cuotas.length} unidades.</Aviso>}
      {ok === "cerrada" && <Aviso tono="ok">Liquidación cerrada. Ya podés emitir los comprobantes.</Aviso>}
      {editable && liq.generadaAt && <Aviso>Los cambios en gastos y conceptos recalculan automáticamente los montos de cada unidad.</Aviso>}

      {/* ─── Gastos comunes ─── */}
      <section className="card mb-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Gastos comunes a liquidar <span className="text-xs font-normal text-slate-500">(cada unidad que lo paga, según su porcentual)</span></h2>
          <div className="text-sm">Total: <b className="tabular-nums">{pesos(totalGastos)}</b></div>
        </div>
        <table className="tabla">
          <thead><tr><th>Descripción</th><th className="num w-44">Monto</th>{editable && <th className="w-40"></th>}</tr></thead>
          <tbody>
            {liq.gastos.map((g, i) => {
              const excluidas = new Set(g.exclusiones.map((e) => e.unidadId));
              const pagan = unidades.filter((u) => !excluidas.has(u.id));
              const quienes = pagan.length === unidades.length ? "Todas las unidades" : `${pagan.length} de ${unidades.length}: ${pagan.map((u) => u.codigo).join(", ")}`;
              return (
              <tr key={g.id}>
                {editable ? (
                  <td colSpan={3} className="!p-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 text-right text-sm font-semibold text-slate-500 tabular-nums">{i + 1}</span>
                      <form action={actualizarGasto} className="flex flex-1 gap-2">
                        <input type="hidden" name="id" value={g.id} />
                        <input className="input flex-1" name="descripcion" defaultValue={g.descripcion} />
                        <input className="input !w-44 text-right" name="monto" defaultValue={montoTxt(g.monto)} />
                        <button className="btn-secundario">Guardar</button>
                      </form>
                      <form action={eliminarGasto}><input type="hidden" name="id" value={g.id} /><button className="btn-peligro" title="Eliminar">✕</button></form>
                    </div>
                    <details className="ml-8 mt-1 text-sm">
                      <summary className="cursor-pointer text-slate-600">Lo pagan: <b>{quienes}</b> <span className="text-marca-600">· elegir pisos o unidades</span></summary>
                      <form action={asignarGasto} className="mt-2 space-y-2 rounded-md border border-slate-200 p-2">
                        <input type="hidden" name="id" value={g.id} />
                        <SelectorUnidades unidades={unidades} seleccionadas={pagan.map((u) => u.id)} />
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-slate-500">Cada unidad tildada paga este gasto según su porcentual.</p>
                          <button className="btn-secundario">Guardar asignación</button>
                        </div>
                      </form>
                    </details>
                  </td>
                ) : (
                  <><td>{i + 1}. {g.descripcion}{excluidas.size > 0 && <div className="text-xs text-slate-500">Lo pagan: {quienes}</div>}</td><td className="num">{pesos(aCentavos(g.monto))}</td></>
                )}
              </tr>
              );
            })}
            {liq.gastos.length === 0 && <tr><td colSpan={3} className="text-slate-500">Sin gastos cargados.</td></tr>}
          </tbody>
          <tfoot><tr><td className="pt-2 text-right font-semibold">TOTAL GASTOS A LIQUIDAR</td><td className="num pt-2 font-bold">{pesos(totalGastos)}</td>{editable && <td />}</tr></tfoot>
        </table>
        {editable && (
          <form action={agregarGasto} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <input type="hidden" name="liquidacionId" value={liq.id} />
            <input className="input flex-1" name="descripcion" placeholder="Nuevo concepto (ej. Honorarios Administración)" required />
            <input className="input !w-44 text-right" name="monto" placeholder="$ 0,00" required />
            <button className="btn-primario">Agregar gasto</button>
          </form>
        )}
      </section>

      {/* ─── Conceptos adicionales ─── */}
      <section className="card mb-6">
        <h2 className="mb-1 font-semibold">Conceptos adicionales / particulares <span className="text-xs font-normal text-slate-500">(fuera del porcentual)</span></h2>
        <p className="mb-3 text-xs text-slate-500">Montos fijos que se suman solo a las unidades seleccionadas (ej. mantenimiento de ascensores para pisos altos).</p>
        <div className="space-y-3">
          {liq.conceptos.map((c) => {
            const asign = ordenarUnidades(c.asignaciones.map((a) => ({ ...a, piso: a.unidad.piso, departamento: a.unidad.departamento })));
            const total = sumar(asign.map((a) => aCentavos(a.monto)));
            return (
              <div key={c.id} className="rounded-md border border-slate-200 p-3">
                {editable ? (
                  <>
                    <form action={actualizarConcepto} className="space-y-2">
                      <input type="hidden" name="id" value={c.id} />
                      <div className="flex gap-2">
                        <input className="input flex-1 font-medium" name="descripcion" defaultValue={c.descripcion} />
                        <input className="input !w-40 text-right" name="monto" defaultValue={montoTxt(c.montoDefault)} title="Monto por unidad" />
                        <button className="btn-secundario">Guardar</button>
                      </div>
                      <SelectorUnidades
                        unidades={unidades.map((u) => {
                          const a = asign.find((x) => x.unidadId === u.id);
                          return { ...u, monto: a && a.monto.toString() !== c.montoDefault.toString() ? montoTxt(a.monto) : undefined };
                        })}
                        seleccionadas={asign.map((a) => a.unidadId)}
                        montosIndividuales
                      />
                      <p className="text-xs text-slate-500">Dejá el monto individual vacío para usar el monto general. Total del concepto: {pesos(total)}</p>
                    </form>
                    <form action={eliminarConcepto} className="mt-2"><input type="hidden" name="id" value={c.id} /><button className="btn-peligro !text-xs">Eliminar concepto</button></form>
                  </>
                ) : (
                  <div>
                    <div className="flex justify-between font-medium"><span>{c.descripcion}</span><span className="tabular-nums">{pesos(total)}</span></div>
                    <div className="mt-1 text-xs text-slate-600">{asign.map((a) => `${codigoUnidad(a.piso, a.departamento)}: ${pesos(aCentavos(a.monto))}`).join(" · ")}</div>
                  </div>
                )}
              </div>
            );
          })}
          {liq.conceptos.length === 0 && <p className="text-sm text-slate-500">Sin conceptos adicionales.</p>}
        </div>
        {editable && (
          <form action={agregarConcepto} className="mt-4 space-y-2 border-t border-slate-100 pt-3">
            <input type="hidden" name="liquidacionId" value={liq.id} />
            <div className="flex gap-2">
              <input className="input flex-1" name="descripcion" placeholder="Ej. MANTENIMIENTO ASCENSORES VIOBAL" required />
              <input className="input !w-40 text-right" name="monto" placeholder="Monto por unidad" required />
              <button className="btn-primario">Agregar concepto</button>
            </div>
            <SelectorUnidades unidades={unidades} />
          </form>
        )}
      </section>

      {/* ─── Resultado por unidad ─── */}
      <section className="card mb-6 overflow-x-auto">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Liquidación por unidad</h2>
          {liq.generadaAt && <div className="text-sm">Total liquidado: <b className="tabular-nums">{pesos(totalLiquidado)}</b></div>}
        </div>
        {!liq.generadaAt ? (
          <p className="text-sm text-slate-500">Todavía no se generó. Cargá los gastos y presioná <b>Generar liquidación</b>.</p>
        ) : (
          <table className="tabla">
            <thead><tr><th>Unidad</th><th>Propietario</th><th className="num">%</th><th className="num">Exp. comunes</th><th className="num">Adicionales</th><th className="num">Recargo</th><th className="num">Saldo a favor</th><th className="num">Total</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {cuotas.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold">{codigoUnidad(c.piso, c.departamento)}</td>
                  <td>{c.unidad.propietario}</td>
                  <td className="num">{porcentaje(c.porcentual)}</td>
                  <td className="num">{pesos(aCentavos(c.expensasComunes))}</td>
                  <td className="num">{pesos(aCentavos(c.adicionales))}</td>
                  <td className="num">{pesos(aCentavos(c.recargo))}</td>
                  <td className="num">{pesos(aCentavos(c.saldoAFavor))}</td>
                  <td className="num font-bold">{pesos(aCentavos(c.total))}</td>
                  <td><Estado estado={c.estado} /></td>
                  <td className="space-x-2 text-right whitespace-nowrap">
                    <Link className="text-marca-600 hover:underline" href={`/comprobantes/${c.id}`} target="_blank">Ver</Link>
                    <Link className="text-marca-600 hover:underline" href={`/api/pdf/cuota/${c.id}`} target="_blank">PDF</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <form action={actualizarLiquidacion} className="space-y-2">
          <input type="hidden" name="id" value={liq.id} />
          <h2 className="font-semibold">Datos del período</h2>
          <div><label className="label">Fecha de vencimiento</label><input className="input !w-48" type="date" name="fechaVencimiento" defaultValue={fechaInput(liq.fechaVencimiento)} /></div>
          <div><label className="label">Observaciones (se imprimen en el comprobante)</label><textarea className="input" name="observaciones" rows={2} defaultValue={liq.observaciones ?? ""} /></div>
          <button className="btn-secundario">Guardar</button>
        </form>
        {!tienePagos && (
          <form action={eliminarLiquidacion} className="self-end text-right">
            <input type="hidden" name="id" value={liq.id} />
            <BotonConfirmar mensaje="¿Eliminar esta liquidación y todos sus gastos?">Eliminar liquidación</BotonConfirmar>
          </form>
        )}
      </section>
    </>
  );
}
