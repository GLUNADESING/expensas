import "server-only";
import { prisma } from "./db";
import { aCentavos, calcularRecargo, sumar, codigoUnidad } from "./calculos";
import { obtenerConfig, ordenarUnidades } from "./servicios";

export function hoyUTC() {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
}

/** Resumen de una liquidación: cuotas con pagado, saldo, mora sugerida. */
export async function resumenLiquidacion(liquidacionId: string) {
  const config = await obtenerConfig();
  const liq = await prisma.liquidacion.findUniqueOrThrow({
    where: { id: liquidacionId },
    include: {
      gastos: { orderBy: { orden: "asc" } },
      cuotas: { include: { unidad: true, pagos: { orderBy: { fecha: "asc" } } } },
    },
  });
  const hoy = hoyUTC();
  const cuotas = ordenarUnidades(
    liq.cuotas.map((c) => ({ ...c, piso: c.unidad.piso, departamento: c.unidad.departamento })),
  ).map((c) => {
    const total = aCentavos(c.total);
    const pagado = sumar(c.pagos.map((p) => aCentavos(p.monto)));
    const base = aCentavos(c.expensasComunes) + aCentavos(c.adicionales);
    const vencida = c.estado !== "PAGADO" && hoy > liq.fechaVencimiento;
    const mora = vencida ? calcularRecargo(base, config.recargoMensualPct, liq.fechaVencimiento, hoy) : { meses: 0, recargo: 0 };
    const recargoActual = aCentavos(c.recargo);
    // Si está vencida, el recargo sugerido reemplaza al registrado (si es mayor)
    const recargoSugerido = Math.max(mora.recargo, recargoActual);
    const saldo = Math.max(0, total - pagado);
    const saldoConMora = c.estado === "PAGADO" ? 0 : Math.max(0, saldo + (recargoSugerido - recargoActual));
    return {
      ...c,
      codigo: codigoUnidad(c.unidad.piso, c.unidad.departamento),
      totalC: total,
      pagado,
      base,
      saldo,
      saldoConMora,
      vencida,
      mesesMora: mora.meses,
      recargoSugerido,
      recargoActual,
      saldoAFavorC: aCentavos(c.saldoAFavor),
    };
  });
  const totalGastos = sumar(liq.gastos.map((g) => aCentavos(g.monto)));
  return {
    config,
    liq,
    cuotas,
    totalGastos,
    totalLiquidado: sumar(cuotas.map((c) => c.totalC)),
    recaudado: sumar(cuotas.map((c) => c.pagado)),
    pendiente: sumar(cuotas.map((c) => c.saldo)),
    morosas: cuotas.filter((c) => c.vencida),
  };
}

export async function ultimaLiquidacion() {
  return prisma.liquidacion.findFirst({ orderBy: [{ anio: "desc" }, { mes: "desc" }] });
}
