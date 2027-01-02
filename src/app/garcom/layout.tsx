import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Garçom",
  manifest: "/app/garcom.webmanifest",
  icons: { apple: "/app/garcom-apple.png" },
  appleWebApp: { capable: true, title: "Garçom", statusBarStyle: "default" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function GarcomLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-stone-100 text-stone-900">{children}</div>;
}
