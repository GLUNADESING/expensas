/**
 * URL de conexión a PostgreSQL para la app (con pooling).
 * Acepta las variables que crean las integraciones de Vercel:
 *  - DATABASE_URL (local, Neon o puesta a mano)
 *  - POSTGRES_PRISMA_URL / POSTGRES_URL (integración Supabase de Vercel)
 * Con Supabase, `sslmode=require` debe significar "cifrado sin verificar la CA" (como en libpq):
 * su certificado no está firmado por una CA pública y node-pg lo rechazaría.
 */
export function urlConexion(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("Falta la variable DATABASE_URL (o POSTGRES_PRISMA_URL) con la conexión a la base.");
  return compatLibpq(url);
}

export function compatLibpq(url: string): string {
  if (/[?&]sslmode=require\b/.test(url) && !/[?&]uselibpqcompat=/.test(url)) {
    return url + (url.includes("?") ? "&" : "?") + "uselibpqcompat=true";
  }
  return url;
}
