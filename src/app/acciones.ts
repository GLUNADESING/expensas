"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { parsearMonto, parsearPorcentual } from "@/lib/formato";
import { crearLiquidacion, generarCuotas, recalcularCuota, obtenerConfig } from "@/lib/servicios";

/** Ejecuta la acción; ante error vuelve a la página con ?error=... */
async function ejecutar(volver: string, fn: () => Promise<string | void>) {
  let error: string | null = null;
  let destino: string | void = undefined;
  try {
    destino = await fn();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    if (/Unique constraint/i.test(error)) error = "Ya existe un registro con esos datos (duplicado).";
  }
  revalidatePath("/", "layout");
  if (error) redirect(`${volver}${volver.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);
  redirect(destino || volver);
}

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const volverDe = (f: FormData, def: string) => txt(f, "volver") || def;
function fechaDe(f: FormData, k: string) {
  const s = txt(f, k);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error("Fecha inválida");
  return new Date(`${s}T00:00:00Z`);
}

async function asegurarBorrador(liquidacionId: string) {
  const l = await prisma.liquidacion.findUniqueOrThrow({ where: { id: liquidacionId } });
  if (l.estado === "CERRADA") throw new Error("La liquidación está cerrada; reabrila para editarla.");
  return l;
}
/** Si la liquidación ya fue generada, recalcula las cuotas automáticamente. */
async function regenerarSiCorresponde(liquidacionId: string) {
  const l = await prisma.liquidacion.findUniqueOrThrow({ where: { id: liquidacionId } });
  if (l.generadaAt && l.estado === "BORRADOR") await generarCuotas(liquidacionId);
}

// ───────────── Configuración ─────────────
export async function guardarConfiguracion(f: FormData) {
  await ejecutar("/configuracion", async () => {
    await obtenerConfig();
    const dia = Number(txt(f, "diaVencimiento"));
    if (!(dia >= 1 && dia <= 31)) throw new Error("El día de vencimiento debe estar entre 1 y 31");
    await prisma.configuracion.update({
      where: { id: 1 },
      data: {
        nombreEdificio: txt(f, "nombreEdificio"),
        direccion: opt(f, "direccion"),
        administrador: txt(f, "administrador"),
        telefonoAdmin: txt(f, "telefonoAdmin"),
        banco: txt(f, "banco"),
        numeroCuenta: txt(f, "numeroCuenta"),
        cbu: txt(f, "cbu"),
        alias: txt(f, "alias"),
        diaVencimiento: dia,
        recargoMensualPct: parsearPorcentual(txt(f, "recargoMensualPct")),
        leyenda: txt(f, "leyenda"),
      },
    });
    return "/configuracion?ok=1";
  });
}

// ───────────── Unidades ─────────────
export async function guardarUnidad(f: FormData) {
  const id = opt(f, "id");
  await ejecutar(id ? `/unidades/${id}` : "/unidades", async () => {
    const piso = Number(txt(f, "piso"));
    if (!Number.isInteger(piso)) throw new Error("Piso inválido");
    const data = {
      piso,
      departamento: txt(f, "departamento"),
      propietario: txt(f, "propietario"),
      inquilino: opt(f, "inquilino"),
      telefonoInquilino: opt(f, "telefonoInquilino"),
      porcentual: parsearPorcentual(txt(f, "porcentual")),
      email: opt(f, "email"),
      telefono: opt(f, "telefono"),
      activa: f.get("activa") === "on",
    };
    if (!data.departamento || !data.propietario) throw new Error("Departamento y propietario son obligatorios");
    if (id) await prisma.unidad.update({ where: { id }, data });
    else await prisma.unidad.create({ data });
    // Recalcular liquidaciones abiertas ya generadas
    const abiertas = await prisma.liquidacion.findMany({ where: { estado: "BORRADOR", NOT: { generadaAt: null } } });
    for (const l of abiertas) await generarCuotas(l.id);
    return "/unidades";
  });
}

export async function eliminarUnidad(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/unidades/${id}`, async () => {
    const cuotas = await prisma.cuota.count({ where: { unidadId: id, liquidacion: { estado: "CERRADA" } } });
    if (cuotas > 0) {
      await prisma.unidad.update({ where: { id }, data: { activa: false } });
    } else {
      await prisma.cuota.deleteMany({ where: { unidadId: id } });
      await prisma.unidad.delete({ where: { id } });
    }
    return "/unidades";
  });
}

