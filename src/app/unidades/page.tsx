import Link from "next/link";
import { prisma } from "@/lib/db";
import { ordenarUnidades } from "@/lib/servicios";
import { codigoUnidad } from "@/lib/calculos";
import { porcentaje } from "@/lib/formato";
import { Aviso, Titulo } from "@/components/ui";
import { FormUnidad } from "@/components/FormUnidad";

export default async function Unidades({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const unidades = ordenarUnidades(await prisma.unidad.findMany());
  const suma = unidades.filter((u) => u.activa).reduce((a, u) => a + Number(u.porcentual), 0);
  const ok = Math.abs(suma - 100) < 0.0001;

  return (
    <>
      <Titulo sub="Departamentos, propietarios, inquilinos y porcentual de participación">Unidades funcionales</Titulo>
      {error && <Aviso tono="error">{error}</Aviso>}
      <Aviso tono={ok ? "ok" : "alerta"}>
        Suma de porcentuales (unidades activas): <b>{porcentaje(suma.toFixed(4))}</b>
        {!ok && " — debería sumar 100% para que se reparta el total de los gastos."}
      </Aviso>
      <section className="card mb-6">
        <h2 className="mb-3 font-semibold">Nueva unidad</h2>
        <FormUnidad />
      </section>
      <section className="card overflow-x-auto p-0">
        <table className="tabla">
          <thead><tr><th>Unidad</th><th>Propietario/s</th><th>Inquilino</th><th className="num">Porcentual</th><th>Contacto propietario</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {unidades.length === 0 && <tr><td colSpan={7} className="text-slate-500">Sin unidades cargadas.</td></tr>}
            {unidades.map((u) => (
              <tr key={u.id} className={u.activa ? "" : "text-slate-400"}>
                <td className="font-semibold">{codigoUnidad(u.piso, u.departamento)}</td>
                <td>{u.propietario}</td>
                <td>{u.inquilino ?? "—"}{u.telefonoInquilino && <div className="text-xs text-slate-500">Tel.: <a className="hover:underline" href={`tel:${u.telefonoInquilino.replace(/[^\d+]/g, "")}`}>{u.telefonoInquilino}</a></div>}</td>
                <td className="num">{porcentaje(u.porcentual)}</td>
                <td className="text-xs">{[u.email, u.telefono && `Tel. prop.: ${u.telefono}`].filter(Boolean).join(" · ") || "—"}</td>
                <td>{u.activa ? "Activa" : "Inactiva"}</td>
                <td className="text-right"><Link className="text-marca-600 hover:underline" href={`/unidades/${u.id}`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
