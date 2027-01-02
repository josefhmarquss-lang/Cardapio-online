import type { Metadata } from "next";
import { ArrowRight, Check, MessageCircle, ShieldCheck } from "lucide-react";
import { Track } from "@/components/analytics/Track";
import { SiteFooter } from "@/components/legal/SiteFooter";
import { asaasLive } from "@/lib/asaas";
import { BRAND } from "@/lib/brand";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { PricingPlans } from "@/components/PricingPlans";
import { promoOpen } from "@/lib/repo/billing";
import { menuImportConfigured } from "@/lib/menu-import";
import { whatsappNumber } from "@/lib/format";

const STEPS_HOW = [
  { title: "Crie sua conta", text: "Nome da loja, WhatsApp e seus dados de acesso. Leva 1 minuto." },
  { title: "Mande a foto do cardápio", text: "Tire uma foto do seu cardápio de papel: a gente lê produtos e preços e monta tudo." },
  { title: "Configure em 5 etapas", text: "Endereço pelo CEP, horário, taxa de entrega e Pix, com o passo a passo guiando você." },
  { title: "Divulgue o link", text: "Coloque na bio do Instagram e no status do WhatsApp. Os pedidos começam a chegar." },
];

const FEATURES = [
  { emoji: "📲", title: "Pedido pronto no WhatsApp", text: "Itens, adicionais, endereço, pagamento e total numa mensagem só. Nada de anotar à mão." },
  { emoji: "🔔", title: "Painel de pedidos com alerta", text: "Cada pedido chega numerado, com som, para você acompanhar do preparo à entrega." },
  { emoji: "💠", title: "Pix com QR Code no valor certo", text: "O cliente paga direto na sua conta. O dinheiro não passa pela gente." },
  { emoji: "📸", title: "Cardápio montado pela foto", text: "Mande a foto do cardápio de papel e os produtos entram sozinhos, com preço.", photo: true },
  { emoji: "🛵", title: "Taxa por bairro e pedido mínimo", text: "Cobre uma taxa única ou uma por bairro. Retirada no local também." },
  { emoji: "🕒", title: "Horário automático", text: "O cardápio abre e fecha sozinho no seu horário. Fora dele, o cliente vê que a loja está fechada." },
  { emoji: "🍕", title: "Tamanhos e adicionais", text: "Pizza meio a meio, borda, ponto da carne, bebida gelada: do jeito que sua loja vende." },
  { emoji: "🎨", title: "A cara da sua loja", text: "Sua logo, suas cores e suas fotos. Um link só seu para divulgar." },
  { emoji: "📱", title: "Funciona no celular", text: "Você controla tudo pelo celular. O cliente não baixa nada e não cria conta." },
];

const TRUST: [string, string][] = [
  ["0%", "de comissão por pedido"],
  [`${TRIAL_DAYS} dias`, "grátis para testar"],
  ["Sem fidelidade", "cancele quando quiser"],
  ["Suporte", "pelo WhatsApp, com gente de verdade"],
];

