/** Simulador mínimo da API da Anthropic para testar a importação de cardápio por foto. */
import http from "node:http";

export const FAKE_MENU = {
  categories: [
    {
      name: "Pizzas",
      products: [
        { name: "Calabresa", description: "Molho, mussarela, calabresa e cebola", price_cents: 0, sizes: [{ name: "Média", price_cents: 4290 }, { name: "Grande", price_cents: 5490 }] },
        { name: "Mussarela", description: "Molho e mussarela", price_cents: 3990, sizes: [] },
      ],
    },
    { name: "Bebidas", products: [{ name: "Guaraná 2L", description: "", price_cents: 1200, sizes: [] }] },
  ],
};

export function startFakeAnthropic(port = 3998) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const parsed = JSON.parse(body || "{}");
      requests.push({ url: req.url, headers: req.headers, body: parsed });
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          id: "msg_fake",
          type: "message",
          role: "assistant",
          model: parsed.model,
          content: [{ type: "text", text: JSON.stringify(FAKE_MENU) }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 100, output_tokens: 100 },
        }),
      );
    });
  });
  server.listen(port);
  return { requests, close: () => server.close() };
}
