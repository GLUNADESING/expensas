-- CreateEnum
CREATE TYPE "EstadoLiquidacion" AS ENUM ('BORRADOR', 'CERRADA');

-- CreateEnum
CREATE TYPE "EstadoCuota" AS ENUM ('PENDIENTE', 'PARCIAL', 'PAGADO');

-- CreateTable
CREATE TABLE "Configuracion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nombreEdificio" TEXT NOT NULL,
    "direccion" TEXT,
    "administrador" TEXT NOT NULL,
    "telefonoAdmin" TEXT NOT NULL,
    "banco" TEXT NOT NULL,
    "numeroCuenta" TEXT NOT NULL,
    "cbu" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "diaVencimiento" INTEGER NOT NULL DEFAULT 10,
    "recargoMensualPct" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "leyenda" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Unidad" (
    "id" TEXT NOT NULL,
    "piso" INTEGER NOT NULL,
    "departamento" TEXT NOT NULL,
    "propietario" TEXT NOT NULL,
    "inquilino" TEXT,
    "porcentual" DECIMAL(7,4) NOT NULL,
    "email" TEXT,
    "telefono" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Unidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Liquidacion" (
    "id" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "fechaVencimiento" DATE NOT NULL,
    "estado" "EstadoLiquidacion" NOT NULL DEFAULT 'BORRADOR',
    "observaciones" TEXT,
    "generadaAt" TIMESTAMP(3),
    "cerradaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Liquidacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GastoComun" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GastoComun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConceptoAdicional" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "montoDefault" DECIMAL(14,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ConceptoAdicional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConceptoAdicionalUnidad" (
    "id" TEXT NOT NULL,
    "conceptoId" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "ConceptoAdicionalUnidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cuota" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "porcentual" DECIMAL(7,4) NOT NULL,
    "expensasComunes" DECIMAL(14,2) NOT NULL,
    "adicionales" DECIMAL(14,2) NOT NULL,
    "recargo" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "saldoAFavor" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL,
    "estado" "EstadoCuota" NOT NULL DEFAULT 'PENDIENTE',
    "detalleAdicionales" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "Cuota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pago" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "cuotaId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "medio" TEXT,
    "comprobante" TEXT,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Unidad_piso_departamento_key" ON "Unidad"("piso", "departamento");

-- CreateIndex
CREATE UNIQUE INDEX "Liquidacion_anio_mes_key" ON "Liquidacion"("anio", "mes");

-- CreateIndex
CREATE INDEX "GastoComun_liquidacionId_idx" ON "GastoComun"("liquidacionId");

-- CreateIndex
CREATE INDEX "ConceptoAdicional_liquidacionId_idx" ON "ConceptoAdicional"("liquidacionId");

-- CreateIndex
CREATE UNIQUE INDEX "ConceptoAdicionalUnidad_conceptoId_unidadId_key" ON "ConceptoAdicionalUnidad"("conceptoId", "unidadId");

-- CreateIndex
CREATE UNIQUE INDEX "Cuota_liquidacionId_unidadId_key" ON "Cuota"("liquidacionId", "unidadId");

-- CreateIndex
CREATE UNIQUE INDEX "Pago_numero_key" ON "Pago"("numero");

-- CreateIndex
CREATE INDEX "Pago_cuotaId_idx" ON "Pago"("cuotaId");

-- AddForeignKey
ALTER TABLE "GastoComun" ADD CONSTRAINT "GastoComun_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "Liquidacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConceptoAdicional" ADD CONSTRAINT "ConceptoAdicional_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "Liquidacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConceptoAdicionalUnidad" ADD CONSTRAINT "ConceptoAdicionalUnidad_conceptoId_fkey" FOREIGN KEY ("conceptoId") REFERENCES "ConceptoAdicional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConceptoAdicionalUnidad" ADD CONSTRAINT "ConceptoAdicionalUnidad_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "Unidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cuota" ADD CONSTRAINT "Cuota_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "Liquidacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cuota" ADD CONSTRAINT "Cuota_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "Unidad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_cuotaId_fkey" FOREIGN KEY ("cuotaId") REFERENCES "Cuota"("id") ON DELETE CASCADE ON UPDATE CASCADE;
