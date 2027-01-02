import type { Metadata, Viewport } from "next";

// faz o painel funcionar como app quando o lojista "adiciona à tela de início" no celular
export const metadata: Metadata = {
  manifest: "/app/painel.webmanifest",
  icons: { apple: "/app/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Seu Cardápio Online", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
