/**
 * Esquema do banco (SQLite). Todas as tabelas de conteúdo têm `store_id`:
 * cada consulta do painel filtra pelo estabelecimento da sessão autenticada.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS stores (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  slug                 TEXT NOT NULL UNIQUE,
  name                 TEXT NOT NULL,
  tagline              TEXT NOT NULL DEFAULT '',
  about                TEXT NOT NULL DEFAULT '',
  logo_url             TEXT,
  banner_url           TEXT,
  primary_color        TEXT NOT NULL DEFAULT '#C0392B',
  accent_color         TEXT NOT NULL DEFAULT '#F4B942',
  background_color     TEXT NOT NULL DEFAULT '#FFF8F1',
  font_style           TEXT NOT NULL DEFAULT 'modern',
  whatsapp             TEXT NOT NULL DEFAULT '',
  phone                TEXT NOT NULL DEFAULT '',
  instagram            TEXT NOT NULL DEFAULT '',
  address_street       TEXT NOT NULL DEFAULT '',
  address_number       TEXT NOT NULL DEFAULT '',
  address_complement   TEXT NOT NULL DEFAULT '',
  address_neighborhood TEXT NOT NULL DEFAULT '',
  address_city         TEXT NOT NULL DEFAULT '',
  address_state        TEXT NOT NULL DEFAULT '',
  address_zip          TEXT NOT NULL DEFAULT '',
  opening_hours        TEXT NOT NULL DEFAULT '[]',
  open_mode            TEXT NOT NULL DEFAULT 'auto',
  timezone             TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  delivery_enabled     INTEGER NOT NULL DEFAULT 1,
  pickup_enabled       INTEGER NOT NULL DEFAULT 1,
  delivery_fee_cents   INTEGER NOT NULL DEFAULT 0,
  delivery_zones       TEXT NOT NULL DEFAULT '[]',
  min_order_cents      INTEGER NOT NULL DEFAULT 0,
  delivery_time        TEXT NOT NULL DEFAULT '',
  pickup_time          TEXT NOT NULL DEFAULT '',
  delivery_info        TEXT NOT NULL DEFAULT '',
  pay_pix              INTEGER NOT NULL DEFAULT 1,
  pay_cash             INTEGER NOT NULL DEFAULT 1,
  pay_card             INTEGER NOT NULL DEFAULT 1,
  pix_key              TEXT NOT NULL DEFAULT '',
  pix_key_type         TEXT NOT NULL DEFAULT '',
  pix_receiver_name    TEXT NOT NULL DEFAULT '',
  pix_qr_url           TEXT,
  payment_instructions TEXT NOT NULL DEFAULT '',
  sound_enabled        INTEGER NOT NULL DEFAULT 1,
  tables_enabled       INTEGER NOT NULL DEFAULT 0,
  tables_count         INTEGER NOT NULL DEFAULT 10,
  is_active            INTEGER NOT NULL DEFAULT 1,
  next_order_number    INTEGER NOT NULL DEFAULT 1,
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('owner','superadmin')),
  store_id      INTEGER REFERENCES stores(id) ON DELETE CASCADE,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((role = 'owner' AND store_id IS NOT NULL) OR (role = 'superadmin' AND store_id IS NULL))
);

CREATE TABLE IF NOT EXISTS waiters (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  pin_hash   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS waiter_sessions (
  token_hash TEXT PRIMARY KEY,
  waiter_id  INTEGER NOT NULL REFERENCES waiters(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id    INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position    INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_categories_store ON categories(store_id, position);

CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id      INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  price_cents   INTEGER NOT NULL DEFAULT 0,
  image_url     TEXT,
  is_available  INTEGER NOT NULL DEFAULT 1,
  is_featured   INTEGER NOT NULL DEFAULT 0,
  tag           TEXT NOT NULL DEFAULT '',
  option_groups TEXT NOT NULL DEFAULT '[]',
  position      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id, category_id, position);

CREATE TABLE IF NOT EXISTS orders (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id            INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  number              INTEGER NOT NULL,
  public_token        TEXT NOT NULL UNIQUE,
  status              TEXT NOT NULL DEFAULT 'new',
  customer_name       TEXT NOT NULL,
  customer_phone      TEXT NOT NULL DEFAULT '',
  fulfillment         TEXT NOT NULL CHECK (fulfillment IN ('delivery','pickup')),
  address_street      TEXT NOT NULL DEFAULT '',
  address_number      TEXT NOT NULL DEFAULT '',
  address_complement  TEXT NOT NULL DEFAULT '',
  address_neighborhood TEXT NOT NULL DEFAULT '',
  address_reference   TEXT NOT NULL DEFAULT '',
  payment_method      TEXT NOT NULL CHECK (payment_method IN ('pix','cash','card')),
  change_for_cents    INTEGER,
  notes               TEXT NOT NULL DEFAULT '',
  table_label         TEXT NOT NULL DEFAULT '',
  subtotal_cents      INTEGER NOT NULL,
  delivery_fee_cents  INTEGER NOT NULL DEFAULT 0,
  total_cents         INTEGER NOT NULL,
  seen                INTEGER NOT NULL DEFAULT 0,
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (store_id, number)
);
CREATE INDEX IF NOT EXISTS idx_orders_store ON orders(store_id, id DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER,
  name             TEXT NOT NULL,
  quantity         INTEGER NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  total_cents      INTEGER NOT NULL,
  options          TEXT NOT NULL DEFAULT '[]',
  notes            TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS images (
  id         TEXT PRIMARY KEY,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  mime       TEXT NOT NULL,
  data       BLOB NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_images_store ON images(store_id);

-- Assinatura da loja. Sem linha aqui = cobrança manual, plano Profissional.
CREATE TABLE IF NOT EXISTS store_billing (
  store_id              INTEGER PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  mode                  TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual','asaas')),
  plan                  TEXT NOT NULL DEFAULT 'profissional',
  trial_ends_at         TEXT,
  paid_until            TEXT,
  asaas_customer_id     TEXT,
  asaas_subscription_id TEXT,
  cycle                 TEXT NOT NULL DEFAULT 'monthly',
  promo                 INTEGER NOT NULL DEFAULT 0,
  promo_left            INTEGER NOT NULL DEFAULT 0,
  canceled_at           TEXT,
  open_payment          TEXT,
  payments              TEXT NOT NULL DEFAULT '[]',
  synced_at             TEXT,
  updated_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_billing_subscription ON store_billing(asaas_subscription_id);

-- Registro de aceite dos Termos de Uso e da Política de Privacidade (LGPD: prova do consentimento).
CREATE TABLE IF NOT EXISTS consents (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document    TEXT NOT NULL,
  version     TEXT NOT NULL,
  ip          TEXT NOT NULL DEFAULT '',
  accepted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id);

-- Pagamentos recebidos fora do Asaas (Pix direto, dinheiro), lançados pelo superadmin.
CREATE TABLE IF NOT EXISTS manual_payments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id    INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  store_name  TEXT NOT NULL,
  value_cents INTEGER NOT NULL,
  paid_date   TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_manual_payments_store ON manual_payments(store_id);

-- Estatísticas de acesso das páginas de venda (sem cookies; visitante = hash diário que não identifica a pessoa).
CREATE TABLE IF NOT EXISTS site_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  day        TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('view','click')),
  name       TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'Direto',
  visitor    TEXT NOT NULL,
  device     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_site_events_day ON site_events(day);

-- Endereços antigos de cada loja: continuam funcionando e levam para o endereço atual.
CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- Aparelhos do lojista que recebem notificação de pedido novo (Web Push).
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  device     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_push_store ON push_subscriptions(store_id);

-- Aparelhos do dono da plataforma (superadmin) que recebem aviso de conta nova e pagamento.
CREATE TABLE IF NOT EXISTS super_push_subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  device     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Pedidos de nova senha feitos na tela de login (o suporte redefine e avisa o cliente).
CREATE TABLE IF NOT EXISTS password_reset_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reset_open ON password_reset_requests(resolved_at);

CREATE TABLE IF NOT EXISTS store_slug_aliases (
  old_slug   TEXT PRIMARY KEY,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
`;
