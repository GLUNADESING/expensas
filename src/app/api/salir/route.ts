import { cookieSesion as cookie } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** Cerrar sesión: borra la cookie. */
export async function POST(req: Request) {
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie("", 0, req) } });
}
