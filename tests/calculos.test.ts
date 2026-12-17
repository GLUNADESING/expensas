import { describe, expect, it } from "vitest";
import {
  aCentavos, avanzarDescripcion, calcularRecargo, centavosADecimal, estadoCuota,
  mesesDeMora, porcentualAEscalado, prorratear, sumar, totalAPagar, vencimientoPorDefecto,
} from "../src/lib/calculos";
import { pesos, porcentaje } from "../src/lib/formato";

const GASTOS_NOV_2026 = ["200000", "355980", "300000", "40000", "115970", "120000", "60000"];
const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe("conversiones", () => {
  it("convierte decimales a centavos sin errores de coma flotante", () => {
    expect(aCentavos("1191950.00")).toBe(119195000);
    expect(aCentavos(0.1 + 0.2)).toBe(30);
    expect(aCentavos("2471")).toBe(247100);
    expect(aCentavos("10.005")).toBe(1001); // half-up
    expect(centavosADecimal(2157430)).toBe("21574.30");
    expect(centavosADecimal(-5)).toBe("-0.05");
  });
  it("escala porcentuales", () => {
    expect(porcentualAEscalado("1.81")).toBe(18100);
    expect(porcentualAEscalado("1,81")).toBe(18100);
    expect(porcentualAEscalado(10)).toBe(100000);
  });
});

describe("prorrateo y redondeo", () => {
  it("total de gastos comunes del ejemplo = $ 1.191.950,00", () => {
    const total = sumar(GASTOS_NOV_2026.map(aCentavos));
    expect(total).toBe(119195000);
    expect(pesos(total)).toBe("$ 1.191.950,00");
  });

  it("1.191.950,00 * 1,81% = 21.574,295 -> $ 21.574,30 (half-up)", () => {
    const comunes = prorratear(119195000, porcentualAEscalado("1.81"));
    expect(comunes).toBe(2157430);
    expect(pesos(comunes)).toBe("$ 21.574,30");
  });

  it("caso del ejemplo: 21.574,30 + 2.471,00 = $ 24.045,30", () => {
    const comunes = prorratear(119195000, porcentualAEscalado("1.81"));
    const total = totalAPagar({ expensasComunes: comunes, adicionales: aCentavos("2471") });
    expect(pesos(total)).toBe("$ 24.045,30");
  });

  it("redondea hacia abajo cuando corresponde", () => {
    // 100,00 * 1,2344% = 1,2344 -> 1,23
    expect(prorratear(10000, porcentualAEscalado("1.2344"))).toBe(123);
    // 100,00 * 1,235% = 1,235 -> 1,24
    expect(prorratear(10000, porcentualAEscalado("1.235"))).toBe(124);
  });

  it("100% del porcentual devuelve el total", () => {
    expect(prorratear(119195000, porcentualAEscalado(100))).toBe(119195000);
  });

  it("total a pagar resta saldo a favor y suma recargo, nunca negativo", () => {
    expect(totalAPagar({ expensasComunes: 1000, adicionales: 500, recargo: 150, saldoAFavor: 300 })).toBe(1350);
    expect(totalAPagar({ expensasComunes: 1000, adicionales: 0, saldoAFavor: 5000 })).toBe(0);
  });
});

describe("mora y recargos", () => {
  const venc = d("2026-12-10");

  it("sin recargo si paga hasta el día 10 inclusive", () => {
    expect(mesesDeMora(venc, d("2026-12-01"))).toBe(0);
    expect(mesesDeMora(venc, d("2026-12-10"))).toBe(0);
  });

  it("1 mes de mora del 11/12 al 10/01", () => {
    expect(mesesDeMora(venc, d("2026-12-11"))).toBe(1);
    expect(mesesDeMora(venc, d("2027-01-10"))).toBe(1);
  });

  it("2 meses desde el 11/01", () => {
    expect(mesesDeMora(venc, d("2027-01-11"))).toBe(2);
    expect(mesesDeMora(venc, d("2027-02-10"))).toBe(2);
    expect(mesesDeMora(venc, d("2027-02-11"))).toBe(3);
  });

  it("recargo del 10% mensual sobre $ 24.045,30", () => {
    expect(calcularRecargo(2404530, 10, venc, d("2026-12-10"))).toEqual({ meses: 0, recargo: 0 });
    expect(calcularRecargo(2404530, 10, venc, d("2026-12-15"))).toEqual({ meses: 1, recargo: 240453 });
    expect(calcularRecargo(2404530, "10.00", venc, d("2027-01-20"))).toEqual({ meses: 2, recargo: 480906 });
    // 2.404.530 * 10% = 240.453 centavos -> $ 2.404,53
    expect(pesos(240453)).toBe("$ 2.404,53");
  });

  it("recargo redondea al centavo", () => {
    // 10,05 * 10% = 1,005 -> 1,01
    expect(calcularRecargo(1005, 10, venc, d("2026-12-11")).recargo).toBe(101);
  });

  it("vencimiento por defecto: día 10 del mes siguiente (con cambio de año)", () => {
    expect(vencimientoPorDefecto(11, 2026, 10).toISOString().slice(0, 10)).toBe("2026-12-10");
    expect(vencimientoPorDefecto(12, 2026, 10).toISOString().slice(0, 10)).toBe("2027-01-10");
    expect(vencimientoPorDefecto(1, 2027, 31).toISOString().slice(0, 10)).toBe("2027-02-28");
  });
});

