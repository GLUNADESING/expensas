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
