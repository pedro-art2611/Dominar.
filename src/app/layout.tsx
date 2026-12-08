import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--type-inter" });
const sora = Sora({ subsets: ["latin"], variable: "--type-sora" });

export const metadata: Metadata = {
  title: "Dominar.",
  icons: { apple: "/pwa/dominar-192.png" },
  description: "Gestão pessoal de veículos, com foco em motocicletas.",
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${sora.variable}`}>
      <body>{children}</body>
    </html>
  );
}
