import type { Metadata, Viewport } from "next";
import { Fraunces, Fredoka, Oswald, Pacifico, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "600", "700", "800"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], weight: ["500", "600", "700"] });
// fontes extras para o título do cardápio (só baixadas quando usadas)
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["600", "700"], preload: false });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"], preload: false });
const pacifico = Pacifico({ variable: "--font-pacifico", subsets: ["latin"], weight: "400", preload: false });

const DESCRIPTION =
  "Seu Cardápio Online: crie o cardápio digital do seu restaurante, lanchonete ou pizzaria e receba pedidos prontos no WhatsApp, com Pix e sem comissão por pedido. Teste grátis.";

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.siteUrl),
  title: { default: `${BRAND.searchName} — Cardápio digital com pedidos pelo WhatsApp`, template: `%s` },
  description: DESCRIPTION,
  applicationName: BRAND.searchName,
  keywords: ["seu cardápio online", "cardápio online", "cardápio digital", "cardápio para WhatsApp", "pedidos pelo WhatsApp", "cardápio para restaurante", "cardápio para lanchonete", "cardápio para pizzaria", "delivery sem comissão"],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: BRAND.searchName,
    title: `${BRAND.searchName} — Cardápio digital com pedidos pelo WhatsApp`,
    description: DESCRIPTION,
    url: "/",
  },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1c1917",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${fraunces.variable} ${oswald.variable} ${playfair.variable} ${fredoka.variable} ${pacifico.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
