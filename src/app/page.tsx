import type { Metadata } from "next";
import {
  ArrowRight,
  Bell,
  Layers,
  Wand2,
  Bike,
  Check,
  ClipboardList,
  MessageCircle,
  Palette,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { CommissionCalculator } from "@/components/landing/CommissionCalculator";
import { Track } from "@/components/analytics/Track";
import { SiteFooter } from "@/components/legal/SiteFooter";
import { asaasLive } from "@/lib/asaas";
import { BRAND } from "@/lib/brand";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { menuImportConfigured } from "@/lib/menu-import";
import { whatsappNumber } from "@/lib/format";

const FEATURES = [
  { icon: MessageCircle, title: "Pedido chega pronto no WhatsApp", text: "Itens, adicionais, endereço, pagamento e total numa mensagem só. Sem ida e volta." },
  { icon: Layers, title: "O cliente escolhe os extras sozinho", text: "Tamanhos, bordas e adicionais aparecem na hora da escolha, sem precisar perguntar." },
  { icon: ClipboardList, title: "Saiba o que está em preparo", text: "Pedidos numerados no painel: recebido, em preparo, saiu para entrega." },
  { icon: Bell, title: "Não deixe pedido passar", text: "Chegou pedido, o painel toca um alerta. Dá para receber aviso no celular também." },
  { icon: Bike, title: "Entrega do seu jeito", text: "Taxa por bairro, pedido mínimo, retirada no balcão e horário que abre e fecha sozinho." },
  { icon: QrCode, title: "Pix no valor certo", text: "O cliente vê sua chave e o QR Code com o valor do pedido. O dinheiro vai direto para a sua conta." },
  { icon: Palette, title: "Com a cara da sua loja", text: "Logo, banner, cores e fontes da sua marca. Não fica com cara de cardápio genérico." },
  { icon: Smartphone, title: "Nada para baixar", text: "Abre pelo link em qualquer celular, Android ou iPhone. Você muda preços na hora pelo painel." },
];

const FAQ_BASE: [string, string][] = [
  ["Preciso baixar algum aplicativo?", "Não. Você usa o painel pelo navegador do celular ou do computador. Se quiser, dá para adicionar o painel à tela inicial do celular, como um app."],
  ["O cliente precisa instalar alguma coisa?", "Não. Ele abre o seu link no navegador do celular (Android ou iPhone), escolhe e envia o pedido. Não precisa baixar app nem criar conta."],
  ["Como o pedido chega?", "O cliente envia o pedido e ele chega organizado no WhatsApp da loja, com itens, adicionais, endereço, forma de pagamento e total. O pedido também aparece numerado no painel, com alerta sonoro."],
  ["Vocês cobram comissão por pedido?", "Não. Você paga só a mensalidade do plano, não importa quantos pedidos receber."],
  ["Posso usar junto com o iFood?", "Pode. Muitas lojas usam os dois: o aplicativo para ser encontrado por clientes novos e o cardápio próprio para quem já conhece a loja pedir direto."],
  ["Como funciona o Pix?", "Você cadastra sua chave Pix no painel. Na hora do pedido, o cliente vê a chave e um QR Code com o valor exato. O pagamento vai direto para a sua conta: o dinheiro não passa por nós. Você confere o recebimento no seu banco."],
  ["Vocês montam o cardápio para mim?", "Ajudamos sim. Mande uma foto do seu cardápio pelo WhatsApp e nós ajudamos a organizar produtos, preços, categorias e adicionais. Depois você confere antes de começar."],
  ["Posso mudar preços e produtos?", "Sim, quando quiser, pelo painel: produtos, preços, fotos, adicionais, horários e taxas. O cardápio atualiza na hora."],
  ["Posso configurar entrega por bairro?", "Sim. Você cadastra os bairros com a taxa de cada um, define pedido mínimo e se aceita retirada no balcão."],
  ["Como funciona o teste de 3 dias?", "Você cria a conta com o nome da loja, seus dados (CPF ou CNPJ) e uma senha. A loja fica liberada por 3 dias sem pagar nada e não pedimos cartão no cadastro."],
  ["O que acontece quando o teste acaba?", "A primeira mensalidade vence no fim do teste. Você paga por Pix, boleto ou cartão, pelo link de pagamento no painel. Se não pagar, a loja é pausada depois de alguns dias, sem multa. Pagou, ela volta."],
  ["Posso cancelar?", "Pode, quando quiser, pelo próprio painel. Não tem fidelidade nem multa."],
  ["Preciso ter conhecimento técnico?", "Não. O painel foi feito para dono de loja: é preencher nome, preço e foto. Se travar em algo, chame a gente no WhatsApp."],
  ["Funciona para açaí, pizzaria e hamburgueria?", "Sim. Dá para cadastrar tamanhos (como 300 ml e 500 ml ou broto e grande), bordas, sabores e adicionais. Também serve para lanchonetes, pastelarias, marmitarias e outros deliverys."],
  ["Como recebo suporte?", "Pelo WhatsApp, com pessoas de verdade. É só chamar pelo botão desta página ou pelo painel."],
  ["Preciso de CNPJ?", "Não. Dá para assinar com CPF ou CNPJ."],
];

const PAINS = [
  { emoji: "📲", title: "WhatsApp lotado", text: "Na hora do pico, as conversas se acumulam e fica difícil responder todo mundo a tempo." },
  { emoji: "💬", title: "“Quanto é?” o dia inteiro", text: "Preço, sabor, taxa de entrega: as mesmas perguntas, várias vezes, enquanto a cozinha espera." },
  { emoji: "🎧", title: "Um áudio atrás do outro", text: "Para montar um pedido, é preciso ouvir vários áudios e juntar as informações." },
  { emoji: "📝", title: "Pedido incompleto", text: "Faltou o endereço, o troco ou o sabor. Aí começa a ida e volta de mensagens." },
  { emoji: "🧀", title: "Adicional esquecido", text: "O cliente pediu cheddar extra numa mensagem lá em cima e ninguém viu." },
  { emoji: "🗂️", title: "Difícil de organizar", text: "Sem um lugar só para os pedidos, fica difícil saber o que está em preparo e o que já saiu." },
];

const COMPARE: [string, string, string][] = [
  ["Como você paga", "Em geral, uma % de cada pedido (varia por app e plano)", "Mensalidade fixa"],
  ["Comissão por pedido", "Depende do contrato", "Nenhuma"],
  ["Identidade da loja", "Sua loja numa lista com outras", "Só a sua loja, com sua marca"],
  ["Link próprio", "Não", "Sim, seucardapioonline.com/sualoja"],
  ["Pedidos pelo WhatsApp", "Não", "Sim, chegam prontos"],
  ["Painel de pedidos", "Sim", "Sim"],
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
  // botão "Quero que vocês montem para mim" (o número fica em NEXT_PUBLIC_SALES_WHATSAPP)
  const assisted = wa("Olá! Quero ajuda para montar o cardápio da minha loja.") || sales;
  const cta = signup ? "/assinar" : sales;
  const ctaLabel = signup ? trialLabel : "Quero para minha loja";
  const reassure = signup
    ? [TRIAL_DAYS > 0 ? `${TRIAL_DAYS} dias de teste grátis` : null, "sem comissão por pedido", "não pede cartão"].filter(Boolean).join(" · ")
    : "Sem fidelidade · sem comissão por pedido";
  const steps = signup
    ? [
        { n: "1", title: "Crie sua conta", text: "Nome da loja, WhatsApp e pronto. Leva uns 2 minutos." },
        photoImport
          ? { n: "2", title: "Tire foto do cardápio", text: "A inteligência artificial ajuda a organizar nomes e preços. Você confere, ajusta e coloca as fotos." }
          : { n: "2", title: "Monte o cardápio", text: "Cadastre produtos, preços, tamanhos e adicionais pelo painel, sem depender de ninguém." },
        { n: "3", title: "Compartilhe e venda", text: "Coloque o link na bio do Instagram e no status do WhatsApp. Os pedidos chegam prontos." },
      ]
    : [
        { n: "1", title: "Montamos seu cardápio", text: "Você recebe o acesso ao painel com o cardápio configurado com a sua marca." },
        { n: "2", title: "Compartilhe o link", text: "Coloque na bio do Instagram, no status do WhatsApp e no Google." },
        { n: "3", title: "Receba pedidos", text: "Os pedidos chegam organizados no painel e no seu WhatsApp. É só confirmar e preparar." },
      ];
  const faq = photoImport
    ? [
        ...FAQ_BASE.slice(0, 7),
        ["Tenho que cadastrar produto por produto?", "Não precisa. Tire foto do seu cardápio de papel e a inteligência artificial ajuda a montar categorias, produtos e preços. Ela pode errar alguma coisa, então confira antes de publicar."] as [string, string],
        ...FAQ_BASE.slice(7),
      ]
    : FAQ_BASE;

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
            <a href="#calculadora" className="hover:text-white">
              Faça a conta
            </a>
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
              Seu cardápio digital. Seus pedidos no <span className="text-orange-400">WhatsApp</span>. Sem comissão por pedido.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-300">
              Seus clientes escolhem os produtos, tamanhos e adicionais pelo celular e enviam o pedido completo para o seu WhatsApp. A partir de{" "}
              <strong className="text-white">{BRAND.plans[0].price}/mês</strong>.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href={cta} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-600 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-orange-900/40 transition hover:bg-orange-500">
                {ctaLabel} <ArrowRight className="size-5" />
              </a>
              {assisted !== "#planos" && (
                <a href={assisted} data-track="montagem" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-6 py-4 font-bold ring-1 ring-white/25 transition hover:bg-white/20">
                  <Wand2 className="size-5" /> Quero que vocês montem para mim
                </a>
              )}
            </div>
            <p className="mt-3 text-sm text-stone-400">{reassure}</p>
            <a href={demo} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-300 underline underline-offset-4 hover:text-orange-200">
              Ver um cardápio de exemplo funcionando <ArrowRight className="size-4" />
            </a>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-300">
              {["Nada para o cliente baixar", "Pix com QR Code no valor certo", "Você muda preços quando quiser"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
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

      <section className="border-b border-stone-100 bg-stone-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-6 text-sm font-semibold text-stone-500">
          {["Hamburguerias", "Pizzarias", "Lanchonetes", "Açaí", "Pastelarias", "Cachorro-quente", "Marmitarias"].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </section>

      {/* ---------- dor ---------- */}
      <section className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Parece familiar?</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Sexta à noite, o WhatsApp lotado e o pedido saindo errado?</h2>
          <p className="mt-3 text-stone-600">Não é falta de cuidado: é muita coisa chegando ao mesmo tempo. Dá para facilitar.</p>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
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
      <section className="bg-stone-950 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-orange-400">Como o pedido chega</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Menos conversa. Mais pedido pronto.</h2>
            <p className="mt-4 text-lg text-stone-300">
              Seu cliente escolhe os produtos, informa os detalhes e envia o pedido organizado para o seu WhatsApp e para o painel. Você só confere e
              prepara.
            </p>
            <ul className="mt-6 space-y-2.5 text-stone-300">
              {["Itens, tamanhos e adicionais certinhos", "Endereço e forma de pagamento junto", "Total calculado, com a taxa de entrega"].map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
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

      {/* ---------- demonstração ---------- */}
      <section id="demonstracao" className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Demonstração</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Veja como seu cliente vai fazer um pedido.</h2>
            <p className="mt-4 text-lg text-stone-600">
              Abra a demonstração, escolha uma pizza, adicione os ingredientes e veja como o pedido funciona. É uma pizzaria de exemplo, com o mesmo
              sistema que a sua loja vai usar.
            </p>
            <a href={demo} className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-stone-900 px-6 py-3.5 font-bold text-white hover:bg-stone-800">
              Experimentar demonstração <ArrowRight className="size-4" />
            </a>
          </div>
          <a href={demo} className="group mx-auto block w-full max-w-xs" aria-label="Abrir a demonstração do cardápio">
            <div className="rounded-[2.4rem] border-[8px] border-stone-900 bg-stone-900 shadow-2xl transition group-hover:-translate-y-1">
              <div className="overflow-hidden rounded-[1.9rem] bg-[#faf6f0]">
                { }
                <img src="/demo/banner-pizzaria.svg" alt="" className="h-24 w-full object-cover" />
                <div className="px-4 pb-4">
                  <div className="-mt-7 flex items-end gap-3">
                    { }
                    <img src="/demo/logo-pizzaria.svg" alt="" className="size-14 rounded-full ring-4 ring-[#faf6f0]" />
                    <p className="pb-1 font-extrabold">Brasa &amp; Massa</p>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {[
                      ["pizza-margherita", "Margherita", "R$ 49,90"],
                      ["pizza-calabresa", "Calabresa", "R$ 46,90"],
                      ["pizza-quatro-queijos", "Quatro Queijos", "R$ 54,90"],
                    ].map(([img, n, pr]) => (
                      <div key={n} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-stone-200">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold">{n}</p>
                          <p className="text-xs font-semibold text-orange-700">{pr}</p>
                        </div>
                        { }
                        <img src={`/demo/${img}.svg`} alt="" className="size-12 rounded-xl" />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-full bg-orange-600 py-2.5 text-center text-sm font-bold text-white">Toque para testar</div>
                </div>
              </div>
            </div>
          </a>
        </div>
      </section>

      {/* ---------- montagem assistida ---------- */}
      {assisted !== "#planos" && (
        <section className="px-5 pb-20 lg:pb-24">
          <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[2.5rem] bg-orange-50 p-8 ring-1 ring-orange-200 sm:p-12 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-orange-700">Montagem assistida</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Sem tempo para montar o cardápio? Deixa com a gente.</h2>
              <p className="mt-4 text-lg text-stone-700">
                Você manda uma foto do seu cardápio atual e nós ajudamos a organizar os produtos, preços, categorias e adicionais. Depois, é só conferir e
                começar a testar sua loja.
              </p>
              <a
                href={assisted}
                data-track="montagem"
                className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-4 font-bold text-white shadow-lg shadow-emerald-900/10 hover:bg-emerald-700"
              >
                <MessageCircle className="size-5" /> Quero ajuda para montar meu cardápio
              </a>
            </div>
            <ol className="space-y-3">
              {["Mande a foto do cardápio no WhatsApp", "A gente organiza produtos e preços", "Você confere e começa o teste grátis"].map((t, i) => (
                <li key={t} className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-orange-100">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-600 font-extrabold text-white">{i + 1}</span>
                  <span className="font-semibold">{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ---------- calculadora ---------- */}
      <section id="calculadora" className="bg-stone-50">
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Faça a conta</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Quanto do seu lucro fica no aplicativo?</h2>
            <p className="mt-3 text-stone-600">Arraste com os números da sua loja e compare com uma mensalidade fixa.</p>
          </div>
          <div className="mt-10">
            <CommissionCalculator monthlyCents={PLANS.essencial.price_cents} ctaHref={cta} ctaLabel={ctaLabel} />
          </div>
        </div>
      </section>

      {photoImport && (
        <section className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Novo</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Tire uma foto do cardápio de papel. Transforme em digital.</h2>
              <p className="mt-4 text-lg text-stone-600">
                Nada de digitar produto por produto. A inteligência artificial ajuda a organizar nomes, descrições, preços e tamanhos. Ela pode errar
                alguma coisa, então confira as informações antes de publicar.
              </p>
              <a href={cta} className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-stone-900 px-6 py-3.5 font-bold text-white hover:bg-stone-800">
                {ctaLabel} <ArrowRight className="size-4" />
              </a>
            </div>
            <div className="grid gap-3">
              {[
                ["📸", "1. Tire uma foto", "Até 6 páginas do seu cardápio impresso."],
                ["📤", "2. Envie pelo painel", "Direto do celular, na área de produtos."],
                ["✨", "3. A IA organiza", "Ela separa categorias, nomes e preços."],
                ["✅", "4. Confira tudo", "Corrija o que for preciso antes de publicar."],
                ["🎨", "5. Personalize", "Coloque fotos, logo e as cores da sua loja."],
              ].map(([e, t, d]) => (
                <div key={t} className="flex items-center gap-4 rounded-2xl border border-stone-200 p-5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-2xl">{e}</span>
                  <div>
                    <p className="font-bold">{t}</p>
                    <p className="text-sm text-stone-600">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- como funciona ---------- */}
      <section id="como-funciona" className={photoImport ? "bg-stone-50" : ""}>
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Como funciona</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{signup ? "No ar hoje mesmo." : "No ar em poucos dias."}</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className={`rounded-3xl p-7 ${photoImport ? "bg-white ring-1 ring-stone-200" : "bg-stone-50"}`}>
                <span className="grid size-10 place-items-center rounded-full bg-stone-900 font-extrabold text-white">{s.n}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-stone-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- recursos ---------- */}
      <section id="recursos" className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Recursos</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">O que muda no dia a dia da sua loja.</h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-3xl border border-stone-200 p-6 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-200/60">
              <div className="grid size-11 place-items-center rounded-2xl bg-orange-50 text-orange-600">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- painel ---------- */}
      <section className="bg-stone-950 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-28">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-orange-400">Painel do lojista</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Controle total, sem precisar entender de tecnologia.</h2>
            <ul className="mt-6 space-y-3 text-stone-300">
              {[
                "Pedidos numerados, em tempo real, com alerta sonoro",
                "Recebido, em preparo, saiu para entrega: o cliente acompanha pelo link",
                "Cadastro de produtos com fotos, tamanhos e adicionais",
                "Marcar item como indisponível com um toque",
                "Login e senha individuais: cada loja vê só os próprios dados",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="/admin/login" className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-bold text-stone-900 hover:bg-stone-100">
                Acessar o painel <ArrowRight className="size-4" />
              </a>
            </div>
            {BRAND.showDemoLogin && (
              <p className="mt-4 text-sm text-stone-400">
                Painel de demonstração: <code className="rounded bg-white/10 px-1.5 py-0.5">admin@brasaemassa.demo</code> / senha{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5">pizza1234</code>
              </p>
            )}
          </div>
          {/* mock de pedido */}
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-orange-500/10 blur-2xl" />
            <p className="relative mb-2 text-right text-xs text-stone-400">Ilustração do painel</p>
            <div className="relative rounded-3xl bg-white p-5 text-stone-900 shadow-2xl ring-4 ring-orange-500/60">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-2xl font-extrabold">#128</p>
                  <p className="text-xs text-stone-500">Hoje, 20:41 · Entrega</p>
                </div>
                <span className="flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">
                  <Bell className="size-3.5 animate-ring" /> Novo pedido
                </span>
              </div>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>
                    <b>1x</b> Pepperoni Artesanal · Grande · Borda catupiry
                  </span>
                  <span>R$ 79,90</span>
                </div>
                <div className="flex justify-between">
                  <span>
                    <b>1x</b> Refrigerante 2 litros · Guaraná
                  </span>
                  <span>R$ 15,00</span>
                </div>
                <p className="rounded-lg bg-amber-50 px-2 py-1 text-amber-900">Obs.: sem cebola, por favor</p>
                <div className="flex justify-between border-t border-dashed pt-2 text-base font-extrabold">
                  <span>Total</span>
                  <span>R$ 101,90</span>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-orange-600 py-2.5 text-center text-sm font-bold text-white">Confirmar recebimento</div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- comparação ---------- */}
      <section className="mx-auto max-w-4xl px-5 py-20 lg:py-24">
        <h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">App de delivery e cardápio próprio</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-stone-600">
          Use os aplicativos para conquistar clientes. Use seu cardápio próprio para receber pedidos diretos de quem já conhece a sua loja.
        </p>
        <div className="mt-10 overflow-hidden rounded-3xl ring-1 ring-stone-200">
          <table className="w-full text-left text-sm sm:text-base">
            <thead>
              <tr className="bg-stone-50 text-stone-600">
                <th className="px-4 py-3 font-semibold" />
                <th className="px-4 py-3 font-semibold">App de delivery</th>
                <th className="bg-orange-600 px-4 py-3 font-bold text-white">Cardápio próprio</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([k, a, b]) => (
                <tr key={k} className="border-t border-stone-200">
                  <td className="px-4 py-3 font-semibold">{k}</td>
                  <td className="px-4 py-3 text-stone-500">{a}</td>
                  <td className="bg-orange-50 px-4 py-3 font-semibold text-stone-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="size-4 shrink-0 text-emerald-600" /> {b}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-center text-xs text-stone-500">As condições dos aplicativos variam conforme o contrato de cada loja.</p>
      </section>

      {/* ---------- planos ---------- */}
      <section id="planos" className="bg-stone-50">
        <div className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-wider text-orange-600">Planos</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Mensalidade fixa. Sem comissão por pedido.</h2>
            <p className="mt-3 text-stone-600">Os dois planos têm todos os recursos. A diferença é a quantidade de produtos.</p>
          </div>
          <div className="mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
            {BRAND.plans.map((p) => (
              <div key={p.name} className={`relative flex flex-col rounded-3xl p-7 ${p.highlight ? "bg-stone-950 text-white shadow-2xl" : "bg-white ring-1 ring-stone-200"}`}>
                {p.badge && <span className="absolute -top-3 left-7 rounded-full bg-orange-600 px-3 py-1 text-xs font-bold text-white">{p.badge}</span>}
                <h3 className="text-lg font-bold">{p.name}</h3>
                <p className={`mt-1 text-sm ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>{p.description}</p>
                <p className="mt-5 text-4xl font-extrabold tracking-tight">
                  {p.price}
                  <span className={`text-base font-medium ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>{p.period}</span>
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className={`size-4 shrink-0 ${p.highlight ? "text-orange-400" : "text-emerald-600"}`} /> {f}
                    </li>
                  ))}
                </ul>
                <a
                  href={signup && p.id ? `/assinar?plano=${p.id}` : sales}
                  className={`mt-7 rounded-2xl py-3 text-center font-bold transition ${p.highlight ? "bg-orange-600 text-white hover:bg-orange-500" : "bg-stone-900 text-white hover:bg-stone-800"}`}
                >
                  {signup && p.id ? "Começar meu teste grátis" : "Falar com a gente"}
                </a>
                {signup && p.id && sales !== "#planos" && (
                  <a href={sales} className={`mt-2 text-center text-sm underline underline-offset-2 ${p.highlight ? "text-stone-400" : "text-stone-500"}`}>
                    ou fale com a gente
                  </a>
                )}
              </div>
            ))}
          </div>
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
                ["Se não quiser continuar", "É só não pagar ou cancelar no painel. A loja é pausada, sem multa e sem fidelidade."],
                ["Precisa de ajuda?", "Chame a gente no WhatsApp. Também podemos ajudar a montar o seu cardápio."],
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
      <section className="mx-auto max-w-3xl px-5 py-20 lg:py-28">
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
