import { BRAND } from "./brand";

/**
 * Endereço oficial para links mostrados ou enviados (cardápio, pedido, painel).
 * Mesmo que o painel tenha sido aberto pelo endereço técnico do Railway,
 * o link divulgado é sempre o do domínio (ex.: seucardapioonline.com).
 * Em testes locais (localhost) usa o próprio endereço aberto.
 */
export function publicOrigin(): string {
  if (typeof window === "undefined") return BRAND.siteUrl;
  const h = window.location.hostname;
  if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".local")) return window.location.origin;
  return BRAND.siteUrl;
}

/** O mesmo, sem "https://" (para exibir). */
export const publicHost = () => publicOrigin().replace(/^https?:\/\//, "");

/**
 * Link do cardápio de uma loja. Com NEXT_PUBLIC_STORE_SUBDOMAINS=1 (depois do
 * DNS *.dominio apontado para o Railway) vira "sualoja.seucardapioonline.com";
 * sem isso, "seucardapioonline.com/sualoja". Em localhost usa sempre o caminho.
 */
export function storeUrl(slug: string, path = ""): string {
  const origin = publicOrigin();
  if (process.env.NEXT_PUBLIC_STORE_SUBDOMAINS === "1" && origin === BRAND.siteUrl) {
    const u = new URL(origin);
    return `${u.protocol}//${slug}.${u.host.replace(/^www\./, "")}${path}`;
  }
  return `${origin}/${slug}${path}`;
}
