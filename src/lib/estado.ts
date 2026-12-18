import "server-only";
import { prisma } from "./db";
import type { Prisma } from "@/generated/prisma/client";
import {
  aCentavos, centavosADecimal, estadoCuota, gastosDeUnidad, porcentualAEscalado, prorratear, sumar, totalAPagar,
} from "./calculos";

/**
 * Estado completo que maneja la interfaz (public/index.html), en el mismo formato que usa en el navegador.
 * Montos en centavos enteros; porcentuales ×10.000 (1,81% → 18100); fechas "AAAA-MM-DD".
 */
export type Estado = {
  config: {
    nombre: string; direccion: string; admin: string; tel: string; banco: string; cuenta: string;
    cbu: string; alias: string; dia: number; recargo: number; leyenda: string;
  };
  unidades: { id: string; piso: number; depto: string; prop: string; inq: string; telInq?: string; pct: number; activa: boolean }[];
  liqs: {
    id: string; mes: number; anio: number; venc: string; estado: "BORRADOR" | "CERRADA"; obs: string;
    gastos: { id: string; d: string; m: number; ex?: string[] }[];
    conceptos: { id: string; d: string; m: number; asig: Record<string, number> }[];
    aj: Record<string, { rec: number; saf: number }>;
    pagos: { id: string; n: number; u: string; f: string; m: number; medio: string; comp: string }[];
  }[];
  nPago: number;
  seq: number;
  rev: number;
};

