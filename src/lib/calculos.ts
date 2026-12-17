/**
 * Lógica de negocio pura (sin base de datos) para la liquidación de expensas.
 * Todos los montos se manejan en CENTAVOS enteros para evitar errores de coma flotante.
 * Los porcentuales se manejan en "diezmilésimos de punto porcentual" (1,81% -> 18100).
 */

export type Centavos = number;

/** Convierte un valor decimal (número, string "1191950.00" o Prisma.Decimal) a centavos. */
export function aCentavos(valor: number | string | { toString(): string }): Centavos {
  const s = typeof valor === "number" ? valor.toFixed(2) : valor.toString();
  return decimalStrAEscalado(s, 2);
}

/** Convierte un porcentual ("1.81", 1.81 o Decimal) a entero escalado x10.000 (1,81 -> 18100). */
export function porcentualAEscalado(valor: number | string | { toString(): string }): number {
  const s = typeof valor === "number" ? valor.toFixed(4) : valor.toString();
  return decimalStrAEscalado(s, 4);
}

function decimalStrAEscalado(s: string, decimales: number): number {
  const t = s.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`Número inválido: "${s}"`);
  const negativo = t.startsWith("-");
  const [ent, frac = ""] = t.replace("-", "").split(".");
  // Redondeo half-up si hay más decimales que la escala
  const fracPad = (frac + "0".repeat(decimales + 1)).slice(0, decimales + 1);
  let n = BigInt(ent) * 10n ** BigInt(decimales) + BigInt(fracPad.slice(0, decimales) || "0");
  if (Number(fracPad[decimales]) >= 5) n += 1n;
  return Number(negativo ? -n : n);
}