// ───────────── Liquidaciones ─────────────
export async function nuevaLiquidacion(f: FormData) {
  await ejecutar("/liquidaciones", async () => {
    const mes = Number(txt(f, "mes"));
    const anio = Number(txt(f, "anio"));
    if (!(mes >= 1 && mes <= 12) || !(anio >= 2000 && anio <= 2100)) throw new Error("Período inválido");
    const l = await crearLiquidacion(mes, anio, f.get("duplicar") === "on");
    return `/liquidaciones/${l.id}`;
  });
}

export async function actualizarLiquidacion(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/liquidaciones/${id}`, async () => {
    await prisma.liquidacion.update({
      where: { id },
      data: { fechaVencimiento: fechaDe(f, "fechaVencimiento"), observaciones: opt(f, "observaciones") },
    });
  });
}

export async function eliminarLiquidacion(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/liquidaciones/${id}`, async () => {
    const pagos = await prisma.pago.count({ where: { cuota: { liquidacionId: id } } });
    if (pagos > 0) throw new Error("No se puede eliminar: tiene pagos registrados.");
    await prisma.liquidacion.delete({ where: { id } });
    return "/liquidaciones";
  });
}

export async function generarLiquidacion(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/liquidaciones/${id}`, async () => {
    await generarCuotas(id);
    return `/liquidaciones/${id}?ok=generada`;
  });
}

export async function cerrarLiquidacion(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/liquidaciones/${id}`, async () => {
    await generarCuotas(id);
    await prisma.liquidacion.update({ where: { id }, data: { estado: "CERRADA", cerradaAt: new Date() } });
    return `/liquidaciones/${id}?ok=cerrada`;
  });
}

export async function reabrirLiquidacion(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(`/liquidaciones/${id}`, async () => {
    await prisma.liquidacion.update({ where: { id }, data: { estado: "BORRADOR", cerradaAt: null } });
  });
}

// ───────────── Gastos comunes ─────────────
export async function agregarGasto(f: FormData) {
  const liquidacionId = txt(f, "liquidacionId");
  await ejecutar(`/liquidaciones/${liquidacionId}`, async () => {
    await asegurarBorrador(liquidacionId);
    const descripcion = txt(f, "descripcion");
    if (!descripcion) throw new Error("La descripción es obligatoria");
    const orden = await prisma.gastoComun.count({ where: { liquidacionId } });
    await prisma.gastoComun.create({ data: { liquidacionId, descripcion, monto: parsearMonto(txt(f, "monto")), orden } });
    await regenerarSiCorresponde(liquidacionId);
  });
}

export async function actualizarGasto(f: FormData) {
  const id = txt(f, "id");
  const g = await prisma.gastoComun.findUniqueOrThrow({ where: { id } });
  await ejecutar(`/liquidaciones/${g.liquidacionId}`, async () => {
    await asegurarBorrador(g.liquidacionId);
    await prisma.gastoComun.update({
      where: { id },
      data: { descripcion: txt(f, "descripcion"), monto: parsearMonto(txt(f, "monto")) },
    });
    await regenerarSiCorresponde(g.liquidacionId);
  });
}

export async function eliminarGasto(f: FormData) {
  const id = txt(f, "id");
  const g = await prisma.gastoComun.findUniqueOrThrow({ where: { id } });
  await ejecutar(`/liquidaciones/${g.liquidacionId}`, async () => {
    await asegurarBorrador(g.liquidacionId);
    await prisma.gastoComun.delete({ where: { id } });
    await regenerarSiCorresponde(g.liquidacionId);
  });
}

/** Define qué unidades pagan un gasto común (por piso o unidad). Las activas no tildadas quedan excluidas. */
export async function asignarGasto(f: FormData) {
  const id = txt(f, "id");
  const g = await prisma.gastoComun.findUniqueOrThrow({ where: { id } });
  await ejecutar(`/liquidaciones/${g.liquidacionId}`, async () => {
    await asegurarBorrador(g.liquidacionId);
    const pagan = new Set(f.getAll("unidades").map(String));
    if (pagan.size === 0) throw new Error("Seleccioná al menos una unidad que pague el gasto");
    const activas = await prisma.unidad.findMany({ where: { activa: true }, select: { id: true } });
    const excluidas = activas.map((u) => u.id).filter((uid) => !pagan.has(uid));
    await prisma.$transaction([
      prisma.gastoComunExclusion.deleteMany({ where: { gastoId: id } }),
      prisma.gastoComunExclusion.createMany({ data: excluidas.map((unidadId) => ({ gastoId: id, unidadId })) }),
    ]);
    await regenerarSiCorresponde(g.liquidacionId);
  });
}

