import "server-only";
import { prisma } from "./db";
import { aCentavos, codigoUnidad, sumar } from "./calculos";
import { obtenerConfig } from "./servicios";

export async function datosRecibo(pagoId: string) {
  const [config, pago] = await Promise.all([
    obtenerConfig(),
    prisma.pago.findUnique({
      where: { id: pagoId },
      include: { cuota: { include: { unidad: true, liquidacion: true, pagos: true } } },
    }),
  ]);
  if (!pago) return null;
  const c = pago.cuota;
  const pagadoHasta = sumar(c.pagos.filter((p) => p.numero <= pago.numero).map((p) => aCentavos(p.monto)));
  return {
    config,
    numero: pago.numero,
    fecha: pago.fecha,
    monto: aCentavos(pago.monto),
    medio: pago.medio,
    comprobante: pago.comprobante,
    observaciones: pago.observaciones,
    codigo: codigoUnidad(c.unidad.piso, c.unidad.departamento),
    propietario: c.unidad.propietario,
    inquilino: c.unidad.inquilino,
    telefonoInquilino: c.unidad.telefonoInquilino,
    mes: c.liquidacion.mes,
    anio: c.liquidacion.anio,
    expensasComunes: aCentavos(c.expensasComunes),
    adicionales: aCentavos(c.adicionales),
    recargo: aCentavos(c.recargo),
    saldoAFavor: aCentavos(c.saldoAFavor),
    total: aCentavos(c.total),
    saldoRestante: Math.max(0, aCentavos(c.total) - pagadoHasta),
  };
}
export type DatosRecibo = NonNullable<Awaited<ReturnType<typeof datosRecibo>>>;
