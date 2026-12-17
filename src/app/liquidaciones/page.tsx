import Link from "next/link";
import { prisma } from "@/lib/db";
import { MESES, aCentavos, nombrePeriodo, sumar } from "@/lib/calculos";
import { fecha, pesos } from "@/lib/formato";
import { nuevaLiquidacion } from "@/app/acciones";
import { Aviso, Estado, Titulo } from "@/components/ui";

export default async function Liquidaciones({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const liqs = await prisma.liquidacion.findMany({
    orderBy: [{ anio: "desc" }, { mes: "desc" }],
    include: { gastos: true, cuotas: { include: { pagos: true } } },
  });
  const ult = liqs[0];
  const sig = ult ? (ult.mes === 12 ? { mes: 1, anio: ult.anio + 1 } : { mes: ult.mes + 1, anio: ult.anio }) : { mes: new Date().getMonth() + 1, anio: new Date().getFullYear() };

  return (
    <>
      <Titulo sub="Un período por mes: gastos comunes, conceptos adicionales y cálculo por unidad">Liquidaciones</Titulo>
      {error && <Aviso tono="error">{error}</Aviso>}
      <form action={nuevaLiquidacion} className="card mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Mes</label>
          <select name="mes" defaultValue={sig.mes} className="input">
            {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Año</label>
          <input name="anio" type="number" defaultValue={sig.anio} className="input !w-28" />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="duplicar" defaultChecked={!!ult} />
          Duplicar gastos y conceptos del mes anterior (avanza cupones y períodos)
        </label>
        <button className="btn-primario">Crear liquidación</button>
      </form>

      <section className="card overflow-x-auto p-0">
        <table className="tabla">
          <thead>
            <tr><th>Período</th><th>Vencimiento</th><th className="num">Total gastos</th><th className="num">Total liquidado</th><th className="num">Cobrado</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {liqs.length === 0 && <tr><td colSpan={7} className="text-slate-500">Sin liquidaciones.</td></tr>}
            {liqs.map((l) => (
              <tr key={l.id}>
                <td className="font-semibold">{nombrePeriodo(l.mes, l.anio)}</td>
                <td>{fecha(l.fechaVencimiento)}</td>
                <td className="num">{pesos(sumar(l.gastos.map((g) => aCentavos(g.monto))))}</td>
                <td className="num">{l.generadaAt ? pesos(sumar(l.cuotas.map((c) => aCentavos(c.total)))) : "—"}</td>
                <td className="num">{pesos(sumar(l.cuotas.flatMap((c) => c.pagos.map((p) => aCentavos(p.monto)))))}</td>
                <td><Estado estado={l.estado} /></td>
                <td className="space-x-3 text-right whitespace-nowrap">
                  <Link className="text-marca-600 hover:underline" href={`/liquidaciones/${l.id}`}>Abrir</Link>
                  <Link className="text-marca-600 hover:underline" href={`/cobranzas?liq=${l.id}`}>Cobranzas</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
