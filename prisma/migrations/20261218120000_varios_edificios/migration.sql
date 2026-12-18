-- Varios edificios: cada uno con sus unidades, liquidaciones y numeración de recibos,
-- y accesos (email y contraseña) por edificio. Los datos existentes quedan en el edificio 1.

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'EDIFICIO');

-- DropIndex (las claves únicas pasan a ser por edificio)
DROP INDEX "Liquidacion_anio_mes_key";
DROP INDEX "Pago_numero_key";
DROP INDEX "Unidad_piso_departamento_key";

-- Edificios: id automático (el existente sigue siendo el 1)
CREATE SEQUENCE configuracion_id_seq;
ALTER TABLE "Configuracion" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "id" SET DEFAULT nextval('configuracion_id_seq');
ALTER SEQUENCE configuracion_id_seq OWNED BY "Configuracion"."id";
SELECT setval('configuracion_id_seq', GREATEST((SELECT COALESCE(MAX("id"), 0) FROM "Configuracion"), 1));

-- Unidades y liquidaciones existentes → edificio 1
ALTER TABLE "Liquidacion" ADD COLUMN "edificioId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Liquidacion" ALTER COLUMN "edificioId" DROP DEFAULT;
ALTER TABLE "Unidad" ADD COLUMN "edificioId" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Unidad" ALTER COLUMN "edificioId" DROP DEFAULT;

-- Pagos: edificio de su liquidación; el número de recibo deja de ser automático global
ALTER TABLE "Pago" ADD COLUMN "edificioId" INTEGER;
UPDATE "Pago" p SET "edificioId" = l."edificioId"
  FROM "Cuota" c JOIN "Liquidacion" l ON l."id" = c."liquidacionId"
  WHERE c."id" = p."cuotaId";
ALTER TABLE "Pago" ALTER COLUMN "edificioId" SET NOT NULL,
ALTER COLUMN "numero" DROP DEFAULT;
DROP SEQUENCE "Pago_numero_seq";

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT,
    "claveHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL DEFAULT 'EDIFICIO',
    "edificioId" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "ultimoAcceso" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);
-- Supabase: sin acceso por la API pública (como el resto de las tablas)
ALTER TABLE "Usuario" ENABLE ROW LEVEL SECURITY;

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");
CREATE INDEX "Usuario_edificioId_idx" ON "Usuario"("edificioId");
CREATE UNIQUE INDEX "Liquidacion_edificioId_anio_mes_key" ON "Liquidacion"("edificioId", "anio", "mes");
CREATE UNIQUE INDEX "Pago_edificioId_numero_key" ON "Pago"("edificioId", "numero");
CREATE UNIQUE INDEX "Unidad_edificioId_piso_departamento_key" ON "Unidad"("edificioId", "piso", "departamento");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_edificioId_fkey" FOREIGN KEY ("edificioId") REFERENCES "Configuracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Unidad" ADD CONSTRAINT "Unidad_edificioId_fkey" FOREIGN KEY ("edificioId") REFERENCES "Configuracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Liquidacion" ADD CONSTRAINT "Liquidacion_edificioId_fkey" FOREIGN KEY ("edificioId") REFERENCES "Configuracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_edificioId_fkey" FOREIGN KEY ("edificioId") REFERENCES "Configuracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