const fechaTxt = (d: Date) => d.toISOString().slice(0, 10);
const fechaDb = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Fecha inválida: ${s}`);
  return new Date(`${s}T00:00:00Z`);
};
const pctDb = (p: number) => (p / 10000).toFixed(4);

/** Lee todo desde la base y lo arma en el formato de la interfaz. */
export async function leerEstado(edificioId: number): Promise<{ estado: Estado; revision: number } | null> {
  const [cfg, unidades, liqs, maxPago] = await Promise.all([
    prisma.edificio.findUnique({ where: { id: edificioId } }),
    prisma.unidad.findMany({ where: { edificioId }, orderBy: [{ piso: "asc" }, { departamento: "asc" }] }),
    prisma.liquidacion.findMany({
      where: { edificioId },
      orderBy: [{ anio: "asc" }, { mes: "asc" }],
      include: {
        gastos: { orderBy: { orden: "asc" }, include: { exclusiones: true } },
        conceptos: { orderBy: { orden: "asc" }, include: { asignaciones: true } },
        cuotas: { include: { pagos: { orderBy: { numero: "asc" } } } },
      },
    }),
    prisma.pago.aggregate({ where: { edificioId }, _max: { numero: true } }),
  ]);
  if (!cfg) return null;
  const estado: Estado = {
    config: {
      nombre: cfg.nombreEdificio, direccion: cfg.direccion ?? "", admin: cfg.administrador, tel: cfg.telefonoAdmin,
      banco: cfg.banco, cuenta: cfg.numeroCuenta, cbu: cfg.cbu, alias: cfg.alias, dia: cfg.diaVencimiento,
      recargo: porcentualAEscalado(cfg.recargoMensualPct), leyenda: cfg.leyenda,
    },
    unidades: unidades.map((u) => ({
      id: u.id, piso: u.piso, depto: u.departamento, prop: u.propietario, inq: u.inquilino ?? "",
      telInq: u.telefonoInquilino ?? "", pct: porcentualAEscalado(u.porcentual), activa: u.activa,
    })),
    liqs: liqs.map((l) => ({
      id: l.id, mes: l.mes, anio: l.anio, venc: fechaTxt(l.fechaVencimiento), estado: l.estado, obs: l.observaciones ?? "",
      gastos: l.gastos.map((g) => ({
        id: g.id, d: g.descripcion, m: aCentavos(g.monto),
        ...(g.exclusiones.length ? { ex: g.exclusiones.map((e) => e.unidadId) } : {}),
      })),
      conceptos: l.conceptos.map((c) => ({
        id: c.id, d: c.descripcion, m: aCentavos(c.montoDefault),
        asig: Object.fromEntries(c.asignaciones.map((a) => [a.unidadId, aCentavos(a.monto)])),
      })),
      aj: Object.fromEntries(
        l.cuotas
          .filter((c) => aCentavos(c.recargo) || aCentavos(c.saldoAFavor))
          .map((c) => [c.unidadId, { rec: aCentavos(c.recargo), saf: aCentavos(c.saldoAFavor) }]),
      ),
      pagos: l.cuotas
        .flatMap((c) => c.pagos.map((p) => ({
          id: p.id, n: p.numero, u: c.unidadId, f: fechaTxt(p.fecha), m: aCentavos(p.monto),
          medio: p.medio ?? "", comp: p.comprobante ?? "",
        })))
        .sort((a, b) => a.n - b.n),
    })),
    nPago: (maxPago._max.numero ?? 0) + 1,
    seq: Date.now(), // los ids nuevos que arma la interfaz (ej. "g1797...") no chocan entre sesiones
    rev: 0,
  };
  return { estado, revision: cfg.revision };
}

export class Conflicto extends Error {}
/** Se mandaron identificadores de otro edificio. */
export class DatosAjenos extends Error {}

const entero = (n: unknown, campo: string) => {
  if (!Number.isInteger(n)) throw new Error(`Valor inválido en ${campo}`);
  return n as number;
};
const texto = (s: unknown, campo: string, max = 500) => {
  if (typeof s !== "string" || s.length > max) throw new Error(`Texto inválido en ${campo}`);
  return s.trim();
};
const id = (s: unknown) => {
  if (typeof s !== "string" || !/^[\w-]{1,60}$/.test(s)) throw new Error("Identificador inválido");
  return s;
};

/**
 * Guarda el estado completo. Sincroniza las tablas (altas, cambios y bajas de gastos, conceptos y pagos)
 * y recalcula las cuotas de cada unidad con las mismas reglas que la interfaz.
 * `revision` evita pisar cambios de otra persona: si la base cambió desde que se leyó, se rechaza.
 * Todo queda dentro de `edificioId`: si algún identificador pertenece a otro edificio, no se guarda nada.
 */
export async function guardarEstado(edificioId: number, e: Estado, revision: number): Promise<number> {
  // Validación básica de forma (la interfaz está detrás de usuario y contraseña, pero no se confía a ciegas)
  const c = e.config;
  const cfg = {
    nombreEdificio: texto(c.nombre, "nombre"), direccion: texto(c.direccion ?? "", "dirección") || null,
    administrador: texto(c.admin, "administrador"), telefonoAdmin: texto(c.tel, "teléfono"), banco: texto(c.banco, "banco"),
    numeroCuenta: texto(c.cuenta, "cuenta"), cbu: texto(c.cbu, "CBU"), alias: texto(c.alias, "alias"),
    diaVencimiento: entero(c.dia, "día de vencimiento"), recargoMensualPct: pctDb(entero(c.recargo, "recargo")),
    leyenda: texto(c.leyenda, "leyenda", 2000),
  };
  const unidades = e.unidades.map((u) => ({
    id: id(u.id), piso: entero(u.piso, "piso"), departamento: texto(u.depto, "departamento", 20),
    propietario: texto(u.prop, "propietario"), inquilino: texto(u.inq ?? "", "inquilino") || null,
    telefonoInquilino: texto(u.telInq ?? "", "teléfono inquilino", 40) || null,
    porcentual: pctDb(entero(u.pct, "porcentual")), activa: !!u.activa,
  }));

  return prisma.$transaction(
    async (tx) => {
      // Bloquea la fila del edificio: dos guardados del mismo edificio no se mezclan
      const [actual] = await tx.$queryRaw<{ revision: number }[]>`SELECT "revision" FROM "Configuracion" WHERE "id" = ${edificioId} FOR UPDATE`;
      if (!actual) throw new Error("El edificio no existe.");
      if (actual.revision !== revision) throw new Conflicto("Otra persona guardó cambios antes. Recargá la página.");
      await verificarPertenencia(tx, edificioId, e);
      const nueva = revision + 1;
      await tx.edificio.update({ where: { id: edificioId }, data: { ...cfg, revision: nueva } });

      for (const u of unidades) {
        const { id: uid, ...data } = u;
        await tx.unidad.upsert({ where: { id: uid }, update: data, create: { id: uid, edificioId, ...data } });
      }
      const pctDe = new Map(e.unidades.map((u) => [u.id, u.pct]));
      const activas = new Set(e.unidades.filter((u) => u.activa).map((u) => u.id));

      const liqIds: string[] = [];
      for (const l of e.liqs) {
        const lid = id(l.id);
        liqIds.push(lid);
        const ld = {
          mes: entero(l.mes, "mes"), anio: entero(l.anio, "año"), fechaVencimiento: fechaDb(l.venc),
          estado: l.estado === "CERRADA" ? ("CERRADA" as const) : ("BORRADOR" as const),
          observaciones: texto(l.obs ?? "", "observaciones", 2000) || null, generadaAt: new Date(),
        };
        await tx.liquidacion.upsert({ where: { id: lid }, update: ld, create: { id: lid, edificioId, ...ld } });

        // Gastos comunes y a quién no se cobran
        const gIds = l.gastos.map((g) => id(g.id));
        await tx.gastoComun.deleteMany({ where: { liquidacionId: lid, id: { notIn: gIds } } });
        for (const [orden, g] of l.gastos.entries()) {
          const gd = { descripcion: texto(g.d, "gasto"), monto: centavosADecimal(entero(g.m, "monto del gasto")), orden };
          await tx.gastoComun.upsert({ where: { id: g.id }, update: gd, create: { id: g.id, liquidacionId: lid, ...gd } });
          await tx.gastoComunExclusion.deleteMany({ where: { gastoId: g.id } });
          const ex = (g.ex ?? []).filter((x) => pctDe.has(x));
          if (ex.length) await tx.gastoComunExclusion.createMany({ data: ex.map((unidadId) => ({ gastoId: g.id, unidadId })) });
        }

        // Conceptos adicionales y sus unidades
        const cIds = l.conceptos.map((x) => id(x.id));
        await tx.conceptoAdicional.deleteMany({ where: { liquidacionId: lid, id: { notIn: cIds } } });
        for (const [orden, x] of l.conceptos.entries()) {
          const cd = { descripcion: texto(x.d, "concepto"), montoDefault: centavosADecimal(entero(x.m, "monto del concepto")), orden };
          await tx.conceptoAdicional.upsert({ where: { id: x.id }, update: cd, create: { id: x.id, liquidacionId: lid, ...cd } });
          await tx.conceptoAdicionalUnidad.deleteMany({ where: { conceptoId: x.id } });
          const asig = Object.entries(x.asig).filter(([uid]) => pctDe.has(uid));
          if (asig.length) {
            await tx.conceptoAdicionalUnidad.createMany({
              data: asig.map(([unidadId, m]) => ({ conceptoId: x.id, unidadId, monto: centavosADecimal(entero(m, "monto asignado")) })),
            });
          }
        }

        // Cuotas: unidades activas y las que tengan pagos en el período (mismas reglas que la interfaz)
        const gastos = l.gastos.map((g) => ({ monto: g.m, excluidas: g.ex ?? [] }));
        const conPagos = new Set(l.pagos.map((p) => p.u));
        const cuotaDe = new Map<string, string>();
        for (const uid of new Set([...activas, ...conPagos])) {
          if (!pctDe.has(uid)) throw new Error("Pago de una unidad inexistente");
          const { base } = gastosDeUnidad(gastos, uid);
          const comunes = prorratear(base, pctDe.get(uid)!);
          const detalle = l.conceptos.filter((x) => x.asig[uid] != null).map((x) => ({ descripcion: x.d, monto: x.asig[uid] }));
          const adicionales = sumar(detalle.map((d) => d.monto));
          const aj = l.aj[uid] ?? { rec: 0, saf: 0 };
          const total = totalAPagar({ expensasComunes: comunes, adicionales, recargo: aj.rec, saldoAFavor: aj.saf });
          const pagado = sumar(l.pagos.filter((p) => p.u === uid).map((p) => p.m));
          const cd = {
            porcentual: pctDb(pctDe.get(uid)!), baseGastos: centavosADecimal(base), expensasComunes: centavosADecimal(comunes),
            adicionales: centavosADecimal(adicionales), recargo: centavosADecimal(entero(aj.rec, "recargo")),
            saldoAFavor: centavosADecimal(entero(aj.saf, "saldo a favor")), total: centavosADecimal(total),
            estado: estadoCuota(total, pagado),
            detalleAdicionales: detalle.map((d) => ({ descripcion: d.descripcion, monto: centavosADecimal(d.monto) })),
          };
          const cu = await tx.cuota.upsert({
            where: { liquidacionId_unidadId: { liquidacionId: lid, unidadId: uid } },
            update: cd, create: { liquidacionId: lid, unidadId: uid, ...cd },
          });
          cuotaDe.set(uid, cu.id);
        }

        // Pagos
        const pIds = l.pagos.map((p) => id(p.id));
        await tx.pago.deleteMany({ where: { cuota: { liquidacionId: lid }, id: { notIn: pIds } } });
        for (const p of l.pagos) {
          const pd = {
            edificioId, cuotaId: cuotaDe.get(p.u)!, numero: entero(p.n, "número de recibo"), fecha: fechaDb(p.f),
            monto: centavosADecimal(entero(p.m, "monto pagado")), medio: texto(p.medio ?? "", "medio", 40) || null,
            comprobante: texto(p.comp ?? "", "comprobante", 80) || null,
          };
          await tx.pago.upsert({ where: { id: p.id }, update: pd, create: { id: p.id, ...pd } });
        }
        await tx.cuota.deleteMany({ where: { liquidacionId: lid, unidadId: { notIn: [...cuotaDe.keys()] }, pagos: { none: {} } } });
      }
      // Liquidaciones que ya no están en la interfaz (solo si no tienen pagos)
      await tx.liquidacion.deleteMany({
        where: { edificioId, id: { notIn: liqIds }, cuotas: { none: { pagos: { some: {} } } } },
      });
      return nueva;
    },
    { timeout: 30000, maxWait: 10000 },
  );
}

/** Si algún identificador que manda la interfaz ya existe en otro edificio, se rechaza todo el guardado. */
async function verificarPertenencia(tx: Prisma.TransactionClient, edificioId: number, e: Estado) {
  const ajeno = { not: edificioId };
  const uIds = e.unidades.map((u) => id(u.id));
  const lIds = e.liqs.map((l) => id(l.id));
  const gIds = e.liqs.flatMap((l) => l.gastos.map((g) => id(g.id)));
  const cIds = e.liqs.flatMap((l) => l.conceptos.map((c) => id(c.id)));
  const pIds = e.liqs.flatMap((l) => l.pagos.map((p) => id(p.id)));
  const cuentas = await Promise.all([
    tx.unidad.count({ where: { id: { in: uIds }, edificioId: ajeno } }),
    tx.liquidacion.count({ where: { id: { in: lIds }, edificioId: ajeno } }),
    tx.gastoComun.count({ where: { id: { in: gIds }, liquidacion: { edificioId: ajeno } } }),
    tx.conceptoAdicional.count({ where: { id: { in: cIds }, liquidacion: { edificioId: ajeno } } }),
    tx.pago.count({ where: { id: { in: pIds }, edificioId: ajeno } }),
  ]);
  if (cuentas.some((n) => n > 0)) throw new DatosAjenos("Hay datos que pertenecen a otro edificio. Recargá la página.");
}
