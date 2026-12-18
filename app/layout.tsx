import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Wallet — Visualización Web3 solo lectura",
  description: "Patrimonio, DeFi, distribución e hitos de tus billeteras públicas. Sin claves, sin firmas.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#0a0b0f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-bg font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
