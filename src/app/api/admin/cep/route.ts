import { requireOwner } from "@/lib/auth";
import { json, route } from "@/lib/http";

/** Busca o endereço de um CEP (ViaCEP) para a configuração inicial. */
export const GET = route(async (req) => {
  await requireOwner();
  const cep = (new URL(req.url).searchParams.get("cep") ?? "").replace(/\D/g, "");
  if (cep.length !== 8) return json({ found: false });
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000) });
    const d = await r.json();
    if (!d || d.erro) return json({ found: false });
    return json({ found: true, street: d.logradouro ?? "", neighborhood: d.bairro ?? "", city: d.localidade ?? "", state: d.uf ?? "" });
  } catch {
    return json({ found: false });
  }
});
