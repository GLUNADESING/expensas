"use client";
export function BotonConfirmar({ mensaje, children, className }: { mensaje: string; children: React.ReactNode; className?: string }) {
  return (
    <button className={className ?? "btn-peligro"} onClick={(e) => { if (!confirm(mensaje)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
