import { NextResponse, type NextRequest } from "next/server";

/**
 * Acceso con usuario y contraseña (HTTP Basic) para todo el sistema.
 * Se activa definiendo ACCESO_USUARIO y ACCESO_CLAVE (ej. en Vercel → Settings → Environment Variables).
 * En producción, si no están definidas, el sistema no se muestra: así nunca queda abierto por error.
 */
export function proxy(req: NextRequest) {
  const usuario = process.env.ACCESO_USUARIO;
  const clave = process.env.ACCESO_CLAVE;

  if (!usuario || !clave) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Falta configurar ACCESO_USUARIO y ACCESO_CLAVE en las variables de entorno.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return NextResponse.next(); // en desarrollo local, sin contraseña
  }

  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Basic ")) {
    const [u, ...resto] = atob(auth.slice(6)).split(":");
    if (iguales(u, usuario) && iguales(resto.join(":"), clave)) return NextResponse.next();
  }
  return new NextResponse("Acceso restringido", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Expensas", charset="UTF-8"' },
  });
}

/** Comparación en tiempo constante (no revela cuántos caracteres coinciden). */
function iguales(a: string, b: string) {
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

export const config = {
  // Todo menos los archivos estáticos de Next
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
