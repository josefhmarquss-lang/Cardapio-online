import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { db } from "../db";
import { HttpError } from "../errors";
import { DEMO_MENU, DEMO_STORE } from "../demo-data";
import { defaultHours } from "../hours";
import { RESERVED_SLUGS, slugify, slugTaken, updateStore } from "./stores";

export type NewStoreInput = {
  name: string;
  slug?: string;
  owner_name: string;
  /** Vazio: a loja é criada sem acesso do dono, para preencher depois. */
  owner_email: string;
  owner_password: string;
  whatsapp?: string;
  template: "blank" | "pizzaria";
  /** Assinatura: sem isto a loja fica em cobrança manual. */
  billing?: {
    mode: "manual" | "asaas";
    plan: string;
    cycle?: "monthly" | "yearly";
    trial_ends_at?: string | null;
    asaas_customer_id?: string | null;
    asaas_subscription_id?: string | null;
  };
};

/** E-mails provisórios de lojas criadas sem o acesso do dono (não servem para entrar). */
export const PENDING_OWNER_DOMAIN = "acesso-pendente.invalid";
export const isPendingOwnerEmail = (email: string | null | undefined) => !!email && email.endsWith("@" + PENDING_OWNER_DOMAIN);

/** Confere se o endereço da loja e o e-mail estão livres. Retorna o endereço normalizado. */
export function checkAvailability(nameOrSlug: string, email: string): string {
  const slug = slugify(nameOrSlug);
  if (slug.length < 3) throw new HttpError(400, "Endereço (slug) muito curto.");
  if (RESERVED_SLUGS.has(slug)) throw new HttpError(400, "Este endereço é reservado. Escolha outro.");
  const d = db();
  if (slugTaken(slug)) throw new HttpError(409, "Já existe uma loja com este endereço. Escolha outro.");
  if (d.prepare("SELECT 1 FROM users WHERE email = ?").get(email.trim())) throw new HttpError(409, "Já existe uma conta com este e-mail.");
  return slug;
}