const FAQ_BASE: [string, string][] = [
  ["Preciso baixar algum aplicativo?", "Não. Você usa o painel pelo navegador do celular ou do computador. Se quiser, dá para adicionar o painel à tela inicial do celular, como um app."],
  ["O cliente precisa instalar alguma coisa?", "Não. Ele abre o seu link no navegador do celular (Android ou iPhone), escolhe e envia o pedido. Não precisa baixar app nem criar conta."],
  ["Como o pedido chega?", "O cliente envia o pedido e ele chega organizado no WhatsApp da loja, com itens, adicionais, endereço, forma de pagamento e total. O pedido também aparece numerado no painel, com alerta sonoro."],
  ["Vocês cobram comissão por pedido?", "Não. Você paga só a mensalidade do plano, não importa quantos pedidos receber."],
  ["Tem plano anual?", "Tem. No plano anual você paga uma vez por ano e economiza quase 2 meses em relação ao mensal. Dá para pagar no Pix, boleto ou cartão."],
  ["Posso usar junto com o iFood?", "Pode. Muitas lojas usam os dois: o aplicativo para ser encontrado por clientes novos e o cardápio próprio para quem já conhece a loja pedir direto."],
  ["Como funciona o Pix?", "Você cadastra sua chave Pix no painel. Na hora do pedido, o cliente vê a chave e um QR Code com o valor exato. O pagamento vai direto para a sua conta: o dinheiro não passa por nós. Você confere o recebimento no seu banco."],
  ["Vocês montam o cardápio para mim?", "Ajudamos sim. Mande uma foto do seu cardápio pelo WhatsApp e nós ajudamos a organizar produtos, preços, categorias e adicionais. Depois você confere antes de começar."],
  ["Posso mudar preços e produtos?", "Sim, quando quiser, pelo painel: produtos, preços, fotos, adicionais, horários e taxas. O cardápio atualiza na hora."],
  ["Posso configurar entrega por bairro?", "Sim. Você cadastra os bairros com a taxa de cada um, define pedido mínimo e se aceita retirada no balcão."],
  ["Como funciona o teste de 3 dias?", "Você cria a conta com o nome da loja, seus dados (CPF ou CNPJ) e uma senha. A loja fica liberada por 3 dias sem pagar nada e não pedimos cartão no cadastro."],
  ["O que acontece quando o teste acaba?", "A primeira mensalidade vence no fim do teste. Você paga por Pix, boleto ou cartão, pelo link de pagamento no painel. Se não pagar, a loja é pausada depois de alguns dias, sem multa. Pagou, ela volta."],
  ["Posso cancelar?", "Pode, quando quiser. Não tem fidelidade nem multa: é só não pagar a próxima mensalidade."],
  ["Preciso ter conhecimento técnico?", "Não. O painel foi feito para dono de loja: é preencher nome, preço e foto. Se travar em algo, chame a gente no WhatsApp."],
  ["Funciona para açaí, pizzaria e hamburgueria?", "Sim. Dá para cadastrar tamanhos (como 300 ml e 500 ml ou broto e grande), bordas, sabores e adicionais. Também serve para lanchonetes, pastelarias, marmitarias e outros deliverys."],
  ["Como recebo suporte?", "Pelo WhatsApp, com pessoas de verdade. É só chamar pelo botão desta página ou pelo painel."],
  ["Preciso de CNPJ?", "Não. Dá para assinar com CPF ou CNPJ."],
];

const PAINS = [
  { emoji: "📲", title: "WhatsApp lotado", text: "Na hora do pico, as conversas se acumulam e fica difícil responder todo mundo a tempo." },
  { emoji: "💬", title: "“Quanto é?” o dia inteiro", text: "Preço, sabor, taxa de entrega: as mesmas perguntas, várias vezes, enquanto a cozinha espera." },
  { emoji: "📝", title: "Pedido incompleto", text: "Faltou o endereço, o troco ou o sabor. Aí começa a ida e volta de mensagens." },
];

const EXAMPLE_ORDER: [string, string][] = [
  ["2x X-Bacon", "R$ 44,00"],
  ["1x Adicional cheddar", "R$ 4,00"],
  ["1x Refrigerante lata", "R$ 7,00"],
  ["Entrega", "R$ 5,00"],
];

