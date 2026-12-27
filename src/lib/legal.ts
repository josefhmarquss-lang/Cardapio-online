import { BRAND } from "./brand";

/**
 * Dados de quem vende a plataforma, usados nos Termos, na Política de Privacidade
 * e no rodapé. Configure nas variáveis de ambiente (Railway → Variables).
 */
export const COMPANY = {
  /** Nome do responsável ou razão social. Ex.: "João da Silva" ou "Seu Cardápio Online LTDA" */
  legalName: process.env.NEXT_PUBLIC_COMPANY_NAME || BRAND.name,
  /** CNPJ (ou deixe vazio enquanto não tiver) */
  document: process.env.NEXT_PUBLIC_COMPANY_DOCUMENT || "",
  /** E-mail para contato e pedidos sobre dados pessoais (LGPD) */
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  /** Cidade/UF, usada no foro dos Termos */
  city: process.env.NEXT_PUBLIC_COMPANY_CITY || "",
};

/** Data da versão atual dos documentos. Altere quando mudar o texto. */
export const LEGAL_VERSION = "2026-12-27";
export const LEGAL_UPDATED = "27 de dezembro de 2026";

/** Por quantos dias os dados pessoais dos clientes ficam nos pedidos antes de serem anonimizados. */
export const ORDER_RETENTION_DAYS = Math.max(30, Number(process.env.ORDER_RETENTION_DAYS) || 180);

export function contactLine(): string {
  const parts = [COMPANY.email, BRAND.salesWhatsapp ? `WhatsApp ${BRAND.salesWhatsapp}` : ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : "pelo WhatsApp comercial indicado na página inicial";
}
