import { HttpError } from "../errors";
import { db } from "../db";
import type { Store } from "../types";

const BOOL_FIELDS = [
  "delivery_enabled",
  "pickup_enabled",
  "pay_pix",
  "pay_cash",
  "pay_card",
  "sound_enabled",
  "tables_enabled",
  "is_active",
] as const;
const JSON_FIELDS = ["opening_hours", "delivery_zones"] as const;

type Row = Record<string, unknown>;

export function rowToStore(r: Row): Store {
  const s = { ...r } as Row;
  for (const f of BOOL_FIELDS) s[f] = !!s[f];
  for (const f of JSON_FIELDS) {
    try {
      s[f] = JSON.parse(String(s[f] ?? "[]"));
    } catch {
      s[f] = [];
    }
  }
  delete s.next_order_number;
  return s as unknown as Store;
}

export function getStoreById(id: number): Store | null {
  const r = db().prepare("SELECT * FROM stores WHERE id = ?").get(id) as Row | undefined;
  return r ? rowToStore(r) : null;
}

export function getStoreBySlug(slug: string): Store | null {
  const r = db().prepare("SELECT * FROM stores WHERE slug = ?").get(slug) as Row | undefined;
  return r ? rowToStore(r) : null;
}

/** Campos que o dono da loja pode alterar pelo painel. */
export const EDITABLE_STORE_FIELDS = [
  "name",
  "tagline",
  "about",
  "logo_url",
  "banner_url",
  "primary_color",
  "accent_color",
  "background_color",
  "font_style",
  "whatsapp",
  "phone",
  "instagram",
  "address_street",
  "address_number",
  "address_complement",
  "address_neighborhood",
  "address_city",
  "address_state",
  "address_zip",
  "opening_hours",
  "open_mode",
  "delivery_enabled",
  "pickup_enabled",
  "delivery_fee_cents",
  "delivery_zones",
  "min_order_cents",
  "delivery_time",
  "pickup_time",
  "delivery_info",
  "pay_pix",
  "pay_cash",
  "pay_card",
  "pix_key",
  "pix_key_type",
  "pix_receiver_name",
  "pix_qr_url",
  "payment_instructions",
  "sound_enabled",
  "tables_enabled",
  "tables_count",
] as const;

export type StorePatch = Partial<Pick<Store, (typeof EDITABLE_STORE_FIELDS)[number]>>;

export function updateStore(storeId: number, patch: StorePatch): Store {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const key of EDITABLE_STORE_FIELDS) {
    if (!(key in patch)) continue;
    let v = patch[key] as unknown;
    if (typeof v === "boolean") v = v ? 1 : 0;
    else if (Array.isArray(v)) v = JSON.stringify(v);
    sets.push(`${key} = ?`);
    values.push(v);
  }
  if (sets.length) {
    sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    db()
      .prepare(`UPDATE stores SET ${sets.join(", ")} WHERE id = ?`)
      .run(...values, storeId);
  }
  return getStoreById(storeId)!;
}

export const RESERVED_SLUGS = new Set([
  "garcom",
  "admin",
  "api",
  "super",
  "login",
  "logout",
  "demo",
  "_next",
  "static",
  "public",
  "uploads",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "pedido",
  "assets",
  "assinar",
  "assinatura",
  "cadastro",
  "entrar",
  "planos",
  "plataforma",
]);

/** Endereço curto e limpo: só letras minúsculas e números (ex.: "Brasa & Massa" → "brasaemassa"). */
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "e")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 30);
}

/** Loja que usava este endereço antes (para redirecionar links antigos). */
export function slugAliasTarget(oldSlug: string): string | null {
  const r = db()
    .prepare("SELECT s.slug FROM store_slug_aliases a JOIN stores s ON s.id = a.store_id WHERE a.old_slug = ? AND s.is_active = 1")
    .get(oldSlug) as { slug: string } | undefined;
  return r?.slug ?? null;
}

export function slugTaken(slug: string, exceptStoreId = 0): boolean {
  const d = db();
  return (
    RESERVED_SLUGS.has(slug) ||
    !!d.prepare("SELECT 1 FROM stores WHERE slug = ? AND id <> ?").get(slug, exceptStoreId) ||
    !!d.prepare("SELECT 1 FROM store_slug_aliases WHERE old_slug = ? AND store_id <> ?").get(slug, exceptStoreId)
  );
}

/** Troca o endereço da loja, guardando o antigo para os links já divulgados continuarem funcionando. */
export function changeStoreSlug(storeId: number, wanted: string): string {
  const slug = slugify(wanted);
  if (slug.length < 3) throw new HttpError(400, "O link precisa ter pelo menos 3 letras ou números.");
  if (slugTaken(slug, storeId)) throw new HttpError(409, "Este link já está em uso. Tente outro.");
  const d = db();
  const current = getStoreById(storeId);
  if (!current) throw new HttpError(404, "Loja não encontrada.");
  if (current.slug === slug) return slug;
  d.transaction(() => {
    d.prepare("INSERT OR REPLACE INTO store_slug_aliases (old_slug, store_id) VALUES (?, ?)").run(current.slug, storeId);
    d.prepare("DELETE FROM store_slug_aliases WHERE old_slug = ?").run(slug);
    d.prepare("UPDATE stores SET slug = ? WHERE id = ?").run(slug, storeId);
  })();
  return slug;
}

/** Deixa os endereços antigos com tracinhos no formato curto (uma vez, na subida do servidor). */
export function compactOldSlugs(): number {
  const rows = db().prepare("SELECT id, slug FROM stores WHERE slug LIKE '%-%'").all() as { id: number; slug: string }[];
  let n = 0;
  for (const r of rows) {
    const slug = slugify(r.slug);
    if (slug.length >= 3 && !slugTaken(slug, r.id)) {
      changeStoreSlug(r.id, slug);
      n++;
    }
  }
  return n;
}

/** A loja de demonstração (vitrine pública): senha e link ficam travados. */
export function isDemoStore(storeId: number): boolean {
  return !!db().prepare("SELECT 1 FROM stores WHERE id = ? AND slug = 'brasaemassa'").get(storeId);
}
