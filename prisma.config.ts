import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Las migraciones usan una conexión SIN pooling de transacciones:
    //  - DIRECT_URL (a mano, ej. Supabase "Session pooler", puerto 5432)
    //  - POSTGRES_URL_NON_POOLING (integración Supabase de Vercel)
    //  - DATABASE_URL_UNPOOLED (integración Neon de Vercel)
    // La app usa DATABASE_URL / POSTGRES_PRISMA_URL (con pooling), ver src/lib/conexion.ts.
    url:
      process.env.DIRECT_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL ||
      "",
  },
});