/** Cadastra um estabelecimento e a conta do dono (usado pelo superadmin, pelo seed e pelo cadastro automático). */
export function createStoreWithOwner(input: NewStoreInput): { storeId: number; slug: string } {
  const pending = !input.owner_email.trim();
  const email = pending ? `loja-${crypto.randomBytes(6).toString("hex")}@${PENDING_OWNER_DOMAIN}` : input.owner_email;
  const slug = checkAvailability(input.slug || input.name, email);
  const d = db();
  // sem acesso definido: senha aleatória que ninguém conhece
  const hash = bcrypt.hashSync(pending ? crypto.randomBytes(24).toString("base64url") : input.owner_password, 12);

  return d.transaction(() => {
    const storeId = Number(
      d.prepare("INSERT INTO stores (slug, name, opening_hours) VALUES (?, ?, ?)").run(slug, input.name.trim(), JSON.stringify(defaultHours()))
        .lastInsertRowid,
    );
    d.prepare("INSERT INTO users (email, name, password_hash, role, store_id) VALUES (?, ?, ?, 'owner', ?)").run(
      email.trim().toLowerCase(),
      input.owner_name.trim(),
      hash,
      storeId,
    );
    if (input.template === "pizzaria") {
      updateStore(storeId, { ...DEMO_STORE, name: input.name.trim() });
      seedMenu(storeId);
    } else {
      updateStore(storeId, {
        tagline: "",
        open_mode: "auto",
        delivery_zones: [],
        pix_qr_url: null,
      });
    }
    if (input.whatsapp) updateStore(storeId, { whatsapp: input.whatsapp });
    if (input.billing) {
      const b = input.billing;
      d.prepare(
        `INSERT INTO store_billing (store_id, mode, plan, cycle, trial_ends_at, asaas_customer_id, asaas_subscription_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(storeId, b.mode, b.plan, b.cycle ?? "monthly", b.trial_ends_at ?? null, b.asaas_customer_id ?? null, b.asaas_subscription_id ?? null);
    }
    return { storeId, slug };
  })();
}

function seedMenu(storeId: number) {
  const d = db();
  const insCat = d.prepare("INSERT INTO categories (store_id, name, description, position) VALUES (?, ?, ?, ?)");
  const insProd = d.prepare(
    `INSERT INTO products (store_id, category_id, name, description, price_cents, image_url, is_available, is_featured, tag, option_groups, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  DEMO_MENU.forEach((cat, ci) => {
    const catId = Number(insCat.run(storeId, cat.name, cat.description, ci).lastInsertRowid);
    cat.products.forEach((p, pi) =>
      insProd.run(
        storeId,
        catId,
        p.name,
        p.description,
        Math.round(p.price * 100),
        p.image,
        p.unavailable ? 0 : 1,
        p.featured ? 1 : 0,
        p.tag ?? "",
        JSON.stringify(p.options ?? []),
        pi,
      ),
    );
  });
}

export function listStoresOverview() {
  const rows = db()
    .prepare(
      `SELECT s.id, s.slug, s.name, s.is_active, s.created_at, s.logo_url, s.primary_color,
              (SELECT email FROM users u WHERE u.store_id = s.id AND u.role = 'owner' ORDER BY u.id LIMIT 1) AS owner_email,
              (SELECT name FROM users u WHERE u.store_id = s.id AND u.role = 'owner' ORDER BY u.id LIMIT 1) AS owner_name,
              (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id) AS products,
              (SELECT COUNT(*) FROM orders o WHERE o.store_id = s.id) AS orders,
              COALESCE(b.mode, 'manual') AS billing_mode, COALESCE(b.plan, 'profissional') AS plan,
              b.trial_ends_at, b.paid_until, b.canceled_at
         FROM stores s LEFT JOIN store_billing b ON b.store_id = s.id ORDER BY s.id DESC`,
    )
    .all() as {
    id: number;
    slug: string;
    name: string;
    is_active: number;
    created_at: string;
    logo_url: string | null;
    primary_color: string;
    owner_email: string | null;
    products: number;
    orders: number;
    billing_mode: "manual" | "asaas";
    plan: string;
    trial_ends_at: string | null;
    paid_until: string | null;
    canceled_at: string | null;
    owner_name: string | null;
  }[];
  return rows.map((r) => {
    const owner_pending = isPendingOwnerEmail(r.owner_email);
    return { ...r, owner_pending, owner_email: owner_pending ? null : r.owner_email };
  });
}

/** Define (ou troca) o acesso do dono: nome, e-mail e senha. Encerra as sessões abertas. */
export function setOwnerAccess(storeId: number, input: { name: string; email: string; password: string }) {
  const d = db();
  const owner = d.prepare("SELECT id FROM users WHERE store_id = ? AND role = 'owner' ORDER BY id LIMIT 1").get(storeId) as
    | { id: number }
    | undefined;
  if (!owner) throw new HttpError(404, "Loja não encontrada.");
  const email = input.email.trim().toLowerCase();
  if (email.endsWith("@" + PENDING_OWNER_DOMAIN)) throw new HttpError(400, "E-mail inválido.");
  const other = d.prepare("SELECT id FROM users WHERE email = ? AND id <> ?").get(email, owner.id);
  if (other) throw new HttpError(409, "Já existe uma conta com este e-mail.");
  d.prepare("UPDATE users SET email = ?, name = ?, password_hash = ? WHERE id = ?").run(email, input.name.trim(), bcrypt.hashSync(input.password, 12), owner.id);
  d.prepare("DELETE FROM sessions WHERE user_id = ?").run(owner.id);
}

export function setStoreActive(storeId: number, active: boolean) {
  const r = db().prepare("UPDATE stores SET is_active = ? WHERE id = ?").run(active ? 1 : 0, storeId);
  if (!r.changes) throw new HttpError(404, "Loja não encontrada.");
  if (!active)
    db().prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE store_id = ?)").run(storeId);
}

export function resetOwnerPassword(storeId: number, password: string) {
  const hash = bcrypt.hashSync(password, 12);
  const d = db();
  const r = d.prepare("UPDATE users SET password_hash = ? WHERE store_id = ? AND role = 'owner'").run(hash, storeId);
  if (!r.changes) throw new HttpError(404, "Dono da loja não encontrado.");
  d.prepare("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE store_id = ?)").run(storeId);
}

export function createSuperadmin(email: string, name: string, password: string) {
  const d = db();
  const hash = bcrypt.hashSync(password, 12);
  const existing = d.prepare("SELECT id, role FROM users WHERE email = ?").get(email) as { id: number; role: string } | undefined;
  if (existing) {
    if (existing.role !== "superadmin") throw new HttpError(409, "E-mail já usado por um dono de loja.");
    d.prepare("UPDATE users SET password_hash = ?, name = ? WHERE id = ?").run(hash, name, existing.id);
    return;
  }
  d.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'superadmin')").run(email.toLowerCase(), name, hash);
}

// ---------- administradores da plataforma ----------

export function listSuperadmins() {
  return db()
    .prepare(
      `SELECT u.id, u.email, u.name, u.created_at, EXISTS(SELECT 1 FROM app_kv WHERE k = 'equipe:' || u.id) AS stores_only
         FROM users u WHERE u.role = 'superadmin' ORDER BY u.id`,
    )
    .all()
    .map((r) => ({ ...(r as { id: number; email: string; name: string; created_at: string }), stores_only: !!(r as { stores_only: number }).stores_only }));
}

/** Cadastro pelo painel: não sobrescreve contas existentes. */
export function addSuperadmin(email: string, name: string, password: string, storesOnly = false) {
  const d = db();
  if (d.prepare("SELECT 1 FROM users WHERE email = ?").get(email.trim().toLowerCase())) throw new HttpError(409, "Já existe uma conta com este e-mail.");
  d.transaction(() => {
    const r = d.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'superadmin')").run(
      email.trim().toLowerCase(),
      name.trim(),
      bcrypt.hashSync(password, 12),
    );
    if (storesOnly) d.prepare("INSERT OR REPLACE INTO app_kv (k, v) VALUES (?, '1')").run(`equipe:${r.lastInsertRowid}`);
  })();
}

/** Muda o acesso de um administrador entre completo e só lojas (não vale para a própria conta). */
export function setSuperadminStoresOnly(id: number, storesOnly: boolean, requesterId: number) {
  if (id === requesterId) throw new HttpError(400, "Você não pode mudar o acesso da sua própria conta.");
  const d = db();
  const row = d.prepare("SELECT role FROM users WHERE id = ?").get(id) as { role: string } | undefined;
  if (!row || row.role !== "superadmin") throw new HttpError(404, "Administrador não encontrado.");
  if (storesOnly) d.prepare("INSERT OR REPLACE INTO app_kv (k, v) VALUES (?, '1')").run(`equipe:${id}`);
  else d.prepare("DELETE FROM app_kv WHERE k = ?").run(`equipe:${id}`);
}

export function removeSuperadmin(id: number, requesterId: number) {
  if (id === requesterId) throw new HttpError(400, "Você não pode remover a sua própria conta.");
  const d = db();
  const row = d.prepare("SELECT role FROM users WHERE id = ?").get(id) as { role: string } | undefined;
  if (!row || row.role !== "superadmin") throw new HttpError(404, "Administrador não encontrado.");
  // as sessões são apagadas junto (ON DELETE CASCADE)
  d.prepare("DELETE FROM users WHERE id = ? AND role = 'superadmin'").run(id);
  d.prepare("DELETE FROM app_kv WHERE k = ?").run(`equipe:${id}`);
}

/**
 * Atualiza a loja de demonstração já existente com as fotos e textos novos do
 * DEMO_MENU. Só troca o que ainda está com a ilustração/texto padrão; nada que
 * o dono tenha mudado à mão é sobrescrito.
 */
export function refreshDemoStore(slug: string): number {
  const d = db();
  const store = d.prepare("SELECT id, banner_url FROM stores WHERE slug = ?").get(slug) as { id: number; banner_url: string | null } | undefined;
  if (!store) return 0;
  let changes = 0;
  d.transaction(() => {
    if (store.banner_url === "/demo/banner-pizzaria.svg" && DEMO_STORE.banner_url)
      changes += d.prepare("UPDATE stores SET banner_url = ? WHERE id = ?").run(DEMO_STORE.banner_url, store.id).changes;
    const upd = d.prepare("UPDATE products SET image_url = ?, description = ? WHERE store_id = ? AND name = ? AND image_url LIKE '/demo/%.svg'");
    for (const cat of DEMO_MENU) for (const p of cat.products) if (!p.image.endsWith(".svg")) changes += upd.run(p.image, p.description, store.id, p.name).changes;
    const combos = DEMO_MENU.find((c) => c.name === "Combos");
    if (combos && !d.prepare("SELECT 1 FROM categories WHERE store_id = ? AND name = ?").get(store.id, combos.name)) {
      d.prepare("UPDATE categories SET position = position + 1 WHERE store_id = ?").run(store.id);
      const catId = Number(d.prepare("INSERT INTO categories (store_id, name, description, position) VALUES (?, ?, ?, 0)").run(store.id, combos.name, combos.description).lastInsertRowid);
      combos.products.forEach((p, pi) => {
        d.prepare(
          `INSERT INTO products (store_id, category_id, name, description, price_cents, image_url, is_available, is_featured, tag, option_groups, position)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        ).run(store.id, catId, p.name, p.description, Math.round(p.price * 100), p.image, p.featured ? 1 : 0, p.tag ?? "", JSON.stringify(p.options ?? []), pi);
        changes++;
      });
    }
  })();
  return changes;
}
