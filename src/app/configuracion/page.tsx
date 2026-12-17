import { obtenerConfig } from "@/lib/servicios";
import { guardarConfiguracion } from "@/app/acciones";
import { Aviso, Titulo } from "@/components/ui";

export default async function Configuracion({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const c = await obtenerConfig();
  const campo = (name: keyof typeof c, label: string, extra: string = "") => (
    <div className={extra}>
      <label className="label">{label}</label>
      <input className="input" name={name} defaultValue={String(c[name] ?? "")} />
    </div>
  );
  return (
    <>
      <Titulo sub="Datos que se imprimen en comprobantes y recibos">Configuración</Titulo>
      {error && <Aviso tono="error">{error}</Aviso>}
      {ok && <Aviso tono="ok">Configuración guardada.</Aviso>}
      <form action={guardarConfiguracion} className="card grid grid-cols-1 gap-4 md:grid-cols-4">
        <h2 className="font-semibold md:col-span-4">Edificio y administración</h2>
        {campo("nombreEdificio", "Nombre del edificio", "md:col-span-2")}
        {campo("direccion", "Dirección", "md:col-span-2")}
        {campo("administrador", "Administrador", "md:col-span-2")}
        {campo("telefonoAdmin", "Celular administrador", "md:col-span-2")}
        <h2 className="mt-2 font-semibold md:col-span-4">Datos bancarios</h2>
        {campo("banco", "Banco")}
        {campo("numeroCuenta", "Nº de cuenta")}
        {campo("cbu", "CBU")}
        {campo("alias", "Alias")}
        <h2 className="mt-2 font-semibold md:col-span-4">Vencimiento y mora</h2>
        <div>
          <label className="label">Día de vencimiento</label>
          <input className="input" name="diaVencimiento" type="number" min={1} max={31} defaultValue={c.diaVencimiento} />
        </div>
        <div>
          <label className="label">Recargo mensual por mora (%)</label>
          <input className="input" name="recargoMensualPct" defaultValue={Number(c.recargoMensualPct).toString().replace(".", ",")} />
        </div>
        <div className="md:col-span-4">
          <label className="label">Leyenda del comprobante</label>
          <textarea className="input" name="leyenda" rows={2} defaultValue={c.leyenda} />
        </div>
        <p className="text-xs text-slate-500 md:col-span-3">
          El día de vencimiento se usa como valor por defecto al crear nuevas liquidaciones (vence ese día del mes siguiente al período).
          Cada liquidación puede ajustar su propia fecha.
        </p>
        <div className="flex justify-end"><button className="btn-primario">Guardar</button></div>
      </form>
    </>
  );
}
