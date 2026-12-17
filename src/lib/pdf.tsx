import "server-only";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";

// Sin guionado automático (evita cortar CBU/alias)
Font.registerHyphenationCallback((palabra) => [palabra]);
import { nombrePeriodo } from "./calculos";
import { fecha, pesos, porcentaje } from "./formato";
import type { ConfigEdificio, DatosComprobante } from "./servicios";
import type { DatosRecibo } from "./recibos";

const s = StyleSheet.create({
  page: { padding: 32, fontSize: 9.5, fontFamily: "Helvetica", color: "#0f172a" },
  header: { borderBottomWidth: 2, borderBottomColor: "#0f172a", paddingBottom: 8, alignItems: "center" },
  h1: { fontSize: 16, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1 },
  sub: { fontSize: 10.5, fontFamily: "Helvetica-Bold", marginTop: 3 },
  small: { fontSize: 8, color: "#475569" },
  unidad: { flexDirection: "row", marginTop: 12, borderWidth: 1, borderColor: "#cbd5e1", backgroundColor: "#f8fafc", padding: 8 },
  unidadCod: { width: 80, alignItems: "center", justifyContent: "center", borderRightWidth: 1, borderRightColor: "#cbd5e1", marginRight: 10 },
  codigo: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3.5, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  rowDot: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5, borderBottomWidth: 0.5, borderBottomColor: "#cbd5e1", borderBottomStyle: "dotted" },
  bold: { fontFamily: "Helvetica-Bold" },
  total: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#0f172a", color: "white", paddingVertical: 7, paddingHorizontal: 10, marginTop: 6 },
  totalTxt: { fontFamily: "Helvetica-Bold", fontSize: 11, letterSpacing: 1 },
  totalNum: { fontFamily: "Helvetica-Bold", fontSize: 15 },
  seccion: { marginTop: 16, fontSize: 8.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1, borderBottomWidth: 1, borderBottomColor: "#64748b", paddingBottom: 2, marginBottom: 2 },
  footer: { marginTop: 18, borderTopWidth: 2, borderTopColor: "#0f172a", paddingTop: 6, fontSize: 8.5, gap: 4 },
  banco: { backgroundColor: "#f1f5f9", padding: 6 },
  sello: { position: "absolute", top: 22, right: 30, borderWidth: 3, borderColor: "#059669", color: "#059669", fontSize: 16, fontFamily: "Helvetica-Bold", paddingHorizontal: 8, paddingVertical: 2, transform: "rotate(-12deg)", opacity: 0.7, letterSpacing: 3 },
});

function PaginaComprobante({ c, config, observaciones }: { c: DatosComprobante; config: ConfigEdificio; observaciones?: string | null }) {
  return (
    <Page size="A4" style={s.page}>
      {c.estado === "PAGADO" && <Text style={s.sello}>PAGADO</Text>}
      <View style={s.header}>
        <Text style={s.h1}>{config.nombreEdificio}</Text>
        {config.direccion ? <Text style={s.small}>{config.direccion}</Text> : null}
        <Text style={s.sub}>LIQUIDACIÓN DE EXPENSAS — {nombrePeriodo(c.mes, c.anio).toUpperCase()}</Text>
      </View>

      <View style={s.unidad}>
        <View style={s.unidadCod}>
          <Text style={s.small}>UNIDAD</Text>
          <Text style={s.codigo}>{c.codigo}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text>Propietario/s: <Text style={s.bold}>{c.propietario}</Text></Text>
          <Text>Inquilino: {c.inquilino || "—"}</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 3 }}>
          <Text>Porcentual: <Text style={s.bold}>{porcentaje(c.porcentual)}</Text></Text>
          <Text>Vencimiento: <Text style={s.bold}>{fecha(c.vencimiento)}</Text></Text>
        </View>
      </View>

      <View style={{ marginTop: 12 }}>
        <View style={s.row}>
          <Text>Expensas comunes del mes ({porcentaje(c.porcentual)} s/ {pesos(c.totalGastos)})</Text>
          <Text>{pesos(c.expensasComunes)}</Text>
        </View>
        {c.adicionales.map((a, i) => (
          <View key={i} style={s.row}><Text>{a.descripcion}</Text><Text>{pesos(a.monto)}</Text></View>
        ))}
        {c.recargo > 0 && <View style={s.row}><Text>Recargo por mora</Text><Text>{pesos(c.recargo)}</Text></View>}
        {c.saldoAFavor > 0 && <View style={s.row}><Text>Saldo a favor (período anterior)</Text><Text>- {pesos(c.saldoAFavor)}</Text></View>}
        <View style={s.total}>
          <Text style={s.totalTxt}>TOTAL A PAGAR</Text>
          <Text style={s.totalNum}>{pesos(c.total)}</Text>
        </View>
        {c.pagado > 0 && (
          <Text style={[s.small, { textAlign: "right", marginTop: 3 }]}>Pagado: {pesos(c.pagado)} · Saldo: {pesos(Math.max(0, c.total - c.pagado))}</Text>
        )}
      </View>

      <Text style={s.seccion}>Gastos efectuados en el mes</Text>
      {c.gastos.map((g, i) => (
        <View key={i} style={s.rowDot}><Text style={{ maxWidth: 400 }}>{g.descripcion}</Text><Text>{pesos(g.monto)}</Text></View>
      ))}
      <View style={[s.row, { borderBottomWidth: 0, marginTop: 3 }]}>
        <Text style={s.bold}>TOTAL GASTOS A LIQUIDAR</Text><Text style={s.bold}>{pesos(c.totalGastos)}</Text>
      </View>

      {observaciones ? <Text style={{ marginTop: 8, borderWidth: 0.5, borderColor: "#cbd5e1", padding: 5, fontSize: 8.5 }}>{observaciones}</Text> : null}

      <View style={s.footer}>
        <Text style={s.bold}>{config.leyenda}</Text>
        <Text>Administrador: <Text style={s.bold}>{config.administrador}</Text> — Cel: {config.telefonoAdmin}</Text>
        <Text style={s.banco}>
          <Text style={s.bold}>Datos para transferencia: </Text>
          {config.banco} — Nº CUENTA {config.numeroCuenta} — CBU {config.cbu} — ALIAS: <Text style={s.bold}>{config.alias}</Text>
        </Text>
      </View>
    </Page>
  );
}

