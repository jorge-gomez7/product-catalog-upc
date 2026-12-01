import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Catálogo de Productos UPC", template: "%s · Catálogo UPC" },
  description: "Administración del catálogo de productos identificados por código UPC.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
