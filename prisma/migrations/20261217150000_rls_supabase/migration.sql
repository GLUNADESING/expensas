-- Supabase expone el esquema "public" por su API REST. Con RLS activado y sin políticas,
-- esa API no puede leer ni escribir estas tablas. La app no se ve afectada: se conecta como
-- dueño de las tablas (postgres), que no está sujeto a RLS. En un PostgreSQL común no cambia nada.
ALTER TABLE "Configuracion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Unidad" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Liquidacion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GastoComun" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GastoComunExclusion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConceptoAdicional" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConceptoAdicionalUnidad" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Cuota" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Pago" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