// ───────────── Conceptos adicionales ─────────────
export async function agregarConcepto(f: FormData) {
  const liquidacionId = txt(f, "liquidacionId");
  await ejecutar(`/liquidaciones/${liquidacionId}`, async () => {
    await asegurarBorrador(liquidacionId);
    const descripcion = txt(f, "descripcion");
    const monto = parsearMonto(txt(f, "monto"));
    const unidades = f.getAll("unidades").map(String);
    if (!descripcion) throw new Error("La descripción es obligatoria");
    if (unidades.length === 0) throw new Error("Seleccioná al menos una unidad para el concepto adicional");
    const orden = await prisma.conceptoAdicional.count({ where: { liquidacionId } });
    await prisma.conceptoAdicional.create({
      data: {
        liquidacionId, descripcion, montoDefault: monto, orden,
        asignaciones: { create: unidades.map((unidadId) => ({ unidadId, monto })) },
      },
    });
    await regenerarSiCorresponde(liquidacionId);
  });
}

export async function actualizarConcepto(f: FormData) {
  const id = txt(f, "id");
  const c = await prisma.conceptoAdicional.findUniqueOrThrow({ where: { id }, include: { asignaciones: true } });
  await ejecutar(`/liquidaciones/${c.liquidacionId}`, async () => {
    await asegurarBorrador(c.liquidacionId);
    const monto = parsearMonto(txt(f, "monto"));
    const unidades = new Set(f.getAll("unidades").map(String));
    if (unidades.size === 0) throw new Error("Seleccioná al menos una unidad");
    await prisma.$transaction(async (tx) => {
      await tx.conceptoAdicional.update({ where: { id }, data: { descripcion: txt(f, "descripcion"), montoDefault: monto } });
      await tx.conceptoAdicionalUnidad.deleteMany({ where: { conceptoId: id, unidadId: { notIn: [...unidades] } } });
      for (const unidadId of unidades) {
        // Montos individuales opcionales: campo "monto_<unidadId>"
        const individual = txt(f, `monto_${unidadId}`);
        const m = individual ? parsearMonto(individual) : monto;
        await tx.conceptoAdicionalUnidad.upsert({
          where: { conceptoId_unidadId: { conceptoId: id, unidadId } },
          update: { monto: m },
          create: { conceptoId: id, unidadId, monto: m },
        });
      }
    });
    await regenerarSiCorresponde(c.liquidacionId);
  });
}

export async function eliminarConcepto(f: FormData) {
  const id = txt(f, "id");
  const c = await prisma.conceptoAdicional.findUniqueOrThrow({ where: { id } });
  await ejecutar(`/liquidaciones/${c.liquidacionId}`, async () => {
    await asegurarBorrador(c.liquidacionId);
    await prisma.conceptoAdicional.delete({ where: { id } });
    await regenerarSiCorresponde(c.liquidacionId);
  });
}

// ───────────── Cobranzas ─────────────
export async function registrarPago(f: FormData) {
  const cuotaId = txt(f, "cuotaId");
  await ejecutar(volverDe(f, "/cobranzas"), async () => {
    const recargo = txt(f, "recargo");
    await prisma.$transaction(async (tx) => {
      if (recargo !== "") await tx.cuota.update({ where: { id: cuotaId }, data: { recargo: parsearMonto(recargo) } });
      const monto = parsearMonto(txt(f, "monto"));
      if (Number(monto) <= 0) throw new Error("El monto pagado debe ser mayor a cero");
      await tx.pago.create({
        data: {
          cuotaId, monto, fecha: fechaDe(f, "fecha"),
          medio: opt(f, "medio"), comprobante: opt(f, "comprobante"), observaciones: opt(f, "observaciones"),
        },
      });
      await recalcularCuota(cuotaId, tx);
    });
  });
}

export async function eliminarPago(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(volverDe(f, "/cobranzas"), async () => {
    const p = await prisma.pago.delete({ where: { id } });
    await recalcularCuota(p.cuotaId);
  });
}

export async function ajustarCuota(f: FormData) {
  const id = txt(f, "id");
  await ejecutar(volverDe(f, "/cobranzas"), async () => {
    await prisma.cuota.update({
      where: { id },
      data: { recargo: parsearMonto(txt(f, "recargo") || "0"), saldoAFavor: parsearMonto(txt(f, "saldoAFavor") || "0") },
    });
    await recalcularCuota(id);
  });
}
