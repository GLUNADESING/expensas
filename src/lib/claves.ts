import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Contraseñas: se guarda solo un hash scrypt con sal propia ("scrypt$<sal>$<hash>"). */
const LARGO = 64;

function derivar(clave: string, sal: Buffer) {
  return new Promise<Buffer>((ok, mal) =>
    scrypt(clave.normalize("NFKC"), sal, LARGO, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? mal(e) : ok(k))),
  );
}

export async function hashClave(clave: string) {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("hex")}$${(await derivar(clave, sal)).toString("hex")}`;
}

export async function verificarClave(clave: string, guardado: string) {
  const [tipo, sal, hash] = guardado.split("$");
  if (tipo !== "scrypt" || !sal || !hash) return false;
  const esperado = Buffer.from(hash, "hex");
  const k = await derivar(clave, Buffer.from(sal, "hex"));
  return k.length === esperado.length && timingSafeEqual(k, esperado);
}

/** Reglas mínimas para una contraseña nueva. Devuelve el problema, o null si está bien. */
export function problemaClave(clave: unknown): string | null {
  if (typeof clave !== "string") return "Falta la contraseña.";
  if (clave.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (clave.length > 200) return "La contraseña es demasiado larga.";
  return null;
}

export function normalizarEmail(e: unknown): string | null {
  if (typeof e !== "string") return null;
  const s = e.trim().toLowerCase();
  return s.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}
