import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { obtenerConfig } from "@/lib/servicios";

export const metadata: Metadata = { title: "Expensas", description: "Gestión y liquidación de expensas" };
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/liquidaciones", label: "Liquidaciones" },
  { href: "/cobranzas", label: "Cobranzas" },
  { href: "/unidades", label: "Unidades" },
  { href: "/configuracion", label: "Configuración" },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await obtenerConfig();
  return (
    <html lang="es-AR">
      <body className="min-h-screen bg-slate-100 text-slate-800 antialiased">
        <header className="no-print bg-marca-800 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
            <Link href="/" className="text-base font-semibold tracking-tight">
              {config.nombreEdificio}
              <span className="ml-2 text-xs font-normal text-marca-100">Expensas</span>
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded px-2.5 py-1 text-marca-100 hover:bg-white/10 hover:text-white">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
