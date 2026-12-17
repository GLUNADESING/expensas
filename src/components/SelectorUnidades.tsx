"use client";
import { useRef, useState } from "react";

type U = { id: string; codigo: string; piso: number; monto?: string };

/** Checkboxes de unidades con atajos (todas / ninguna / desde piso N / por piso). Opcionalmente montos individuales. */
export function SelectorUnidades({ unidades, seleccionadas = [], montosIndividuales = false }: { unidades: U[]; seleccionadas?: string[]; montosIndividuales?: boolean }) {
  const [sel, setSel] = useState(new Set(seleccionadas));
  const pisoRef = useRef<HTMLInputElement>(null);
  const set = (ids: string[]) => setSel(new Set(ids));
  const pisos = [...new Set(unidades.map((u) => u.piso))].sort((a, b) => a - b);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <button type="button" className="btn-secundario !py-0.5 !text-xs" onClick={() => set(unidades.map((u) => u.id))}>Todas</button>
        <button type="button" className="btn-secundario !py-0.5 !text-xs" onClick={() => set([])}>Ninguna</button>
        <span className="text-slate-500">Desde piso</span>
        <input ref={pisoRef} type="number" className="input !w-16 !py-0.5 !text-xs" defaultValue={1} />
        <button type="button" className="btn-secundario !py-0.5 !text-xs" onClick={() => set(unidades.filter((u) => u.piso >= Number(pisoRef.current?.value ?? 0)).map((u) => u.id))}>Aplicar</button>
        <span className="ml-auto text-slate-500">{sel.size} seleccionadas</span>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-semibold text-slate-600">Pisos:</span>
        {pisos.map((p) => {
          const ids = unidades.filter((u) => u.piso === p).map((u) => u.id);
          const n = ids.filter((id) => sel.has(id)).length;
          return (
            <label key={p} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={n === ids.length}
                ref={(el) => { if (el) el.indeterminate = n > 0 && n < ids.length; }}
                onChange={() => setSel((s) => { const x = new Set(s); ids.forEach((id) => (n === ids.length ? x.delete(id) : x.add(id))); return x; })}
              />
              {p === 0 ? "PB" : `${p}° piso`}
            </label>
          );
        })}
      </div>
      <div className="grid max-h-60 grid-cols-2 gap-1 overflow-y-auto rounded border border-slate-200 p-2 sm:grid-cols-4 md:grid-cols-6">
        {unidades.map((u) => (
          <label key={u.id} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" name="unidades" value={u.id} checked={sel.has(u.id)} onChange={() => toggle(u.id)} />
            <span className="font-medium">{u.codigo}</span>
            {montosIndividuales && sel.has(u.id) && (
              <input name={`monto_${u.id}`} defaultValue={u.monto} placeholder="monto" className="input !w-24 !px-1 !py-0 !text-xs" />
            )}
          </label>
        ))}
        {unidades.length === 0 && <span className="text-sm text-slate-500">No hay unidades activas.</span>}
      </div>
    </div>
  );
}
