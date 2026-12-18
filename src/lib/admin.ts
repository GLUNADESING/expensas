import "server-only";

/** Datos con que nace un edificio nuevo (se completan después en Ajustes). */
export function edificioNuevo(nombre: string, direccion: string | null) {
  return {
    nombreEdificio: nombre, direccion, administrador: "", telefonoAdmin: "", banco: "", numeroCuenta: "", cbu: "", alias: "",
    diaVencimiento: 10, recargoMensualPct: "10",
    leyenda: "Pasado el vencimiento se aplicará un recargo del 10% mensual sobre el saldo adeudado.",
  };
}

export function textoCorto(v: unknown, campo: string, max = 120, obligatorio = true): string | null {
  if (v == null || v === "") {
    if (obligatorio) throw new Error(`Falta ${campo}.`);
    return null;
  }
  if (typeof v !== "string" || v.trim().length > max) throw new Error(`${campo} no es válido.`);
  const s = v.trim();
  if (!s && obligatorio) throw new Error(`Falta ${campo}.`);
  return s || null;
}

/** Errores de validación como 400 (los demás, 500 vía respuestaError). */
export function error400(e: unknown) {
  if (e instanceof Error && /^(Falta|.* no es válido|La contraseña|El email|Ya existe|No se puede|No podés)/.test(e.message)) {
    return Response.json({ error: e.message }, { status: 400 });
  }
  return null;
}
