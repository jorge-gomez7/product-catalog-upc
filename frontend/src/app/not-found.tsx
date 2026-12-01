import Link from "next/link";

export default function NotFound() {
  return (
    <main
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "100vh",
        padding: 24,
        textAlign: "center",
      }}
    >
      <div>
        <p className="mono" style={{ color: "var(--navy-600)", fontWeight: 600 }}>
          404
        </p>
        <h1 style={{ fontSize: 24, margin: "6px 0 8px", color: "var(--navy-950)" }}>
          Página no encontrada
        </h1>
        <p style={{ color: "var(--gray-600)", marginBottom: 16 }}>
          La dirección solicitada no existe.
        </p>
        <Link href="/products">Ir al catálogo de productos</Link>
      </div>
    </main>
  );
}
