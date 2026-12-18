# Arquitectura – Sistema de Expensas (varios edificios)

## Stack
| Capa | Tecnología |
|---|---|
| Interfaz | Página única `public/index.html` (HTML + JS sin framework); PDF en el navegador con jsPDF (`public/vendor/`) |
| Administración | `public/admin.html` (edificios y accesos), `public/login.html` |
| Servidor | **Next.js 16** (solo rutas `route.ts` y `proxy.ts`), TypeScript |
| Base de datos | **PostgreSQL** (Supabase en producción) |
| ORM / migraciones | **Prisma 7** (adaptador `@prisma/adapter-pg`) |
| Tests | Vitest |

```
login.html ──POST /api/login──▶ cookie de sesión firmada (usuario, rol, versión)
                                      │
proxy.ts: verifica la firma en cada pedido (sin sesión → /login; /admin solo administradores)
                                      │
index.html ──GET/PUT /api/estado[?edificio=ID]──▶ acceso.ts (usuario activo y su edificio) ──▶ estado.ts ──▶ Prisma
admin.html ──/api/admin/{edificios,usuarios}──▶ acceso.ts (solo ADMIN) ──▶ Prisma
                         ▲
                lib/calculos.ts  (lógica pura: prorrateo, redondeo, mora; con tests)
```

## Estructura de carpetas
```
prisma/
  schema.prisma          Modelos
  migrations/            Migraciones SQL
  seed.ts                Datos iniciales (edificio 1: SELIN ISSA, 2°12, Noviembre/2026)
public/
  index.html             Interfaz de un edificio (Panel, Liquidación, Conceptos, Cobranzas, Unidades, Ajustes)
  admin.html             Administración: edificios y accesos
  login.html             Entrada con email y contraseña
src/
  proxy.ts               Exige sesión en todo (menos /login)
  lib/
    calculos.ts          ★ Lógica de negocio PURA (centavos enteros, BigInt para redondeo)
    estado.ts            Lee y guarda el estado completo de un edificio (con control de pertenencia)
    sesion.ts            Cookie de sesión firmada (HMAC, Web Crypto)
    claves.ts            Hash de contraseñas (scrypt) y validaciones
    acceso.ts            Usuario actual (comprobado en la base) y edificio del pedido
    admin.ts             Ayudas de las rutas de administración
    formato.ts, db.ts, conexion.ts
  app/api/
    login, salir, yo                 Sesión
    estado                           Estado del edificio (GET/PUT)
    admin/edificios[/id]             Alta, lista y baja de edificios
    admin/usuarios[/id]              Alta, lista, cambios y baja de accesos
tests/                   Pruebas unitarias (cálculos, sesión, contraseñas)
```

## Modelo de datos (Prisma)

```
Edificio (tabla Configuracion) ──< Usuario
   ├──< Unidad ──< Cuota >── Liquidacion ──< GastoComun ──< GastoComunExclusion >── Unidad
   │                 │            └──< ConceptoAdicional ──< ConceptoAdicionalUnidad >── Unidad
   ├──< Liquidacion  └──< Pago >── Edificio
```

| Modelo | Campos clave | Notas |
|---|---|---|
| `Edificio` (tabla `Configuracion`) | nombreEdificio, administrador, telefonoAdmin, banco, numeroCuenta, cbu, alias, diaVencimiento (10), recargoMensualPct (10), leyenda, revision | Un registro por edificio. `revision` evita pisar cambios de otra persona |
| `Usuario` | email (único, minúsculas), claveHash (scrypt), rol `ADMIN/EDIFICIO`, edificio, activo, version, ultimoAcceso | `version` sube al cambiar contraseña, desactivar o mover de edificio: cierra sus sesiones |
| `Unidad` | edificio, piso, departamento (únicos juntos por edificio), propietario, inquilino, teléfono inquilino, porcentual `Decimal(7,4)`, activa | |
| `Liquidacion` | edificio, mes, anio (únicos juntos por edificio), fechaVencimiento, estado `BORRADOR/CERRADA` | |
| `GastoComun` | descripcion, monto `Decimal(14,2)`, orden, exclusiones | Se prorratea por porcentual entre las unidades que lo pagan |
| `ConceptoAdicional` | descripcion, montoDefault | Fuera del porcentual |
| `ConceptoAdicionalUnidad` | concepto, unidad, monto | Asignación a una o varias unidades |
| `Cuota` | porcentual, baseGastos, expensasComunes, adicionales, recargo, saldoAFavor, total, estado `PENDIENTE/PARCIAL/PAGADO`, detalleAdicionales (JSON) | Se recalcula al guardar |
| `Pago` | edificio, numero (Nº de recibo, correlativo por edificio), fecha, monto, medio, comprobante | Se admiten pagos parciales |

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
