-- AlterTable
ALTER TABLE "Cuota" ADD COLUMN     "baseGastos" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Unidad" ADD COLUMN     "telefonoInquilino" TEXT;

-- CreateTable
CREATE TABLE "GastoComunExclusion" (
    "gastoId" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,

    CONSTRAINT "GastoComunExclusion_pkey" PRIMARY KEY ("gastoId","unidadId")
);

-- AddForeignKey
ALTER TABLE "GastoComunExclusion" ADD CONSTRAINT "GastoComunExclusion_gastoId_fkey" FOREIGN KEY ("gastoId") REFERENCES "GastoComun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GastoComunExclusion" ADD CONSTRAINT "GastoComunExclusion_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "Unidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
