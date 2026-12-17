import { nombrePeriodo } from "@/lib/calculos";
import { fecha, pesos, porcentaje } from "@/lib/formato";
import type { ConfigEdificio, DatosComprobante } from "@/lib/servicios";

export function Comprobante({ c, config, observaciones }: { c: DatosComprobante; config: ConfigEdificio; observaciones?: string | null }) {
  return (
    <article className="hoja relative mx-auto mb-8 max-w-[210mm] border border-slate-300 bg-white p-8 text-[13px] text-slate-900 shadow-sm">
      {c.estado === "PAGADO" && (
        <div className="absolute top-5 right-6 rotate-[-10deg] rounded border-4 border-emerald-600 px-3 py-0.5 text-xl font-black tracking-widest text-emerald-600 opacity-70">PAGADO</div>
      )}
      <header className="border-b-2 border-slate-900 pb-3 text-center">
        <h1 className="text-xl font-bold tracking-wide uppercase">{config.nombreEdificio}</h1>
        {config.direccion && <p className="text-xs text-slate-600">{config.direccion}</p>}
        <p className="mt-1 text-sm font-semibold">LIQUIDACIÓN DE EXPENSAS — {nombrePeriodo(c.mes, c.anio).toUpperCase()}</p>
      </header>

      <section className="mt-4 grid grid-cols-[auto_1fr_auto] gap-x-6 gap-y-1 rounded border border-slate-300 bg-slate-50 p-3">
        <div className="row-span-2 flex flex-col items-center justify-center border-r border-slate-300 pr-6">
          <span className="text-[10px] tracking-wider text-slate-500 uppercase">Unidad</span>
          <span className="text-2xl font-bold">{c.codigo}</span>
        </div>
        <div><span className="text-slate-500">Propietario/s: </span><b>{c.propietario}</b></div>
        <div className="text-right"><span className="text-slate-500">Porcentual: </span><b>{porcentaje(c.porcentual)}</b></div>
        <div><span className="text-slate-500">Inquilino: </span>{c.inquilino || "—"}</div>
        <div className="text-right"><span className="text-slate-500">Vencimiento: </span><b>{fecha(c.vencimiento)}</b></div>
      </section>

      <section className="mt-4">
        <table className="w-full">
          <tbody>
            <tr className="border-b border-slate-200">
              <td className="py-1.5">Expensas comunes del mes <span className="text-xs text-slate-500">({porcentaje(c.porcentual)} s/ {pesos(c.totalGastos)})</span></td>
              <td className="py-1.5 text-right tabular-nums">{pesos(c.expensasComunes)}</td>
            </tr>
            {c.adicionales.map((a, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-1.5">{a.descripcion}</td>
                <td className="py-1.5 text-right tabular-nums">{pesos(a.monto)}</td>
              </tr>
            ))}
            {c.recargo > 0 && (
              <tr className="border-b border-slate-200"><td className="py-1.5">Recargo por mora</td><td className="py-1.5 text-right tabular-nums">{pesos(c.recargo)}</td></tr>
            )}
            {c.saldoAFavor > 0 && (
              <tr className="border-b border-slate-200"><td className="py-1.5">Saldo a favor (período anterior)</td><td className="py-1.5 text-right tabular-nums">- {pesos(c.saldoAFavor)}</td></tr>
            )}
          </tbody>
        </table>
        <div className="mt-2 flex items-center justify-between rounded bg-slate-900 px-4 py-2.5 text-white">
          <span className="text-sm font-bold tracking-wider">TOTAL A PAGAR</span>
          <span className="text-xl font-bold tabular-nums">{pesos(c.total)}</span>
        </div>
        {c.pagado > 0 && (
          <p className="mt-1 text-right text-xs text-slate-600">Pagado: {pesos(c.pagado)} · Saldo: {pesos(Math.max(0, c.total - c.pagado))}</p>
        )}
      </section>

      <section className="mt-5">
        <h2 className="mb-1 border-b border-slate-400 text-xs font-bold tracking-wider uppercase">Gastos efectuados en el mes</h2>
        <table className="w-full">
          <tbody>
            {c.gastos.map((g, i) => (
              <tr key={i} className="border-b border-dotted border-slate-300">
                <td className="py-1">{g.descripcion}</td>
                <td className="py-1 text-right tabular-nums">{pesos(g.monto)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="pt-2 font-bold">TOTAL GASTOS A LIQUIDAR</td><td className="pt-2 text-right font-bold tabular-nums">{pesos(c.totalGastos)}</td></tr>
          </tfoot>
        </table>
      </section>

      {observaciones && <p className="mt-4 rounded border border-slate-200 p-2 text-xs">{observaciones}</p>}

      <footer className="mt-6 space-y-2 border-t-2 border-slate-900 pt-3 text-xs">
        <p className="font-semibold">{config.leyenda}</p>
        <p>Administrador: <b>{config.administrador}</b> — Cel: {config.telefonoAdmin}</p>
        <p className="rounded bg-slate-100 p-2">
          <b>Datos para transferencia:</b> {config.banco} — Nº CUENTA {config.numeroCuenta} — CBU {config.cbu} — ALIAS: <b>{config.alias}</b>
        </p>
      </footer>
    </article>
  );
}
