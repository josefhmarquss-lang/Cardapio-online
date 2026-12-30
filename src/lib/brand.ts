import { annualPerMonth, annualSavings, PLANS } from "./plans";

const price = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

/** Identidade do SEU produto (a plataforma que você vende). Altere à vontade. */
export const BRAND = {
  name: "Cardápio Pronto",
  short: "CP",
  slogan: "Cardápio digital com pedidos pelo WhatsApp para o seu restaurante",
  /** Nome pelo qual as pessoas procuram no Google (igual ao domínio e ao Instagram). */
  searchName: "Seu Cardápio Online",
  /** Endereço oficial do site (usado no Google, links de compartilhamento e sitemap). */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "https://seucardapioonline.com").replace(/\/$/, ""),
  instagram: "https://www.instagram.com/seucardapioonline_",
  /** WhatsApp comercial (para os botões "Quero para minha loja"). Configure em .env */
  salesWhatsapp: process.env.NEXT_PUBLIC_SALES_WHATSAPP || "",
  demoSlug: "brasaemassa",
  /** Planos exibidos na página comercial. Preços e limites ficam em src/lib/plans.ts. */
  plans: [
    {
      id: "essencial" as const,
      name: "Essencial",
      price: price(PLANS.essencial.price_cents),
      period: "/mês",
      annual: { price: price(PLANS.essencial.annual_cents), perMonth: price(annualPerMonth("essencial")), savings: price(annualSavings("essencial")) },
      description: "Para começar a vender online.",
      features: [`Até ${PLANS.essencial.max_products} produtos`, "Pedidos pelo WhatsApp e no painel", "Pix com QR Code no valor do pedido", "Taxa por bairro e horários automáticos", "Sua logo, cores e fontes"],
      highlight: true,
      badge: "Ideal para começar",
    },
    {
      id: "profissional" as const,
      name: "Profissional",
      price: price(PLANS.profissional.price_cents),
      period: "/mês",
      annual: { price: price(PLANS.profissional.annual_cents), perMonth: price(annualPerMonth("profissional")), savings: price(annualSavings("profissional")) },
      description: "Para cardápios maiores.",
      features: [`Até ${PLANS.profissional.max_products} produtos`, "Tudo do Essencial", "Ideal para pizzaria com muitos sabores ou loja com cardápio grande"],
      highlight: false,
      badge: "",
    },
    {
      id: null,
      name: "Redes",
      price: "Sob consulta",
      period: "",
      annual: null,
      description: "Várias unidades ou marcas.",
      features: ["Um cardápio por unidade", "Acessos separados", "Configuração assistida"],
      highlight: false,
      badge: "",
    },
  ],
  /** Mostrar login/senha do painel de demonstração na página comercial (defina no .env). */
  showDemoLogin: process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN === "true",
};
