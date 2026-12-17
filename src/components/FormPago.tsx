"use client";
import { useMemo, useState } from "react";
import { calcularRecargo, centavosADecimal } from "@/lib/calculos";
import { pesos } from "@/lib/formato";
import { registrarPago } from "@/app/acciones";

type Props = {
  cuotaId: string;
  volver: string;
  vencimiento: string; // ISO yyyy-mm-dd
  base: number; // centavos: comunes + adicionales
  recargoActual: number;
  saldoAFavor: number;
  pagado: number;
  recargoPct: string;
  hoy: string; // yyyy-mm-dd
};

const aInput = (c: number) => centavosADecimal(c).replace(".", ",");

/** Formulario de pago con cálculo automático del recargo según la fecha de pago. */
export function FormPago(p: Props) {
  const [fecha, setFecha] = useState(p.hoy);
  const sugerido = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { meses: 0, recargo: 0 };
    return calcularRecargo(p.base, p.recargoPct, new Date(`${p.vencimiento}T00:00:00Z`), new Date(`${fecha}T00:00:00Z`));
  }, [fecha, p.base, p.recargoPct, p.vencimiento]);
  const recargoInicial = Math.max(sugerido.recargo, p.recargoActual);
  const [aplicar, setAplicar] = useState(true);
  const recargo = aplicar ? recargoInicial : p.recargoActual;
  const saldo = Math.max(0, p.base + recargo - p.saldoAFavor - p.pagado);

  return (
    <form action={registrarPago} className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm md:grid-cols-6">
      <input type="hidden" name="cuotaId" value={p.cuotaId} />
      <input type="hidden" name="volver" value={p.volver} />
      <input type="hidden" name="recargo" value={aInput(recargo)} />
      <div>
        <label className="label">Fecha de pago</label>
        <input className="input" type="date" name="fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
      </div>
      <div>
        <label className="label">Monto pagado</label>
        <input key={`${fecha}-${aplicar}`} className="input text-right" name="monto" defaultValue={aInput(saldo)} required />
      </div>
      <div>
        <label className="label">Medio</label>
        <select className="input" name="medio" defaultValue="Transferencia">
          <option>Transferencia</option><option>Efectivo</option><option>Depósito</option><option>Cheque</option><option>Otro</option>
        </select>
      </div>
      <div><label className="label">Nº comprobante</label><input className="input" name="comprobante" /></div>
      <div className="col-span-2"><label className="label">Observaciones</label><input className="input" name="observaciones" /></div>
      <div className="col-span-2 flex items-center gap-2 md:col-span-4">
        {sugerido.meses > 0 ? (
          <label className="flex items-center gap-2 text-amber-800">
            <input type="checkbox" checked={aplicar} onChange={(e) => setAplicar(e.target.checked)} />
            Aplicar recargo por mora: {sugerido.meses} {sugerido.meses === 1 ? "mes" : "meses"} × {p.recargoPct}% = <b>{pesos(recargoInicial)}</b>
          </label>
        ) : (
          <span className="text-emerald-700">Pago en término: sin recargo.</span>
        )}
      </div>
      <div className="col-span-2 flex items-end justify-end"><button className="btn-ok">Registrar pago</button></div>
    </form>
  );
}