// lê a configuração de pagamentos a cada acesso
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Cardápio digital para delivery com pedidos no WhatsApp, sem comissão | ${BRAND.searchName}`,
  description:
    "Cardápio digital para hamburgueria, pizzaria, açaí e lanchonete. O cliente escolhe pelo celular e o pedido chega pronto no seu WhatsApp. Sem comissão por pedido, a partir de R$ 59,90/mês. Teste 3 dias grátis.",
  alternates: { canonical: "/" },
  keywords: [
    "cardápio digital",
    "cardápio online",
    "cardápio digital para WhatsApp",
    "cardápio para delivery",
    "cardápio digital para hamburgueria",
    "cardápio digital para pizzaria",
    "cardápio digital para açaí",
    "sistema de pedidos pelo WhatsApp",
    "cardápio digital sem comissão",
  ],
  openGraph: {
    title: `Seu cardápio digital. Seus pedidos no WhatsApp. Sem comissão por pedido. | ${BRAND.searchName}`,
    description: "O cliente escolhe pelo celular e o pedido chega pronto no seu WhatsApp. A partir de R$ 59,90/mês. Teste 3 dias grátis.",
    url: "/",
  },
};

function jsonLd(faq: string[][]) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: BRAND.searchName,
      alternateName: [BRAND.name, "seucardapioonline", "Seu Cardápio Online"],
      url: BRAND.siteUrl,
      sameAs: [BRAND.instagram],
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: BRAND.searchName, alternateName: BRAND.name, url: BRAND.siteUrl, inLanguage: "pt-BR" },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: BRAND.searchName,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: BRAND.siteUrl,
      offers: Object.values(PLANS).map((p) => ({ "@type": "Offer", name: `Plano ${p.name}`, price: (p.price_cents / 100).toFixed(2), priceCurrency: "BRL" })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
  // "<" escapado para o JSON nunca fechar a tag <script>
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

export default function Home() {
  const demo = `/${BRAND.demoSlug}`;
  const signup = asaasLive();
  const photoImport = menuImportConfigured();
  const trialLabel = TRIAL_DAYS > 0 ? "Criar meu cardápio grátis" : "Criar meu cardápio";
  const wa = (msg: string) => (BRAND.salesWhatsapp ? `https://wa.me/${whatsappNumber(BRAND.salesWhatsapp)}?text=${encodeURIComponent(msg)}` : "");
  const sales = wa("Olá! Quero um cardápio digital para minha loja.") || "#planos";
  // link pequeno "Precisa que a gente monte para você? Fale com o suporte" (número em NEXT_PUBLIC_SALES_WHATSAPP)
  const assisted = wa("Olá! Quero ajuda para montar o cardápio da minha loja.") || sales;
  const cta = signup ? "/assinar" : sales;
  const ctaLabel = signup ? trialLabel : "Quero para minha loja";
  const reassure = signup
    ? [TRIAL_DAYS > 0 ? `${TRIAL_DAYS} dias de teste grátis` : null, "sem comissão por pedido", "não pede cartão"].filter(Boolean).join(" · ")
    : "Sem fidelidade · sem comissão por pedido";
  const pick = (q: string) => FAQ_BASE.find(([k]) => k === q)!;
  const faq: [string, string][] = [
    pick("O cliente precisa instalar alguma coisa?"),
    pick("Vocês cobram comissão por pedido?"),
    ...(photoImport
      ? [["Tenho que cadastrar produto por produto?", "Não precisa. Tire foto do seu cardápio de papel e a inteligência artificial ajuda a montar categorias, produtos e preços. Confira antes de publicar."] as [string, string]]
      : []),
    pick("Como funciona o Pix?"),
    pick("O que acontece quando o teste acaba?"),
    pick("Posso cancelar?"),
    pick("Posso usar junto com o iFood?"),
  ];

  return (
    <div className="bg-white pb-20 text-stone-900 md:pb-0">
      <Track page="/" demoSlug={BRAND.demoSlug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faq)} />
      {/* ---------- topo ---------- */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <a href="/" className="flex items-center gap-2.5 text-lg font-extrabold text-white">
            <span className="grid size-9 place-items-center rounded-xl bg-orange-600 text-sm">{BRAND.short}</span>
            {BRAND.name}
          </a>
          <nav className="hidden items-center gap-8 text-sm font-medium text-stone-300 md:flex">
            <a href="#como-funciona" className="hover:text-white">
              Como funciona
            </a>
            <a href="#planos" className="hover:text-white">
              Planos
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <a href="/admin/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">
              Entrar
            </a>
            <a href={cta} className="hidden rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white hover:bg-orange-500 sm:inline-flex">
              {signup ? "Testar grátis" : "Quero o meu"}
            </a>
          </div>
        </div>
      </header>

      {/* ---------- hero ---------- */}
      <section className="relative overflow-hidden bg-stone-950 text-white">
        { }
        <img src="/demo/banner-pizzaria.svg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950 via-stone-950/85 to-stone-950/30" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-32 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-36">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-300 ring-1 ring-orange-400/30">
              🍔 Para hamburguerias, pizzarias, lanchonetes e açaí
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.25rem]">
              Pedidos prontos no seu <span className="text-orange-400">WhatsApp</span>. Sem comissão.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-300">
              O cliente escolhe pelo link e o pedido chega completo. A partir de <strong className="whitespace-nowrap text-white">{BRAND.plans[0].price}/mês</strong>.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href={cta} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-600 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-orange-900/40 transition hover:bg-orange-500">
                {ctaLabel} <ArrowRight className="size-5" />
              </a>
            </div>
            <p className="mt-3 text-sm text-stone-400">{reassure}</p>
            <a href={demo} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-300 underline underline-offset-4 hover:text-orange-200">
              Ver um cardápio de exemplo funcionando <ArrowRight className="size-4" />
            </a>
          </div>

          {/* celular com a demonstração ao vivo */}
          <div className="relative mx-auto hidden w-[320px] lg:block">
            <div className="absolute -inset-10 rounded-full bg-orange-500/20 blur-3xl" />
            <div className="relative rounded-[3rem] border-[10px] border-stone-800 bg-stone-800 shadow-2xl">
              <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-stone-900" />
              <iframe src={demo} title="Demonstração do cardápio" className="h-[640px] w-full rounded-[2.3rem] bg-white" loading="lazy" />
            </div>
            <p className="mt-4 text-center text-xs text-stone-400">Demonstração ao vivo — pode clicar e testar</p>
          </div>
        </div>
      </section>

      {/* ---------- dor ---------- */}
      <section className="mx-auto max-w-6xl px-5 py-14 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Parece familiar?</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Sexta à noite, o WhatsApp lotado e o pedido saindo errado?</h2>
          <p className="mt-3 text-stone-600">Não é falta de cuidado: é muita coisa chegando ao mesmo tempo. Dá para facilitar.</p>
        </div>
        <div className="mt-10 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {PAINS.map((p) => (
            <div key={p.title} className="rounded-3xl border border-stone-200 p-4 sm:p-6">
              <span className="text-2xl sm:text-3xl">{p.emoji}</span>
              <h3 className="mt-2 font-bold sm:mt-3 sm:text-lg">{p.title}</h3>
              <p className="mt-1 text-sm text-stone-600 sm:mt-1.5 sm:text-base">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- pedido pronto ---------- */}
      <section id="como-funciona" className="bg-stone-950 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-orange-400">Como funciona</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Menos conversa. Mais pedido pronto.</h2>
            <p className="mt-4 text-lg text-stone-300">
              Seu cliente escolhe os produtos, informa os detalhes e envia o pedido organizado para o seu WhatsApp e para o painel. Você só confere e
              prepara.
            </p>
            <ul className="mt-6 space-y-2.5 text-stone-300">
              {["Itens, adicionais, endereço e total numa mensagem só", "Pix com QR Code no valor certo, direto na sua conta", "Sem comissão: você paga só a mensalidade", photoImport ? "Monte o cardápio tirando foto do cardápio de papel" : "Você monta e muda os preços quando quiser"].map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
            <a href={demo} className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 font-bold text-stone-900 hover:bg-stone-100">
              Testar a demonstração <ArrowRight className="size-4" />
            </a>
          </div>
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-emerald-500/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-3xl bg-[#efeae2] text-stone-900 shadow-2xl">
              <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
                <span className="grid size-9 place-items-center rounded-full bg-white/20 text-sm font-bold">🍔</span>
                <div>
                  <p className="text-sm font-bold">Sua loja</p>
                  <p className="text-xs text-white/70">WhatsApp</p>
                </div>
              </div>
              <div className="p-4">
                <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-4 text-sm shadow-sm">
                  <p className="font-extrabold">NOVO PEDIDO #001</p>
                  <div className="mt-2 space-y-1">
                    {EXAMPLE_ORDER.map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4">
                        <span>{k}</span>
                        <span className="tabular-nums">{v}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2">Pagamento: Pix</p>
                  <div className="mt-2 flex justify-between border-t border-emerald-900/15 pt-2 font-extrabold">
                    <span>Total</span>
                    <span className="tabular-nums">R$ 60,00</span>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-stone-400">Exemplo ilustrativo de pedido</p>
          </div>
        </div>
      </section>

      {/* ---------- passo a passo ---------- */}
      <section id="passo-a-passo" className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Passo a passo</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Sua loja no ar em poucos minutos</h2>
          <p className="mt-3 text-stone-600">Sem técnico, sem instalar nada. O próprio sistema vai te guiando em cada etapa.</p>
        </div>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS_HOW.map((st, i) => (
            <li key={st.title} className="relative rounded-3xl border border-stone-200 bg-white p-6">
              <span className="grid size-10 place-items-center rounded-full bg-orange-600 text-lg font-extrabold text-white">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{st.title}</h3>
              <p className="mt-1.5 text-stone-600">{i === 1 && !photoImport ? "Cadastre seus produtos com preço, foto, tamanhos e adicionais." : st.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <a href={cta} className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-6 py-3.5 font-bold text-white hover:bg-orange-500">
            {ctaLabel} <ArrowRight className="size-4" />
          </a>
        </div>
      </section>

      {/* ---------- funções ---------- */}
      <section id="funcoes" className="bg-stone-50">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Funções</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Tudo o que o seu delivery precisa, num lugar só</h2>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.filter((f) => photoImport || !f.photo).map((f) => (
              <div key={f.title} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
                <span className="grid size-11 place-items-center rounded-2xl bg-orange-50 text-2xl">{f.emoji}</span>
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-1 text-sm text-stone-600">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 grid gap-3 rounded-3xl bg-stone-950 p-6 text-white sm:grid-cols-4 sm:p-8">
            {TRUST.map(([big, small]) => (
              <div key={big}>
                <p className="text-2xl font-extrabold text-orange-400">{big}</p>
                <p className="text-sm text-stone-300">{small}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- planos ---------- */}
      <section id="planos" className="bg-stone-50">
        <div className="mx-auto max-w-6xl px-5 py-16 lg:py-24">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Planos</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Mensalidade fixa. Sem comissão por pedido.</h2>
            <p className="mt-3 text-stone-600">Os dois planos têm todos os recursos. A diferença é a quantidade de produtos.</p>
          </div>
          <PricingPlans plans={BRAND.plans} signup={!!signup} sales={sales} promo={!!signup && promoOpen()} />
        </div>
      </section>

      {signup && (
        <div className="bg-stone-50 px-5 pb-16">
          <div className="mx-auto max-w-4xl rounded-3xl bg-white p-6 ring-1 ring-stone-200 sm:p-8">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-9 shrink-0 text-emerald-600" />
              <p className="text-lg font-bold">Como funciona o teste grátis</p>
            </div>
            <ul className="mt-5 grid gap-4 text-sm text-stone-700 sm:grid-cols-2">
              {[
                ["Quanto tempo dura", `${TRIAL_DAYS} dias, com tudo liberado. Não pedimos cartão no cadastro.`],
                ["Depois do teste", "A mensalidade vence no fim do teste. Você paga por Pix, boleto ou cartão pelo painel."],
                ["Se não quiser continuar", "É só não pagar. A loja é pausada, sem multa e sem fidelidade."],
                ["Precisa de ajuda?", "Chame a gente no WhatsApp."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="block text-stone-900">{t}</strong>
                    {d}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ---------- perguntas ---------- */}
      <section className="mx-auto max-w-3xl px-5 py-16 lg:py-20">
        <h2 className="text-center text-3xl font-extrabold tracking-tight">Perguntas frequentes</h2>
        <div className="mt-10 divide-y divide-stone-200 rounded-3xl border border-stone-200">
          {faq.map(([q, a]) => (
            <details key={q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
                {q}
                <span className="text-xl text-stone-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-stone-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-5 pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-orange-600 px-8 py-14 text-center text-white">
          { }
          <img src="/demo/pizza-pepperoni.svg" alt="" className="absolute -right-20 -top-20 size-72 rounded-full opacity-25" />
          { }
          <img src="/demo/pizza-margherita.svg" alt="" className="absolute -bottom-24 -left-16 size-64 rounded-full opacity-25" />
          <h2 className="relative text-3xl font-extrabold tracking-tight sm:text-4xl">Seu delivery merece um cardápio próprio.</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-orange-100">
            Crie sua loja, receba pedidos organizados e venda pelo WhatsApp sem comissão por pedido.{signup && TRIAL_DAYS > 0 ? ` ${TRIAL_DAYS} dias de teste grátis.` : " Sem fidelidade."}
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={cta} className="rounded-2xl bg-white px-6 py-4 font-bold text-orange-700 hover:bg-orange-50">
              {signup ? "Criar minha loja grátis" : ctaLabel}
            </a>
            <a href={sales} className="rounded-2xl bg-orange-700 px-6 py-4 font-bold hover:bg-orange-800">
              Falar com nossa equipe
            </a>
          </div>
        </div>
        {assisted !== "#planos" && (
          <p className="mt-6 text-center text-sm text-stone-500">
            Precisa que a gente monte para você?{" "}
            <a href={assisted} data-track="montagem" className="font-semibold text-stone-700 underline underline-offset-2">
              Fale com o suporte
            </a>
          </p>
        )}
      </section>

      <SiteFooter />

      {/* barra fixa no celular */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 p-3 backdrop-blur md:hidden">
        <div className="flex gap-2">
          <a href={cta} className="flex-1 rounded-xl bg-orange-600 py-3 text-center font-bold text-white">
            {ctaLabel}
          </a>
          {sales !== "#planos" && (
            <a href={sales} aria-label="Falar no WhatsApp" className="grid w-12 place-items-center rounded-xl bg-emerald-500 text-white">
              <MessageCircle className="size-5" />
            </a>
          )}
        </div>
      </div>
      {sales !== "#planos" && (
        <a
          href={sales}
          className="fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 font-bold text-white shadow-lg shadow-emerald-900/20 hover:bg-emerald-600 md:inline-flex"
        >
          <MessageCircle className="size-5" /> Tirar dúvidas
        </a>
      )}
    </div>
  );
}
