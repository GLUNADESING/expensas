import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { codigoUnidad } from "@/lib/calculos";
import { Aviso, LinkBoton, Titulo } from "@/components/ui";
import { FormUnidad } from "@/components/FormUnidad";
import { eliminarUnidad } from "@/app/acciones";
import { BotonConfirmar } from "@/components/BotonConfirmar";

export default async function EditarUnidad({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const u = await prisma.unidad.findUnique({ where: { id } });
  if (!u) notFound();
  return (
    <>
      <Titulo acciones={<LinkBoton href="/unidades">Volver</LinkBoton>}>Unidad {codigoUnidad(u.piso, u.departamento)}</Titulo>
      {error && <Aviso tono="error">{error}</Aviso>}
      <section className="card mb-6"><FormUnidad unidad={u} /></section>
      <section className="card">
        <h2 className="mb-2 font-semibold">Dar de baja</h2>
        <p className="mb-3 text-sm text-slate-600">
          Si la unidad figura en liquidaciones cerradas se marca como inactiva (se conserva el historial); si no, se elimina.
        </p>
        <form action={eliminarUnidad}>
          <input type="hidden" name="id" value={u.id} />
          <BotonConfirmar mensaje="¿Dar de baja esta unidad?" className="btn-peligro">Dar de baja / eliminar</BotonConfirmar>
        </form>
      </section>
    </>
  );
}
