import { guardarUnidad } from "@/app/acciones";
import type { Unidad } from "@/generated/prisma/client";

export function FormUnidad({ unidad }: { unidad?: Unidad }) {
  return (
    <form action={guardarUnidad} className="grid grid-cols-2 gap-3 md:grid-cols-6">
      {unidad && <input type="hidden" name="id" value={unidad.id} />}
      <div><label className="label">Piso</label><input className="input" name="piso" type="number" required defaultValue={unidad?.piso} /></div>
      <div><label className="label">Departamento</label><input className="input" name="departamento" required defaultValue={unidad?.departamento} placeholder="12" /></div>
      <div className="col-span-2"><label className="label">Propietario/s</label><input className="input" name="propietario" required defaultValue={unidad?.propietario} /></div>
      <div className="col-span-2"><label className="label">Inquilino</label><input className="input" name="inquilino" defaultValue={unidad?.inquilino ?? ""} /></div>
      <div><label className="label">Teléfono inquilino</label><input className="input" name="telefonoInquilino" type="tel" placeholder="388 1234567" defaultValue={unidad?.telefonoInquilino ?? ""} /></div>
      <div><label className="label">Porcentual (%)</label><input className="input" name="porcentual" required defaultValue={unidad ? Number(unidad.porcentual).toString().replace(".", ",") : ""} placeholder="1,81" /></div>
      <div className="col-span-2"><label className="label">Email</label><input className="input" name="email" type="email" defaultValue={unidad?.email ?? ""} /></div>
      <div><label className="label">Teléfono propietario</label><input className="input" name="telefono" defaultValue={unidad?.telefono ?? ""} /></div>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="activa" defaultChecked={unidad?.activa ?? true} /> Activa</label>
      <div className="flex items-end"><button className="btn-primario w-full">{unidad ? "Guardar cambios" : "Agregar unidad"}</button></div>
    </form>
  );
}
