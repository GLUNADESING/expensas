import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, credenciales, leerSesion, secreto } from "@/lib/sesion";

/**
 * Acceso para todo el sistema: formulario en /login y cookie de sesión firmada.
 * Acá solo se verifica la firma (rápido); las rutas de datos comprueban además el usuario en la base.
 * En producción, sin SESION_SECRETO ni ACCESO_CLAVE el sistema no se muestra: así nunca queda abierto por error.
 */
const PUBLICAS = new Set(["/login", "/login.html", "/api/login", "/api/salir"]);

export async function proxy(req: NextRequest) {
  const clave = secreto();
  if (!clave) {
    return new NextResponse("Falta configurar ACCESO_USUARIO y ACCESO_CLAVE en las variables de entorno.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const { pathname } = req.nextUrl;
  if (PUBLICAS.has(pathname)) return NextResponse.next();

  const cookie = req.cookies.get(COOKIE)?.value;
  // En desarrollo local sin usuario configurado, se entra directo
  if (!cookie && !credenciales() && process.env.NODE_ENV !== "production") return NextResponse.next();

  const s = await leerSesion(cookie, clave);
  if (!s) {
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "La sesión se cerró. Volvé a entrar.", code: "sesion" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }
  // La página de administración, solo para administradores
  if ((pathname === "/admin" || pathname === "/admin.html") && s.rol !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos los archivos estáticos de Next
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
