/**
 * Seed: Edificio SELIN ISSA, unidad 2°12, liquidación Noviembre/2026.
 * Resultado esperado para 2°12: $ 21.574,30 + $ 2.471,00 = $ 24.045,30
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  aCentavos, centavosADecimal, estadoCuota, porcentualAEscalado, prorratear, sumar, totalAPagar,
  vencimientoPorDefecto,
} from "../src/lib/calculos";
import { pesos } from "../src/lib/formato";
import { urlConexion } from "../src/lib/conexion";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlConexion() }) });

const GASTOS = [
  ["Honorarios Administración ENRIQUE KUKOC", "200000.00"],
  ["Ejesa Periodo 11/2026", "355980.00"],
  ["Servicio de Limpieza Sra. Azucena MAMANI MES + SAC 11/12", "300000.00"],
  ["FONDO DE RESERVA", "40000.00"],
  ["Seguro Edificio SAN CRISTOBAL SEGURO cupón 2/3", "115970.00"],
  ["Servicio de limpieza y desmalezado", "120000.00"],
  ["Cerrajería Houddni", "60000.00"],
] as const;

async function main() {
  const config = {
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
  // Edificio 1 (si se crea con id fijo, se corre la secuencia para que los próximos no choquen)
  await prisma.edificio.upsert({ where: { id: 1 }, update: config, create: { id: 1, ...config } });
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Configuracion"', 'id'), GREATEST((SELECT MAX("id") FROM "Configuracion"), 1))`,
  );
  const edificioId = 1;

  const unidad = await prisma.unidad.upsert({
    where: { edificioId_piso_departamento: { edificioId, piso: 2, departamento: "12" } },
    update: {},
    create: { edificioId, piso: 2, departamento: "12", propietario: "GUILLERMO BALMACEDA - GABRIELA", porcentual: "1.8100" },
  });

  // Recrear la liquidación de Noviembre/2026 desde cero
  await prisma.liquidacion.deleteMany({ where: { edificioId, mes: 11, anio: 2026 } });
  const liq = await prisma.liquidacion.create({
    data: {
      edificioId,
      mes: 11,
      anio: 2026,
      fechaVencimiento: vencimientoPorDefecto(11, 2026, config.diaVencimiento),
      gastos: { create: GASTOS.map(([descripcion, monto], orden) => ({ descripcion, monto, orden })) },
      conceptos: {
        create: [
          {
            descripcion: "MANTENIMIENTO ASCENSORES VIOBAL",
            montoDefault: "2471.00",
            asignaciones: { create: [{ unidadId: unidad.id, monto: "2471.00" }] },
          },
        ],
      },
    },
  });

  // Generar cuota (misma lógica que el botón "Generar liquidación")
  const totalGastos = sumar(GASTOS.map(([, m]) => aCentavos(m)));
  const comunes = prorratear(totalGastos, porcentualAEscalado(unidad.porcentual));
  const adicionales = aCentavos("2471.00");
  const total = totalAPagar({ expensasComunes: comunes, adicionales });
  await prisma.cuota.create({
    data: {
      liquidacionId: liq.id,
      unidadId: unidad.id,
      porcentual: unidad.porcentual,
      expensasComunes: centavosADecimal(comunes),
      adicionales: centavosADecimal(adicionales),
      total: centavosADecimal(total),
      estado: estadoCuota(total, 0),
      detalleAdicionales: [{ descripcion: "MANTENIMIENTO ASCENSORES VIOBAL", monto: "2471.00" }],
    },
  });
  await prisma.liquidacion.update({ where: { id: liq.id }, data: { generadaAt: new Date() } });

  console.log("Seed OK");
  console.log(`  Total gastos a liquidar : ${pesos(totalGastos)}`);
  console.log(`  Expensas comunes 2°12   : ${pesos(comunes)}`);
  console.log(`  Adicionales 2°12        : ${pesos(adicionales)}`);
  console.log(`  TOTAL A PAGAR 2°12      : ${pesos(total)}`);
  if (pesos(total) !== "$ 24.045,30") throw new Error("El total no coincide con $ 24.045,30");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
