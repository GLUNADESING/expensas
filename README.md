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
   salteá este paso y cargá todo desde las pestañas **Ajustes**, **Unidades** y **Liquidación**.

Cada push a `main` despliega una versión nueva. Las ramas generan versiones de prueba (*Preview*) que usan
las mismas variables si las marcás también para *Preview*.

## Comandos útiles
| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas unitarias (prorrateo, redondeo, mora, duplicado de gastos, formato) |
| `npm run lint` | Chequeo de tipos TypeScript |
| `npm run db:reset` | Borra la base, reaplica migraciones y vuelve a correr el seed |
| `npx prisma studio` | Explorador visual de la base |

## Cómo está armado

- **Interfaz:** `public/index.html`, una sola página (la misma que se diseñó y probó en Claude): Panel con el edificio
  dibujado por pisos, Liquidación, Conceptos, Cobranzas, Unidades y Ajustes. Calcula todo en el navegador y genera los
  PDF (comprobantes, todos juntos y recibos) con jsPDF, servido desde `public/vendor/`.
- **Guardado:** cada cambio se guarda solo en la base, 1,5 segundos después (arriba a la derecha dice "Guardando…" /
  "Guardado"). Si dos personas editan a la vez, la segunda recibe "Otra persona guardó cambios: recargá la página"
  en lugar de pisar los datos.
- **API:** `GET /api/estado` arma el estado completo desde PostgreSQL y `PUT /api/estado` lo guarda
  (`src/lib/estado.ts`): sincroniza unidades, liquidaciones, gastos y a quién se cobran, conceptos y sus unidades,
  pagos, y recalcula las cuotas de cada unidad con las reglas de `src/lib/calculos.ts`.
- **Acceso:** pantalla de entrada (`/login`) con usuario y contraseña; deja una cookie de sesión firmada por 7 días
  (`src/lib/sesion.ts`, `src/proxy.ts`). El botón **Cerrar sesión** guarda lo pendiente y sale. Cambiar
  `ACCESO_CLAVE` cierra todas las sesiones abiertas.

## Flujo mensual
1. **Liquidación → Nueva liquidación** del mes, con "Duplicar gastos y conceptos del mes anterior" tildado
   (avanza cupones y períodos, ej. cupón 2/3 → 3/3).
2. Cargar o ajustar los **gastos comunes** y los **conceptos adicionales** (monto por unidad).
3. En **Conceptos**, tildar los pisos o unidades que pagan cada gasto común y cada concepto adicional.
   Cada unidad paga los gastos comunes que le corresponden según su porcentual (ej. `1,81% s/ $ 991.950,00`);
   lo que no pagan las unidades destildadas no se reparte entre las demás.
4. **PDF de todos los comprobantes** (o el de cada unidad tocando su departamento en el Panel).
5. **Cobranzas → Cobrar**: registrar cada pago. Si la fecha es posterior al vencimiento, se sugiere el recargo
   mensual. Cada pago tiene su **recibo**, a nombre del inquilino con el propietario entre paréntesis.

Los PDF se descargan con nombres legibles, ej. `Expensas - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf`,
`Expensas - Noviembre 2026 - Todas las unidades.pdf` y `Recibo 000001 - Noviembre 2026 - UF 2-01 - LUNA GABRIELA.pdf`.

## Demo sin servidor (`demo/index.html`)

La misma interfaz tal como funciona dentro de Claude, con datos de ejemplo. Se abre directo en el navegador;
sus cambios no se guardan.
