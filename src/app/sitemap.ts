import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function sitemap(): MetadataRoute.Sitemap {
  const u = (path: string) => `${BRAND.siteUrl}${path}`;
  return [
    { url: u("/"), changeFrequency: "weekly", priority: 1 },
    { url: u("/assinar"), changeFrequency: "monthly", priority: 0.8 },
    { url: u(`/${BRAND.demoSlug}`), changeFrequency: "monthly", priority: 0.6 },
    { url: u("/termos"), changeFrequency: "yearly", priority: 0.2 },
    { url: u("/privacidade"), changeFrequency: "yearly", priority: 0.2 },
  ];
}
