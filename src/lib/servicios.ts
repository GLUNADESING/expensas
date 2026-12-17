import "server-only";
import { prisma } from "./db";
import {
  aCentavos, avanzarDescripcion, centavosADecimal, estadoCuota, porcentualAEscalado,
  prorratear, sumar, totalAPagar, vencimientoPorDefecto, codigoUnidad, gastosDeUnidad,
} from "./calculos";
import type { Prisma } from "@/generated/prisma/client";

export const CONFIG_DEFAULT = {
  nombreEdificio: "Edificio SELIN ISSA",
  administrador: "Enrique Kukoc",
  telefonoAdmin: "3884091478",
  banco: "BANCO FRANCES",
  numeroCuenta: "25662887/6",
  cbu: "0170256140000006288763",
  alias: "NOGAL.AFRICA.PUMA",
  diaVencimiento: 10,
  recargoMensualPct: "10",
  leyenda:
    "Las expensas deben pagarse hasta el día 10 de cada mes; vencido sufren un RECARGO DEL 10% MENSUAL.",
};

export async function obtenerConfig() {
  return (
    (await prisma.configuracion.findUnique({ where: { id: 1 } })) ??
    (await prisma.configuracion.create({ data: { id: 1, ...CONFIG_DEFAULT } }))
  );
}

/** Ordena unidades por piso y departamento (numérico si corresponde). */
export function ordenarUnidades<T extends { piso: number; departamento: string }>(us: T[]): T[] {
  return [...us].sort(
    (a, b) => a.piso - b.piso || a.departamento.localeCompare(b.departamento, "es", { numeric: true }),
  );
}

type Tx = Prisma.TransactionClient;

/** Suma de pagos de una cuota en centavos. */
async function totalPagado(tx: Tx, cuotaId: string) {
  const pagos = await tx.pago.findMany({ where: { cuotaId }, select: { monto: true } });
  return sumar(pagos.map((p) => aCentavos(p.monto)));
}

/** Recalcula total y estado de una cuota a partir de sus componentes y pagos. */
export async function recalcularCuota(cuotaId: string, tx: Tx = prisma) {
  const c = await tx.cuota.findUniqueOrThrow({ where: { id: cuotaId } });
  const total = totalAPagar({
    expensasComunes: aCentavos(c.expensasComunes),
    adicionales: aCentavos(c.adicionales),
    recargo: aCentavos(c.recargo),
    saldoAFavor: aCentavos(c.saldoAFavor),
  });
  const pagado = await totalPagado(tx, cuotaId);
  return tx.cuota.update({
    where: { id: cuotaId },
    data: { total: centavosADecimal(total), estado: estadoCuota(total, pagado) },
  });
}

/**
 * Genera (o regenera) las cuotas de cada unidad activa para la liquidación.
 * Conserva recargos, saldos a favor y pagos ya registrados.
 */
export async function generarCuotas(liquidacionId: string) {
  return prisma.$transaction(async (tx) => {
    const liq = await tx.liquidacion.findUniqueOrThrow({
      where: { id: liquidacionId },
      include: { gastos: { include: { exclusiones: true } }, conceptos: { include: { asignaciones: true } }, cuotas: true },
    });
    if (liq.estado === "CERRADA") throw new Error("La liquidación está cerrada. Reabrila para recalcular.");

    const unidades = await tx.unidad.findMany({ where: { activa: true } });
    const gastos = liq.gastos.map((g) => ({ monto: aCentavos(g.monto), excluidas: g.exclusiones.map((e) => e.unidadId) }));
    const anterior = await liquidacionAnterior(tx, liq.mes, liq.anio);

    for (const u of unidades) {
      const { base } = gastosDeUnidad(gastos, u.id);
      const comunes = prorratear(base, porcentualAEscalado(u.porcentual));
      const detalle = liq.conceptos
        .flatMap((c) =>
          c.asignaciones
            .filter((a) => a.unidadId === u.id)
            .map((a) => ({ descripcion: c.descripcion, monto: aCentavos(a.monto), orden: c.orden })),
        )
        .sort((a, b) => a.orden - b.orden);
      const adicionales = sumar(detalle.map((d) => d.monto));
      const existente = liq.cuotas.find((c) => c.unidadId === u.id);

      let saldoAFavor = existente ? aCentavos(existente.saldoAFavor) : 0;
      if (!existente && anterior) {
        // Sugerir saldo a favor si en el período anterior pagó de más
        const cAnt = await tx.cuota.findUnique({
          where: { liquidacionId_unidadId: { liquidacionId: anterior.id, unidadId: u.id } },
        });
        if (cAnt) {
          const exceso = (await totalPagado(tx, cAnt.id)) - aCentavos(cAnt.total);
          if (exceso > 0) saldoAFavor = exceso;
        }
      }

      const data = {
        porcentual: u.porcentual,
        baseGastos: centavosADecimal(base),
        expensasComunes: centavosADecimal(comunes),
        adicionales: centavosADecimal(adicionales),
        saldoAFavor: centavosADecimal(saldoAFavor),
        detalleAdicionales: detalle.map((d) => ({ descripcion: d.descripcion, monto: centavosADecimal(d.monto) })),
        total: "0",
      };
      const cuota = existente
        ? await tx.cuota.update({ where: { id: existente.id }, data })
        : await tx.cuota.create({ data: { ...data, liquidacionId, unidadId: u.id } });
      await recalcularCuota(cuota.id, tx);
    }

    // Eliminar cuotas de unidades desactivadas que no tengan pagos
    const idsActivas = new Set(unidades.map((u) => u.id));
    for (const c of liq.cuotas) {
      if (!idsActivas.has(c.unidadId) && (await tx.pago.count({ where: { cuotaId: c.id } })) === 0) {
        await tx.cuota.delete({ where: { id: c.id } });
      }
    }
    await tx.liquidacion.update({ where: { id: liquidacionId }, data: { generadaAt: new Date() } });
  });
}

