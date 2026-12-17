-- Cuotas existentes: la base del prorrateo era el total de gastos de su liquidación
UPDATE "Cuota" c SET "baseGastos" = COALESCE((SELECT SUM(g."monto") FROM "GastoComun" g WHERE g."liquidacionId" = c."liquidacionId"), 0);
