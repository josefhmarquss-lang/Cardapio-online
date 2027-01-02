import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { HttpError } from "./errors";

/** Leitura automática do cardápio por foto, com o Claude (API da Anthropic). */
export function menuImportConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

const MODEL = process.env.MENU_IMPORT_MODEL || "claude-opus-5-6";

const ExtractedMenu = z.object({
  categories: z.array(
    z.object({
      name: z.string(),
      products: z.array(
        z.object({
          name: z.string(),
          description: z.string(),
          /** Preço em centavos; 0 quando o produto só tem preço por tamanho ou não tem preço visível. */
          price_cents: z.number().int(),
          /** Preços por tamanho (P/M/G, 300 ml/500 ml...). Vazio se houver só um preço. */
          sizes: z.array(z.object({ name: z.string(), price_cents: z.number().int() })),
          /** Grupos de adicionais/complementos escolhidos pelo cliente (ex.: toppings do açaí, bordas, extras do lanche). */
          extras: z.array(
            z.object({
              name: z.string(),
              /** quantos o cliente pode escolher no máximo (0 = sem limite) */
              max: z.number().int(),
              /** quantos estão inclusos no preço sem custo (ex.: "3 toppings da sua escolha" = 3); 0 se todos são cobrados */
              free: z.number().int(),
              items: z.array(z.object({ name: z.string(), price_cents: z.number().int() })),
            }),
          ),
        }),
      ),
    }),
  ),
});
export type ExtractedMenu = z.infer<typeof ExtractedMenu>;

const PROMPT = `Estas fotos são do cardápio de um restaurante brasileiro (pode ter várias páginas).
Transcreva TODOS os produtos, agrupados nas categorias do próprio cardápio (ex.: "Pizzas Tradicionais", "Bebidas").

Regras:
- Use exatamente os nomes, descrições/ingredientes e preços que aparecem. Não invente nada: se não houver descrição, deixe "".
- Preços em centavos (R$ 39,90 = 3990).
- Se o produto tiver preços diferentes por tamanho (P/M/G, Broto/Grande, 300 ml/500 ml...), preencha "sizes" com cada tamanho e seu preço e coloque price_cents = 0.
- O mesmo vale para QUANTIDADES: se o mesmo produto aparece vendido em quantidades diferentes (ex.: "1 coxinha R$ 1,49", "5 coxinhas R$ 6,99", "10 coxinhas R$ 12,99"), mesmo que em categorias separadas por quantidade ("Salgados — 5 unidades"), junte num produto só com o nome simples ("Coxinha de frango"), "sizes" = [{"name":"1 unidade",...},{"name":"5 unidades",...},{"name":"10 unidades",...}] em ordem crescente e price_cents = 0. Não crie categorias só de quantidade: coloque o produto na categoria do tipo dele (ex.: "Salgados"). Se o produto só existe em uma quantidade, deixe a quantidade no nome (ex.: "Pastel de carne – 5 unidades").
- Combos, kits e "salgados mistos" (30/50/100 unidades) ficam numa categoria "Combos", a ÚLTIMA da lista; os mistos viram um produto só ("Salgados mistos") com as quantidades em "sizes".
- ADICIONAIS: listas de adicionais, complementos, toppings, coberturas, bordas ou extras (com ou sem preço) NÃO viram produtos. Elas viram um grupo em "extras" de cada produto ao qual se aplicam:
  - Se a lista pertence a um produto "monte do seu jeito"/"monte o seu", coloque o grupo só nesse produto (ex.: "Açaí Monte do Seu Jeito" com extras [{"name":"Toppings","max":0,"free":3,"items":[{"name":"Morango","price_cents":300},...]}]). "3 toppings da sua escolha" = free 3.
  - Se é uma lista geral de adicionais de uma categoria (ex.: "Adicionais do açaí", "Adicionais para lanches", "Bordas" das pizzas), repita o mesmo grupo em todos os produtos dessa categoria, com free 0.
  - max = limite de escolhas quando o cardápio diz ("escolha até 2"); senão 0. Sem preço = 0.
  - Produtos sem adicionais: extras = [].
- Se houver um só preço, sizes = [] e price_cents = o preço. Sem preço legível: price_cents = 0 e sizes = [].
- Corrija só erros óbvios de leitura; mantenha a grafia em português.
- Ignore textos que não são produtos (telefone, endereço, horários, propaganda).`;

const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
type ImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

const TEXT_PROMPT = `O texto abaixo é o cardápio de um restaurante brasileiro, copiado do WhatsApp, de um site ou digitado (pode estar bagunçado, com emojis e sem formatação).
Separe TODOS os produtos, agrupados por categoria. Se o texto não tiver categorias, crie categorias simples e óbvias (ex.: "Lanches", "Bebidas", "Porções").

${PROMPT.split("\n").slice(2).join("\n")}

<cardapio>
{{TEXTO}}
</cardapio>`;

/** Lê o cardápio a partir das fotos. */
export async function extractMenuFromImages(images: { mime: string; data: Buffer }[]): Promise<ExtractedMenu> {
  return extractMenu([
    ...images.map((img) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: (MIME.has(img.mime) ? img.mime : "image/jpeg") as ImageMime, data: img.data.toString("base64") },
    })),
    { type: "text" as const, text: PROMPT },
  ]);
}

/** Lê o cardápio a partir de um texto colado (WhatsApp, site, digitado). */
export async function extractMenuFromText(text: string): Promise<ExtractedMenu> {
  return extractMenu([{ type: "text" as const, text: TEXT_PROMPT.replace("{{TEXTO}}", text.replaceAll("</cardapio>", "")) }]);
}

type Content =
  | { type: "image"; source: { type: "base64"; media_type: ImageMime; data: string } }
  | { type: "text"; text: string };

async function extractMenu(content: Content[]): Promise<ExtractedMenu> {
  if (!menuImportConfigured()) throw new HttpError(503, "A leitura automática do cardápio ainda não está ativada.");
  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 20000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(ExtractedMenu) },
      messages: [
        {
          role: "user",
          content,
        },
      ],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, "Muitas leituras ao mesmo tempo. Tente de novo em um minuto.");
    if (e instanceof Anthropic.AuthenticationError) {
      console.error("[importar cardapio] chave da API inválida");
      throw new HttpError(503, "A leitura automática está indisponível no momento.");
    }
    if (e instanceof Anthropic.APIError) {
      console.error("[importar cardapio] erro da API", e.status, e.message);
      throw new HttpError(502, "Não conseguimos ler o cardápio agora. Tente de novo.");
    }
    if (e instanceof SyntaxError) throw new HttpError(502, "Não conseguimos ler o cardápio. Tente de novo.");
    throw e;
  }
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    console.warn("[importar cardapio] resposta sem resultado:", response.stop_reason, JSON.stringify(response.usage));
    throw new HttpError(422, "Não conseguimos ler esse cardápio. Tente fotos mais nítidas (ou um texto mais completo).");
  }
  return response.parsed_output;
}
