import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Catálogo de Productos UPC", template: "%s · Catálogo UPC" },
  description: "Administración del catálogo de productos identificados por código UPC.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0f2454" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