/** Centavos -> string decimal "21574.30" (para guardar en Decimal de Postgres). */
export function centavosADecimal(c: Centavos): string {
  const neg = c < 0;
  const abs = Math.abs(c);
  return `${neg ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** División entera de BigInt con redondeo half-up (alejándose de cero). */
function dividirRedondeando(num: bigint, den: bigint): bigint {
  const neg = num < 0n !== den < 0n;
  const a = num < 0n ? -num : num;
  const b = den < 0n ? -den : den;
  const q = (a * 2n + b) / (2n * b);
  return neg ? -q : q;
}

/** Suma de una lista de montos en centavos. */
export function sumar(montos: Centavos[]): Centavos {
  return montos.reduce((a, b) => a + b, 0);
}

/**
 * Expensas comunes de una unidad = Total gastos * porcentual / 100, redondeado al centavo (half-up).
 * Ej: 1.191.950,00 * 1,81% = 21.574,295 -> 21.574,30
 */
export function prorratear(totalGastos: Centavos, porcentualEscalado: number): Centavos {
  // centavos * (pct * 10^4) / (100 * 10^4)
  return Number(dividirRedondeando(BigInt(totalGastos) * BigInt(porcentualEscalado), 1_000_000n));
}

/** Total a pagar = comunes + adicionales + recargo - saldo a favor (nunca negativo). */
export function totalAPagar(p: {
  expensasComunes: Centavos;
  adicionales: Centavos;
  recargo?: Centavos;
  saldoAFavor?: Centavos;
}): Centavos {
  const t = p.expensasComunes + p.adicionales + (p.recargo ?? 0) - (p.saldoAFavor ?? 0);
  return Math.max(0, t);
}

/** Fecha de vencimiento por defecto: el `dia` del mes siguiente al período liquidado. */
export function vencimientoPorDefecto(mes: number, anio: number, dia: number): Date {
  const m = mes === 12 ? 1 : mes + 1;
  const a = mes === 12 ? anio + 1 : anio;
  const ultimoDia = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1, Math.min(dia, ultimoDia)));
}

/** Normaliza a fecha (UTC, sin hora) para comparar días calendario. */
function soloFecha(d: Date): { y: number; m: number; d: number } {
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
}

/**
 * Meses de mora (recargo simple, por mes o fracción iniciado):
 *  - Pagado hasta el día de vencimiento inclusive -> 0
 *  - Del día siguiente al vencimiento hasta el mismo día del mes siguiente -> 1
 *  - etc.
 */
export function mesesDeMora(vencimiento: Date, fechaPago: Date): number {
  const v = soloFecha(vencimiento);
  const p = soloFecha(fechaPago);
  const vNum = Date.UTC(v.y, v.m, v.d);
  const pNum = Date.UTC(p.y, p.m, p.d);
  if (pNum <= vNum) return 0;
  let meses = (p.y - v.y) * 12 + (p.m - v.m);
  if (p.d > v.d) meses += 1;
  return Math.max(1, meses);
}

/**
 * Recargo sugerido = base * (% mensual / 100) * meses de mora, redondeado al centavo.
 * La base es expensas comunes + adicionales del período.
 */
export function calcularRecargo(
  base: Centavos,
  recargoMensualPct: number | string | { toString(): string },
  vencimiento: Date,
  fechaPago: Date,
): { meses: number; recargo: Centavos } {
  const meses = mesesDeMora(vencimiento, fechaPago);
  if (meses === 0) return { meses, recargo: 0 };
  const pct = porcentualAEscalado(recargoMensualPct); // 10% -> 100000
  const recargo = Number(dividirRedondeando(BigInt(base) * BigInt(pct) * BigInt(meses), 1_000_000n));
  return { meses, recargo };
}

/** Estado de una cuota según lo pagado. */
export function estadoCuota(total: Centavos, pagado: Centavos): "PENDIENTE" | "PARCIAL" | "PAGADO" {
  if (pagado <= 0) return total <= 0 ? "PAGADO" : "PENDIENTE";
  return pagado >= total ? "PAGADO" : "PARCIAL";
}

export const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function nombrePeriodo(mes: number, anio: number): string {
  return `${MESES[mes - 1]} / ${anio}`;
}

/**
 * Al duplicar un gasto al mes siguiente:
 *  - "cupón 2/3" o "cuota 2/3" -> "cupón 3/3" (no pasa del total)
 *  - "Periodo 11/2026" (mm/aaaa igual al período origen) -> período destino
 */
export function avanzarDescripcion(
  descripcion: string,
  origen: { mes: number; anio: number },
  destino: { mes: number; anio: number },
): string {
  let s = descripcion.replace(
    /(cup[oó]n|cuota)(\s*)(\d+)(\s*\/\s*)(\d+)/gi,
    (_m, palabra, esp, n, sep, total) => {
      const nn = Math.min(Number(n) + 1, Number(total));
      return `${palabra}${esp}${nn}${sep}${total}`;
    },
  );
  s = s.replace(/\b(\d{1,2})\/(\d{4})\b/g, (m, mm, aaaa) =>
    Number(mm) === origen.mes && Number(aaaa) === origen.anio
      ? `${String(destino.mes).padStart(2, "0")}/${destino.anio}`
      : m,
  );
  return s;
}

/** Código de la unidad, ej. piso 2 depto "12" -> "2°12" */
export function codigoUnidad(piso: number, departamento: string): string {
  return `${piso}°${departamento}`;
}

/**
 * Gastos comunes que paga una unidad: por defecto todos; se omiten los gastos que la excluyen
 * (ej. un gasto asignado solo a ciertos pisos). La unidad paga la suma de esos gastos por su porcentual.
 */
export function gastosDeUnidad<G extends { monto: Centavos; excluidas: readonly string[] }>(
  gastos: readonly G[],
  unidadId: string,
): { gastos: G[]; base: Centavos } {
  const propios = gastos.filter((g) => !g.excluidas.includes(unidadId));
  return { gastos: propios, base: sumar(propios.map((g) => g.monto)) };
}

/**
 * Nombre de archivo legible para un PDF, ej.
 * nombreArchivo("Expensas", "Noviembre 2026", "UF 2°01", "LUNA GABRIELA") -> "Expensas - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf"
 */
export function nombreArchivo(...partes: (string | null | undefined)[]): string {
  return (
    partes
      .filter(Boolean)
      .join(" - ")
      .replace(/°/g, "-")
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() + ".pdf"
  );
}

