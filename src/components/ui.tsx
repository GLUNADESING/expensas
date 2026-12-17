import Link from "next/link";

export function Titulo({ children, acciones, sub }: { children: React.ReactNode; acciones?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{children}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

const ESTILOS_ESTADO: Record<string, string> = {
  PENDIENTE: "bg-amber-50 text-amber-800 ring-amber-200",
  PARCIAL: "bg-sky-50 text-sky-800 ring-sky-200",
  PAGADO: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  VENCIDO: "bg-red-50 text-red-800 ring-red-200",
  BORRADOR: "bg-slate-100 text-slate-700 ring-slate-200",
  CERRADA: "bg-marca-50 text-marca-800 ring-marca-100",
};
const TEXTO_ESTADO: Record<string, string> = {
  PENDIENTE: "Pendiente", PARCIAL: "Pago parcial", PAGADO: "Pagado", VENCIDO: "Vencido",
  BORRADOR: "Borrador", CERRADA: "Cerrada",
};

export function Estado({ estado }: { estado: string }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ESTILOS_ESTADO[estado] ?? ""}`}>
      {TEXTO_ESTADO[estado] ?? estado}
    </span>
  );
}

export function Kpi({ titulo, valor, detalle, tono = "neutro" }: { titulo: string; valor: string; detalle?: string; tono?: "neutro" | "ok" | "alerta" | "malo" }) {
  const color = { neutro: "text-slate-900", ok: "text-emerald-700", alerta: "text-amber-700", malo: "text-red-700" }[tono];
  return (
    <div className="card">
      <div className="text-xs font-medium tracking-wide text-slate-500 uppercase">{titulo}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>{valor}</div>
      {detalle && <div className="mt-1 text-xs text-slate-500">{detalle}</div>}
    </div>
  );
}

export function Aviso({ children, tono = "info" }: { children: React.ReactNode; tono?: "info" | "alerta" | "error" | "ok" }) {
  const c = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    alerta: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-900",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[tono];
  return <div className={`mb-4 rounded-md border px-4 py-2.5 text-sm ${c}`}>{children}</div>;
}

export function LinkBoton({ href, children, variante = "secundario", target }: { href: string; children: React.ReactNode; variante?: "primario" | "secundario"; target?: string }) {
  return (
    <Link href={href} target={target} className={variante === "primario" ? "btn-primario" : "btn-secundario"}>
      {children}
    </Link>
  );
}
