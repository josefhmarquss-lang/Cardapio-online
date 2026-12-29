import crypto from "node:crypto";
import { addDays, todayYmd } from "../billing-state";
import { db } from "../db";

/** Páginas acompanhadas e o nome que aparece no painel. */
export const TRACKED_PAGES: Record<string, string> = {
  "/": "Página inicial (vendas)",
  "/assinar": "Página de cadastro",
  demo: "Cardápio de exemplo",
};

export const CLICK_LABELS: Record<string, string> = {
  cta: "Cliques em “Testar grátis”",
  whatsapp: "Cliques no WhatsApp",
  demo: "Cliques no cardápio de exemplo",
  login: "Cliques em “Entrar”",
  montagem: "Cliques em “Quero que vocês montem”",
  planos: "Cliques em “Planos”",
};

export const RETENTION_DAYS = 400;

// sal secreto que muda todo dia: o mesmo visitante conta 1 vez por dia, sem dar para identificar quem é
function secret(): string {
  const d = db();
  d.exec("CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  const row = d.prepare("SELECT v FROM app_kv WHERE k = 'analytics_salt'").get() as { v: string } | undefined;
  if (row) return row.v;
  const v = crypto.randomBytes(24).toString("hex");
  d.prepare("INSERT OR IGNORE INTO app_kv (k, v) VALUES ('analytics_salt', ?)").run(v);
  return (d.prepare("SELECT v FROM app_kv WHERE k = 'analytics_salt'").get() as { v: string }).v;
}
let cachedSecret = "";
function visitorHash(ip: string, ua: string, day: string) {
  cachedSecret ||= secret();
  return crypto.createHash("sha256").update(`${cachedSecret}|${day}|${ip}|${ua}`).digest("base64url").slice(0, 16);
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|telegram|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch|go-http/i;

export function sourceOf(referrer: string, utm: string, ownHost: string, adClick: boolean): string {
  const u = utm.trim().toLowerCase();
  if (u) {
    if (/insta|ig/.test(u)) return adClick ? "Anúncio (Instagram/Facebook)" : "Instagram";
    if (/face|fb|meta/.test(u)) return adClick ? "Anúncio (Instagram/Facebook)" : "Facebook";
    if (/whats|wa|zap/.test(u)) return "WhatsApp";
    if (/tiktok/.test(u)) return "TikTok";
    if (/google/.test(u)) return "Google";
    if (/panfleto|qr|flyer/.test(u)) return "Panfleto / QR Code";
    return u.slice(0, 30);
  }
  if (adClick) return "Anúncio (Instagram/Facebook)";
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {}
  if (!host) return "Direto / WhatsApp";
  if (ownHost && host === ownHost.replace(/^www\./, "").split(":")[0]) return "Navegação no site";
  if (host.includes("instagram")) return "Instagram";
  if (host.includes("facebook") || host === "fb.com" || host.startsWith("lm.facebook")) return "Facebook";
  if (host.includes("whatsapp") || host === "wa.me") return "WhatsApp";
  if (host.includes("google")) return "Google";
  if (host.includes("tiktok")) return "TikTok";
  if (host.includes("youtube")) return "YouTube";
  if (host.includes("bing") || host.includes("yahoo") || host.includes("duckduckgo")) return "Outros buscadores";
  return host.slice(0, 40);
}

export function recordEvent(input: {
  kind: "view" | "click";
  name: string;
  referrer: string;
  utm: string;
  adClick: boolean;
  ip: string;
  ua: string;
  ownHost: string;
}) {
  if (!input.ua || BOT.test(input.ua)) return;
  const day = todayYmd();
  const device = /mobi|android|iphone|ipad/i.test(input.ua) ? "Celular" : "Computador";
  db()
    .prepare("INSERT INTO site_events (day, kind, name, source, visitor, device) VALUES (?, ?, ?, ?, ?, ?)")
    .run(day, input.kind, input.name, sourceOf(input.referrer, input.utm, input.ownHost, input.adClick), visitorHash(input.ip, input.ua, day), device);
}

export function purgeOldEvents(): number {
  return db().prepare("DELETE FROM site_events WHERE day < ?").run(addDays(todayYmd(), -RETENTION_DAYS)).changes;
}

export type AnalyticsOverview = {
  days: number;
  from: string;
  to: string;
  totals: { views: number; visitors: number; landing_visitors: number; signup_page_visitors: number; signups: number; cta: number; whatsapp: number };
  daily: { day: string; views: number; visitors: number }[];
  pages: { name: string; label: string; views: number; visitors: number }[];
  sources: { source: string; visitors: number; views: number }[];
  devices: { device: string; visitors: number }[];
  clicks: { name: string; label: string; count: number }[];
};

export function analyticsOverview(days: number): AnalyticsOverview {
  const to = todayYmd();
  const from = addDays(to, -(days - 1));
  const d = db();
  const q = <T>(sql: string, ...args: unknown[]) => d.prepare(sql).all(from, to, ...args) as T[];
  const one = (sql: string, ...args: unknown[]) => (d.prepare(sql).get(from, to, ...args) as { n: number }).n;
  const W = "day BETWEEN ? AND ?";

  // visitante único = visitante distinto por dia (o hash muda a cada dia)
  const views = one(`SELECT COUNT(*) n FROM site_events WHERE ${W} AND kind='view'`);
  const visitors = one(`SELECT COUNT(DISTINCT day || visitor) n FROM site_events WHERE ${W} AND kind='view'`);
  const landing = one(`SELECT COUNT(DISTINCT day || visitor) n FROM site_events WHERE ${W} AND kind='view' AND name='/'`);
  const signupPage = one(`SELECT COUNT(DISTINCT day || visitor) n FROM site_events WHERE ${W} AND kind='view' AND name='/assinar'`);
  const signups = (
    d
      .prepare("SELECT COUNT(DISTINCT user_id) n FROM consents WHERE document = 'termos+privacidade' AND substr(accepted_at,1,10) BETWEEN ? AND ?")
      .get(from, to) as { n: number }
  ).n;
  const clicksRaw = q<{ name: string; count: number }>(`SELECT name, COUNT(*) count FROM site_events WHERE ${W} AND kind='click' GROUP BY name ORDER BY count DESC`);

  const dailyRows = q<{ day: string; views: number; visitors: number }>(
    `SELECT day, COUNT(*) views, COUNT(DISTINCT visitor) visitors FROM site_events WHERE ${W} AND kind='view' GROUP BY day`,
  );
  const byDay = new Map(dailyRows.map((r) => [r.day, r]));
  const daily = Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i);
    return { day, views: byDay.get(day)?.views ?? 0, visitors: byDay.get(day)?.visitors ?? 0 };
  });

  return {
    days,
    from,
    to,
    totals: {
      views,
      visitors,
      landing_visitors: landing,
      signup_page_visitors: signupPage,
      signups,
      cta: clicksRaw.find((c) => c.name === "cta")?.count ?? 0,
      whatsapp: clicksRaw.find((c) => c.name === "whatsapp")?.count ?? 0,
    },
    daily,
    pages: q<{ name: string; views: number; visitors: number }>(
      `SELECT name, COUNT(*) views, COUNT(DISTINCT day || visitor) visitors FROM site_events WHERE ${W} AND kind='view' GROUP BY name ORDER BY visitors DESC`,
    ).map((p) => ({ ...p, label: TRACKED_PAGES[p.name] ?? p.name })),
    sources: q<{ source: string; visitors: number; views: number }>(
      `SELECT source, COUNT(DISTINCT day || visitor) visitors, COUNT(*) views FROM site_events WHERE ${W} AND kind='view' AND source <> 'Navegação no site' GROUP BY source ORDER BY visitors DESC LIMIT 15`,
    ),
    devices: q<{ device: string; visitors: number }>(
      `SELECT device, COUNT(DISTINCT day || visitor) visitors FROM site_events WHERE ${W} AND kind='view' GROUP BY device ORDER BY visitors DESC`,
    ),
    clicks: clicksRaw.map((c) => ({ ...c, label: CLICK_LABELS[c.name] ?? c.name })),
  };
}
