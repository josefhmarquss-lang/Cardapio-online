import type { Metadata, Viewport } from "next";
import { SuperShell } from "@/components/admin/SuperShell";
import { isStoresOnlyAdmin, requireSuperadminPage } from "@/lib/auth";

export const metadata: Metadata = {
  robots: { index: false },
  manifest: "/app/plataforma.webmanifest",
  icons: { apple: "/app/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Plataforma", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0c0a09", viewportFit: "cover" };

export default async function SuperLayout({ children }: LayoutProps<"/super">) {
  const user = await requireSuperadminPage();
  return <SuperShell email={user.email} storesOnly={isStoresOnlyAdmin(user.id)}>{children}</SuperShell>;
}
