import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, credenciales, sesionValida } from "@/lib/sesion";

/**
 * Acceso con usuario y contraseña para todo el sistema (formulario en /login, cookie de sesión).
 * Se activa definiendo ACCESO_USUARIO y ACCESO_CLAVE (ej. en Vercel → Settings → Environment Variables).
 * En producción, si no están definidas, el sistema no se muestra: así nunca queda abierto por error.
 */
const PUBLICAS = new Set(["/login", "/login.html", "/api/login", "/api/salir"]);

export async function proxy(req: NextRequest) {
  const c = credenciales();
  if (!c) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Falta configurar ACCESO_USUARIO y ACCESO_CLAVE en las variables de entorno.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return NextResponse.next(); // en desarrollo local, sin contraseña
  }

  const { pathname } = req.nextUrl;
  if (PUBLICAS.has(pathname)) return NextResponse.next();
  if (await sesionValida(req.cookies.get(COOKIE)?.value, c.usuario, c.clave)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return Response.json({ error: "La sesión se cerró. Volvé a entrar.", code: "sesion" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  // Todo menos los archivos estáticos de Next
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