describe("estado de cuota", () => {
  it("pendiente / parcial / pagado", () => {
    expect(estadoCuota(2404530, 0)).toBe("PENDIENTE");
    expect(estadoCuota(2404530, 1000000)).toBe("PARCIAL");
    expect(estadoCuota(2404530, 2404530)).toBe("PAGADO");
  });
});

describe("duplicar gastos al mes siguiente", () => {
  const nov = { mes: 11, anio: 2026 };
  const dic = { mes: 12, anio: 2026 };
  it("avanza cupones y períodos", () => {
    expect(avanzarDescripcion("Seguro Edificio SAN CRISTOBAL SEGURO cupón 2/3", nov, dic))
      .toBe("Seguro Edificio SAN CRISTOBAL SEGURO cupón 3/3");
    expect(avanzarDescripcion("Seguro cupón 3/3", nov, dic)).toBe("Seguro cupón 3/3");
    expect(avanzarDescripcion("Ejesa Periodo 11/2026", nov, dic)).toBe("Ejesa Periodo 12/2026");
    expect(avanzarDescripcion("Ejesa Periodo 12/2026", dic, { mes: 1, anio: 2027 })).toBe("Ejesa Periodo 01/2027");
  });
  it("no toca otras fracciones (ej. MES + SAC 11/12)", () => {
    expect(avanzarDescripcion("Servicio de Limpieza Sra. Azucena MAMANI MES + SAC 11/12", nov, dic))
      .toBe("Servicio de Limpieza Sra. Azucena MAMANI MES + SAC 11/12");
  });
});

describe("formato es-AR", () => {
  it("formatea moneda y porcentaje", () => {
    expect(pesos(119195000)).toBe("$ 1.191.950,00");
    expect(pesos(0)).toBe("$ 0,00");
    expect(porcentaje("1.8100")).toBe("1,81%");
  });
});

import { parsearMonto, parsearPorcentual } from "../src/lib/formato";
describe("parseo de montos ingresados", () => {
  it("acepta formatos argentinos e internacionales", () => {
    expect(parsearMonto("1.191.950,00")).toBe("1191950.00");
    expect(parsearMonto("$ 2.471,00")).toBe("2471.00");
    expect(parsearMonto("200.000")).toBe("200000.00");
    expect(parsearMonto("1191950.5")).toBe("1191950.50");
    expect(parsearMonto("2471")).toBe("2471.00");
    expect(() => parsearMonto("abc")).toThrow();
    expect(parsearPorcentual("1,81%")).toBe("1.8100");
  });
});

import { gastosDeUnidad, nombreArchivo } from "../src/lib/calculos";

describe("gastos comunes por piso o unidad", () => {
  const gastos = [
    { d: "Honorarios", monto: 20000000, excluidas: [] as string[] },
    { d: "Ascensor", monto: 99195000, excluidas: ["pb1", "pb2"] },
  ];
  it("una unidad sin exclusiones paga todos los gastos", () => {
    const r = gastosDeUnidad(gastos, "u212");
    expect(r.base).toBe(119195000);
    expect(prorratear(r.base, 18100)).toBe(2157430); // 1.191.950,00 × 1,81% = 21.574,30
  });
  it("una unidad excluida no paga ese gasto: la base se reduce", () => {
    const r = gastosDeUnidad(gastos, "pb1");
    expect(r.gastos.map((g) => g.d)).toEqual(["Honorarios"]);
    expect(r.base).toBe(20000000);
    expect(prorratear(r.base, 18100)).toBe(362000);
  });
});

describe("nombres de PDF y recibo", () => {
  it("arma un nombre de archivo legible y seguro", () => {
    expect(nombreArchivo("Expensas", "Noviembre 2026", "UF 2°01", "LUNA GABRIELA")).toBe(
      "Expensas - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf",
    );
    expect(nombreArchivo("Recibo 000001", null, "UF 1°02", "A/B")).toBe("Recibo 000001 - UF 1-02 - A B.pdf");
  });
});

import { compatLibpq } from "../src/lib/conexion";

describe("conexión a la base", () => {
  it("con sslmode=require (Supabase) usa la semántica de libpq: cifra sin verificar la CA", () => {
    expect(compatLibpq("postgres://u:p@h:6543/postgres?sslmode=require&pgbouncer=true")).toBe(
      "postgres://u:p@h:6543/postgres?sslmode=require&pgbouncer=true&uselibpqcompat=true",
    );
    expect(compatLibpq("postgresql://postgres:postgres@localhost:5432/expensas")).toBe("postgresql://postgres:postgres@localhost:5432/expensas");
  });
});
