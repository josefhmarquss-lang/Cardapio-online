import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { BRAND } from "./brand";

/**
 * Com os subdomínios ligados, quem abre o link antigo no domínio principal
 * ("seucardapioonline.com/sualoja") vai para "sualoja.seucardapioonline.com".
 * Não faz nada no próprio subdomínio, em localhost ou no endereço do Railway.
 */
export async function redirectToStoreSubdomain(slug: string, path = "") {
  if (process.env.NEXT_PUBLIC_STORE_SUBDOMAINS !== "1") return;
  const root = new URL(BRAND.siteUrl).host.replace(/^www\./, "");
  const h = await headers();
  const host = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  if (host !== root && host !== `www.${root}`) return;
  permanentRedirect(`https://${slug}.${root}${path}`);
}

/** Endereço atual de uma loja para redirecionar (link antigo de quem trocou de nome). */
export function storePath(slug: string, path = ""): string {
  if (process.env.NEXT_PUBLIC_STORE_SUBDOMAINS !== "1") return `/${slug}${path}`;
  const root = new URL(BRAND.siteUrl).host.replace(/^www\./, "");
  return `https://${slug}.${root}${path}`;
}
