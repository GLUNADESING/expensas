# Expensas – Edificio SELIN ISSA

Sistema web para la liquidación mensual de expensas: unidades funcionales, gastos comunes prorrateados por
porcentual, conceptos adicionales, cobranzas con recargo por mora, comprobantes (impresión y PDF) y recibos de pago.

Arquitectura y modelo de datos: ver [ARQUITECTURA.md](./ARQUITECTURA.md).

## Requisitos
- Node.js 20 o superior (probado con 22)
- PostgreSQL 14 o superior (o Docker)

## Puesta en marcha local

1. Base de datos. Con Docker:
   ```bash
   docker compose up -d
   ```
   O con un PostgreSQL propio: crear la base `expensas` y ajustar `DATABASE_URL` en `.env`.

2. Variables de entorno:
   ```bash
   cp .env.example .env
   ```

3. Dependencias (genera el cliente de Prisma automáticamente):
   ```bash
   npm install
   ```

4. Crear tablas y cargar los datos iniciales:
   ```bash
   npx prisma migrate deploy
   ```
   ```bash
   npm run db:seed
   ```
   El seed imprime la verificación: `TOTAL A PAGAR 2°12 : $ 24.045,30`.

5. Levantar en modo desarrollo y abrir http://localhost:3000:
   ```bash
   npm run dev
   ```

Producción: `npm run build` y luego `npm start`.

## Desplegar en Vercel

El proyecto ya está preparado para Vercel. Al desplegar, aplica las migraciones a la base y compila
(script `vercel-build`).

1. **Importar el repositorio.** En https://vercel.com/new, elegí *Import Git Repository* → `GLUNADESING/expensas`.
   Dejá la configuración que detecta (Framework: Next.js) y **todavía no despliegues**, o dejá que falle el primero.
2. **Crear la base de datos en Supabase.** Hay dos formas; la primera conecta todo sola:
   - **Desde Vercel (recomendado):** en el proyecto, *Storage* → *Create Database* → **Supabase** →
     elegí la región **São Paulo (sa-east-1)** y conectala al proyecto. Vercel agrega solas
     `POSTGRES_PRISMA_URL` (la usa la app) y `POSTGRES_URL_NON_POOLING` (la usan las migraciones).
   - **Desde supabase.com:** *New project* (región São Paulo, guardá la contraseña de la base). En el botón
     **Connect** copiá dos cadenas y cargalas en Vercel → *Settings* → *Environment Variables*:
     - `DATABASE_URL`: **Transaction pooler** (puerto 6543), agregando al final `?pgbouncer=true`
     - `DIRECT_URL`: **Session pooler** (puerto 5432)

     (reemplazá `[YOUR-PASSWORD]` por la contraseña de la base en las dos).
3. **Usuario y contraseña de acceso.** En *Settings* → *Environment Variables* agregá:
   - `ACCESO_USUARIO`: el usuario (ej. `admin`)
   - `ACCESO_CLAVE`: una contraseña larga

   Sin estas dos variables el sistema publicado no se muestra (responde "Falta configurar…"), para que nunca quede
   abierto a cualquiera con el link.
4. **Desplegar.** *Deployments* → *Redeploy* (o hacé un push a `main`). Las migraciones se aplican solas.
5. **Datos iniciales (una sola vez, opcional).** Desde tu computadora, con la cadena **Session pooler**
   de Supabase (botón *Connect*):
   ```bash
   DATABASE_URL="postgresql://…" npm run db:seed
   ```
   El seed carga la configuración del edificio, la unidad 2°12 y la liquidación de Noviembre 2026.
   **No lo vuelvas a correr con datos reales:** borra y recrea esa liquidación. Si preferís empezar vacío,
   salteá este paso y cargá todo desde **Configuración**, **Unidades** y **Liquidaciones**.

Cada push a `main` despliega una versión nueva. Las ramas generan versiones de prueba (*Preview*) que usan
las mismas variables si las marcás también para *Preview*.

## Comandos útiles
| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias (prorrateo, redondeo, mora, duplicado de gastos, formato) |
| `npm run lint` | Chequeo de tipos TypeScript |
| `npm run db:reset` | Borra la base, reaplica migraciones y vuelve a correr el seed |
| `npx prisma studio` | Explorador visual de la base |

## Flujo mensual
1. **Liquidaciones → Crear liquidación** del mes, con "Duplicar gastos del mes anterior" tildado.
2. Ajustar montos y descripciones de los gastos; agregar o quitar conceptos adicionales y sus unidades.
   - En cada gasto común, **"Lo pagan: … · elegir pisos o unidades"** define quién lo paga (por defecto, todas).
     Cada unidad tildada paga ese gasto según su porcentual; la base de su prorrateo es la suma de los gastos que le
     corresponden (se ve en el comprobante, ej. `1,81% s/ $ 991.950,00`). Lo que no pagan las unidades destildadas
     no se reparte entre las demás.
3. **Generar liquidación**: calcula el monto de cada departamento. Cada cambio posterior recalcula solo.
4. **Cerrar liquidación** cuando esté lista, y emitir los comprobantes (**Imprimir todos** / **PDF todos**).
5. **Cobranzas**: registrar cada pago. Si la fecha es posterior al vencimiento, se sugiere el recargo del 10% mensual.
   Cada pago genera un **recibo** imprimible y en PDF.

## Rutas de PDF
- `/api/pdf/cuota/{cuotaId}`: comprobante de una unidad
- `/api/pdf/liquidacion/{liquidacionId}`: todos los comprobantes del mes en un solo PDF
- `/api/pdf/recibo/{pagoId}`: recibo de pago

Agregar `?descargar` para forzar la descarga en lugar de abrirlo en el navegador.

Los archivos se descargan con nombres legibles, ej. `Expensas - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf`,
`Expensas - Noviembre 2026 - Todas las unidades.pdf` y `Recibo 000001 - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf`
(el nombre es el del inquilino, o el del propietario si la unidad no tiene inquilino). El recibo se emite a nombre del
inquilino, con el propietario entre paréntesis.

## Demo sin servidor (`demo/index.html`)

Versión de una sola página del sistema (la que se fue armando y probando en Claude): Panel, Liquidación,
Conceptos (asignación de gastos comunes y conceptos adicionales por piso o unidad), Cobranzas con mora,
Unidades (con teléfono del inquilino) y Ajustes, con comprobantes y recibos. Se abre directo en el navegador;
los cambios no se guardan fuera de Claude.
