import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { clientIp, rateLimit, route } from "@/lib/http";
import { CLICK_LABELS, recordEvent, TRACKED_PAGES } from "@/lib/repo/analytics";

const schema = z.object({
  k: z.enum(["view", "click"]),
  n: z.string().max(40),
  r: z.string().max(500).default(""),
  u: z.string().max(60).default(""),
  a: z.boolean().default(false),
});

/** Recebe as estatísticas anônimas das páginas de venda. Sempre responde 204. */
export const POST = route(async (req) => {
  try {
    const ip = clientIp(req);
    rateLimit(`t:${ip}`, 120, 60_000);
    const body = schema.parse(JSON.parse(await req.text()));
    const valid = body.k === "view" ? body.n in TRACKED_PAGES : body.n in CLICK_LABELS;
    // as visitas do próprio dono da plataforma e dos lojistas logados não entram na conta
    if (valid && !(await getSessionUser()))
      recordEvent({
        kind: body.k,
        name: body.n,
        referrer: body.r,
        utm: body.u,
        adClick: body.a,
        ip,
        ua: req.headers.get("user-agent") || "",
        ownHost: req.headers.get("x-forwarded-host") || req.headers.get("host") || "",
      });
  } catch {}
  return new Response(null, { status: 204 });
});
