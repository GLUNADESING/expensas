# Arquitectura – Sistema de Expensas (Edificio SELIN ISSA)

## Stack
| Capa | Tecnología |
|---|---|
| Web (frontend + backend) | **Next.js 16** (App Router, Server Components, Server Actions), TypeScript |
| Estilos | Tailwind CSS 4 |
| Base de datos | **PostgreSQL 16** |
| ORM / migraciones | **Prisma 7** (cliente sin motor Rust, adaptador `@prisma/adapter-pg`) |
| PDF | `@react-pdf/renderer` (generado en el servidor, en rutas `/api/pdf/...`) |
| Tests | Vitest |

No hay una API REST separada: las pantallas son Server Components que leen de Prisma, y los formularios
llaman a **Server Actions** (`src/app/acciones.ts`). Solo los PDF se sirven por rutas HTTP (`route.ts`).

```
Navegador ──form/Server Action──▶ acciones.ts ──▶ servicios.ts ──▶ Prisma ──▶ PostgreSQL
    ▲                                   │
    └──── Server Components (páginas) ◀─┘   /api/pdf/* ──▶ pdf.tsx (react-pdf)
                         ▲
                lib/calculos.ts  (lógica pura: prorrateo, redondeo, mora; con tests)
```

## Estructura de carpetas
```
prisma/
  schema.prisma          Modelos
  migrations/            Migraciones SQL
  seed.ts                Datos iniciales (SELIN ISSA, 2°12, Noviembre/2026)
src/
  lib/
    calculos.ts          ★ Lógica de negocio PURA (centavos enteros, BigInt para redondeo)
    formato.ts           Formato es-AR ($ 1.191.950,00) y parseo de montos ingresados
    servicios.ts         Generar cuotas, crear/duplicar liquidación, datos de comprobantes
    consultas.ts         Resúmenes (recaudado, pendiente, morosos, mora sugerida)
    recibos.ts           Datos del recibo de pago
    pdf.tsx              Plantillas PDF (comprobante A4, recibo A5)
    db.ts                Cliente Prisma
  app/
    page.tsx                         Dashboard
    unidades/                        ABM de unidades funcionales
    liquidaciones/                   Lista + nueva (con duplicado del mes anterior)
    liquidaciones/[id]/              Gastos comunes, adicionales, generar/cerrar, resultado
    liquidaciones/[id]/imprimir/     Todos los comprobantes (vista impresión)
    comprobantes/[id]/               Comprobante individual (vista impresión)
    cobranzas/                       Pagos rápidos, saldo, mora
    recibos/[id]/                    Recibo de pago (vista impresión)
    configuracion/                   Datos del edificio, banco, vencimiento, % recargo
    api/pdf/{cuota,liquidacion,recibo}/[id]/route.ts   PDFs
    acciones.ts                      Server Actions (todas las escrituras)
  components/                        UI (Comprobante, FormPago, SelectorUnidades, ...)
tests/calculos.test.ts               Pruebas unitarias
```

## Modelo de datos (Prisma)

```
Configuracion (1 fila)
Unidad ──< Cuota >── Liquidacion ──< GastoComun
  │          │            └──< ConceptoAdicional ──< ConceptoAdicionalUnidad >── Unidad
  │          └──< Pago
```

| Modelo | Campos clave | Notas |
|---|---|---|
| `Configuracion` | nombreEdificio, administrador, telefonoAdmin, banco, numeroCuenta, cbu, alias, diaVencimiento (10), recargoMensualPct (10), leyenda | Una sola fila (`id = 1`) |
| `Unidad` | piso, departamento (único juntos → `2°12`), propietario, inquilino, porcentual `Decimal(7,4)`, activa | La baja de una unidad con historial la marca inactiva |
| `Liquidacion` | mes, anio (único juntos), fechaVencimiento, estado `BORRADOR/CERRADA`, generadaAt | |
| `GastoComun` | descripcion, monto `Decimal(14,2)`, orden | Se prorratea por porcentual |
| `ConceptoAdicional` | descripcion, montoDefault | Fuera del porcentual |
| `ConceptoAdicionalUnidad` | concepto, unidad, monto | Asignación a una o varias unidades, con monto individual opcional |
| `Cuota` | porcentual, expensasComunes, adicionales, recargo, saldoAFavor, total, estado `PENDIENTE/PARCIAL/PAGADO`, detalleAdicionales (JSON) | **Foto** del cálculo: si después cambia el porcentual de la unidad, las liquidaciones cerradas no cambian |
| `Pago` | numero (autoincremental → Nº de recibo), fecha, monto, medio, comprobante, observaciones | Se admiten pagos parciales |

## Reglas de cálculo (`src/lib/calculos.ts`)
- Todo se calcula en **centavos enteros**; los porcentuales se escalan ×10.000 (1,81% → 18100). No se usa coma flotante.
- `Expensas comunes = round_half_up(TotalGastos × porcentual / 100)` → `1.191.950,00 × 1,81% = 21.574,295 → $ 21.574,30`.
- `Total = comunes + adicionales + recargo − saldo a favor` (nunca negativo) → `21.574,30 + 2.471,00 = $ 24.045,30`.
- **Vencimiento por defecto**: el día configurado (10) del **mes siguiente** al período (Noviembre/2026 vence el 10/12/2026). Se puede cambiar en cada liquidación.
- **Mora**: recargo simple del `% mensual` sobre (comunes + adicionales), por cada mes o fracción iniciada después del vencimiento.
  Pagado hasta el 10/12 → 0%; del 11/12 al 10/01 → 10%; del 11/01 al 10/02 → 20%; etc.
  Al registrar un pago se **sugiere** el recargo según la fecha (se puede destildar o ajustar a mano).
- **Saldo a favor**: al generar una liquidación, si en el período anterior la unidad pagó de más, el excedente se sugiere como saldo a favor. Es editable.
- **Duplicar mes anterior**: copia gastos y conceptos adicionales con sus unidades; avanza `cupón 2/3 → 3/3` / `cuota n/m` y `Periodo 11/2026 → 12/2026`. No toca otras fracciones (ej. `SAC 11/12`).
