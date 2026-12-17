import type { Centavos } from "./calculos";

const fmtMoneda = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 119195000 -> "$ 1.191.950,00" */
export function pesos(c: Centavos): string {
  const s = fmtMoneda.format(Math.abs(c) / 100);
  return `${c < 0 ? "-" : ""}$ ${s}`;
}

/** 18100 (escalado x10^4) o "1.81" -> "1,81%" */
export function porcentaje(valor: number | string | { toString(): string }): string {
  const n = Number(valor.toString());
  return `${new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(n)}%`;
}

export function fecha(d: Date | null | undefined): string {
  if (!d) return "—";
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/** Date -> "2026-12-10" para <input type="date"> */
export function fechaInput(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

/**
 * Interpreta montos escritos a mano: "1.191.950,00", "1191950.00", "200.000", "2471", "$ 2.471,00".
 * Devuelve string decimal normalizado ("1191950.00") o lanza error.
 */
export function parsearMonto(entrada: string): string {
  let s = entrada.replace(/\$|\s/g, "");
  if (s === "") throw new Error("Monto vacío");
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if ((s.match(/\./g) ?? []).length > 1 || /^-?\d{1,3}\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error(`Monto inválido: "${entrada}"`);
  return Number(s).toFixed(2);
}

/** Igual que parsearMonto pero para porcentuales: "1,81" -> "1.8100" */
export function parsearPorcentual(entrada: string): string {
  const s = entrada.replace(/%|\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`Porcentual inválido: "${entrada}"`);
  return Number(s).toFixed(4);
}