async function liquidacionAnterior(tx: Tx, mes: number, anio: number) {
  return tx.liquidacion.findFirst({
    where: { OR: [{ anio: { lt: anio } }, { anio, mes: { lt: mes } }] },
    orderBy: [{ anio: "desc" }, { mes: "desc" }],
  });
}

/** Crea una liquidación nueva, opcionalmente copiando gastos y conceptos del período anterior. */
export async function crearLiquidacion(mes: number, anio: number, duplicarAnterior: boolean) {
  const config = await obtenerConfig();
  return prisma.$transaction(async (tx) => {
    const existe = await tx.liquidacion.findUnique({ where: { anio_mes: { anio, mes } } });
    if (existe) throw new Error("Ya existe una liquidación para ese período.");
    const liq = await tx.liquidacion.create({
      data: { mes, anio, fechaVencimiento: vencimientoPorDefecto(mes, anio, config.diaVencimiento) },
    });
    if (duplicarAnterior) {
      const ant = await liquidacionAnterior(tx, mes, anio);
      if (ant) {
        const full = await tx.liquidacion.findUniqueOrThrow({
          where: { id: ant.id },
          include: { gastos: { include: { exclusiones: true } }, conceptos: { include: { asignaciones: true } } },
        });
        const o = { mes: full.mes, anio: full.anio };
        const d = { mes, anio };
        for (const g of full.gastos) {
          await tx.gastoComun.create({
            data: {
              liquidacionId: liq.id, descripcion: avanzarDescripcion(g.descripcion, o, d), monto: g.monto, orden: g.orden,
              exclusiones: { create: g.exclusiones.map((e) => ({ unidadId: e.unidadId })) },
            },
          });
        }
        for (const c of full.conceptos) {
          await tx.conceptoAdicional.create({
            data: {
              liquidacionId: liq.id,
              descripcion: avanzarDescripcion(c.descripcion, o, d),
              montoDefault: c.montoDefault,
              orden: c.orden,
              asignaciones: { create: c.asignaciones.map((a) => ({ unidadId: a.unidadId, monto: a.monto })) },
            },
          });
        }
      }
    }
    return liq;
  });
}

/** Datos completos para comprobantes (HTML y PDF). */
export async function datosComprobantes(where: Prisma.CuotaWhereInput) {
  const [config, cuotas] = await Promise.all([
    obtenerConfig(),
    prisma.cuota.findMany({
      where,
      include: {
        unidad: true,
        pagos: { orderBy: { fecha: "asc" } },
        liquidacion: { include: { gastos: { orderBy: { orden: "asc" }, include: { exclusiones: true } } } },
      },
    }),
  ]);
  return {
    config,
    cuotas: ordenarUnidades(cuotas.map((c) => ({ ...c, piso: c.unidad.piso, departamento: c.unidad.departamento }))).map(
      (c) => {
        const propios = gastosDeUnidad(
          c.liquidacion.gastos.map((g) => ({ descripcion: g.descripcion, monto: aCentavos(g.monto), excluidas: g.exclusiones.map((e) => e.unidadId) })),
          c.unidadId,
        ).gastos;
        return {
        id: c.id,
        codigo: codigoUnidad(c.unidad.piso, c.unidad.departamento),
        propietario: c.unidad.propietario,
        inquilino: c.unidad.inquilino,
        telefonoInquilino: c.unidad.telefonoInquilino,
        porcentual: c.porcentual.toString(),
        mes: c.liquidacion.mes,
        anio: c.liquidacion.anio,
        vencimiento: c.liquidacion.fechaVencimiento,
        expensasComunes: aCentavos(c.expensasComunes),
        adicionales: (c.detalleAdicionales as { descripcion: string; monto: string }[]).map((a) => ({
          descripcion: a.descripcion,
          monto: aCentavos(a.monto),
        })),
        recargo: aCentavos(c.recargo),
        saldoAFavor: aCentavos(c.saldoAFavor),
        total: aCentavos(c.total),
        estado: c.estado,
        pagado: sumar(c.pagos.map((p) => aCentavos(p.monto))),
        // Solo los gastos que paga esta unidad; la base es la guardada al liquidar
        gastos: propios.map((g) => ({ descripcion: g.descripcion, monto: g.monto })),
        totalGastos: aCentavos(c.baseGastos),
      };
      },
    ),
  };
}
export type DatosComprobante = Awaited<ReturnType<typeof datosComprobantes>>["cuotas"][number];
export type ConfigEdificio = Awaited<ReturnType<typeof obtenerConfig>>;
