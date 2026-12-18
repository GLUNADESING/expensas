# Expensas – varios edificios

Sistema web para la liquidación mensual de expensas de uno o varios edificios: unidades funcionales, gastos comunes prorrateados por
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

   Ese es el **administrador principal**: siempre puede entrar, aunque se borren todos los accesos de la base.
   Desde `/admin` crea los edificios y los accesos (email y contraseña) de cada uno.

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
- **API:** `GET /api/estado` arma el estado completo de un edificio desde PostgreSQL y `PUT /api/estado` lo guarda
  (`src/lib/estado.ts`): sincroniza unidades, liquidaciones, gastos y a quién se cobran, conceptos y sus unidades,
  pagos, y recalcula las cuotas de cada unidad con las reglas de `src/lib/calculos.ts`.
- **Varios edificios:** cada edificio (tabla `Configuracion`, modelo `Edificio`) tiene sus unidades, liquidaciones y
  su propia numeración de recibos. Al guardar se comprueba que todos los datos sean de ese edificio: un acceso no
  puede leer ni modificar otro edificio aunque mande identificadores a mano.
- **Accesos:** pantalla de entrada (`/login`) con email y contraseña (hash scrypt; nunca se guarda la contraseña).
  Dos roles:
  - **Administrador:** entra a `/admin` (Edificios y Accesos): da de alta y borra edificios (solo si no tienen
    liquidaciones), abre cualquiera (`/?edificio=ID`, botón **← Edificios** para volver) y crea, edita, desactiva o
    borra accesos. Al crear un acceso o cambiarle la contraseña, la muestra una sola vez para pasársela a la persona.
  - **Edificio:** entra directo a su edificio y no ve los demás ni la administración.
- **Sesión:** cookie firmada por 7 días (`src/lib/sesion.ts`, `src/proxy.ts`, `src/lib/acceso.ts`). Cambiarle la
  contraseña a alguien, desactivarlo o cambiarle el edificio cierra sus sesiones abiertas al instante. El botón
  **Cerrar sesión** guarda lo pendiente y sale. Cambiar `SESION_SECRETO` (o `ACCESO_CLAVE` si no está) cierra
  todas las sesiones.

## Edificio nuevo
1. Como administrador, en `/admin` → **Nuevo edificio** (nombre y dirección) → **Abrir**.
2. Completar **Ajustes** (administrador, banco, CBU, alias, leyenda) y cargar las **Unidades** con su porcentual.
3. **Crear la primera liquidación**.
4. En `/admin` → **Nuevo acceso**: email, edificio y contraseña (botón **Generar**), y pasarle los datos a la persona.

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