export function pdfComprobantes(cuotas: DatosComprobante[], config: ConfigEdificio, observaciones?: string | null) {
  return renderToBuffer(
    <Document title={`Expensas ${config.nombreEdificio}`} author={config.administrador}>
      {cuotas.map((c) => <PaginaComprobante key={c.id} c={c} config={config} observaciones={observaciones} />)}
    </Document>,
  );
}

export function pdfRecibo(r: DatosRecibo) {
  const fila = (l: string, v: string) => <View style={s.row}><Text>{l}</Text><Text>{v}</Text></View>;
  return renderToBuffer(
    <Document title={`Recibo ${r.numero}`}>
      <Page size="A5" orientation="landscape" style={s.page}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: "#0f172a", paddingBottom: 6 }}>
          <View>
            <Text style={s.h1}>{r.config.nombreEdificio}</Text>
            <Text style={s.small}>Administración: {r.config.administrador} — Cel: {r.config.telefonoAdmin}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[s.bold, { fontSize: 12 }]}>RECIBO DE PAGO</Text>
            <Text>Nº {String(r.numero).padStart(6, "0")}</Text>
            <Text>Fecha: {fecha(r.fecha)}</Text>
          </View>
        </View>
        <Text style={{ marginTop: 10, lineHeight: 1.5 }}>
          Recibimos de <Text style={s.bold}>{r.inquilino || r.propietario}</Text>{r.inquilino ? ` (propietario: ${r.propietario})` : ""}, unidad{" "}
          <Text style={s.bold}>{r.codigo}</Text>, la suma de <Text style={s.bold}>{pesos(r.monto)}</Text> en concepto de expensas del período{" "}
          <Text style={s.bold}>{nombrePeriodo(r.mes, r.anio)}</Text>{r.medio ? `, abonado por ${r.medio.toLowerCase()}` : ""}
          {r.comprobante ? ` (comprobante ${r.comprobante})` : ""}.
        </Text>
        <View style={{ marginTop: 8 }}>
          {fila("Expensas comunes", pesos(r.expensasComunes))}
          {r.adicionales > 0 && fila("Conceptos adicionales", pesos(r.adicionales))}
          {r.recargo > 0 && fila("Recargo por mora", pesos(r.recargo))}
          {r.saldoAFavor > 0 && fila("Saldo a favor aplicado", `- ${pesos(r.saldoAFavor)}`)}
          {fila("Total del período", pesos(r.total))}
        </View>
        <View style={[s.total, { backgroundColor: "#047857" }]}>
          <Text style={s.totalTxt}>IMPORTE RECIBIDO</Text><Text style={s.totalNum}>{pesos(r.monto)}</Text>
        </View>
        <Text style={{ textAlign: "right", marginTop: 4 }}>
          {r.saldoRestante > 0 ? `Saldo pendiente del período: ${pesos(r.saldoRestante)}` : "Período cancelado en su totalidad."}
        </Text>
        {r.observaciones ? <Text style={[s.small, { marginTop: 4 }]}>Obs.: {r.observaciones}</Text> : null}
        <View style={{ marginTop: 30, alignSelf: "flex-end", width: 180, borderTopWidth: 0.7, borderTopColor: "#64748b", paddingTop: 2, alignItems: "center" }}>
          <Text style={s.small}>{r.config.administrador}</Text><Text style={s.small}>Administración</Text>
        </View>
      </Page>
    </Document>,
  );
}

export function respuestaPdf(buf: Buffer, nombre: string, descargar: boolean) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      // filename= ASCII de respaldo y filename* en UTF-8 para nombres con acentos o Ñ
      "Content-Disposition": `${descargar ? "attachment" : "inline"}; filename="${nombre.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
    },
  });
}
