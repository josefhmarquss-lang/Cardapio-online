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
