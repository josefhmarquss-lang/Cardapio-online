import { db } from "../db";

/** Registra um pedido de nova senha (só para donos de loja; repetidos na mesma hora são ignorados). */
export function requestPasswordReset(email: string): void {
  const d = db();
  const user = d.prepare("SELECT id FROM users WHERE email = ? AND role = 'owner'").get(email.trim().toLowerCase()) as { id: number } | undefined;
  if (!user) return;
  const recent = d
    .prepare("SELECT 1 FROM password_reset_requests WHERE user_id = ? AND resolved_at IS NULL AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour')")
    .get(user.id);
  if (!recent) d.prepare("INSERT INTO password_reset_requests (user_id) VALUES (?)").run(user.id);
}

export type ResetRequest = { id: number; created_at: string; store_id: number; store_name: string; store_slug: string; whatsapp: string; email: string; owner_name: string };

/** Pedidos em aberto (o mais recente de cada loja). */
export function listOpenResetRequests(): ResetRequest[] {
  return db()
    .prepare(
      `SELECT r.id, MAX(r.created_at) AS created_at, s.id AS store_id, s.name AS store_name, s.slug AS store_slug,
              COALESCE(s.whatsapp, '') AS whatsapp, u.email, u.name AS owner_name
         FROM password_reset_requests r
         JOIN users u ON u.id = r.user_id
         JOIN stores s ON s.id = u.store_id
        WHERE r.resolved_at IS NULL
        GROUP BY s.id
        ORDER BY created_at DESC`,
    )
    .all() as ResetRequest[];
}

/** Marca como resolvidos todos os pedidos da loja. */
export function resolveResetRequests(storeId: number): void {
  db()
    .prepare(
      `UPDATE password_reset_requests SET resolved_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE resolved_at IS NULL AND user_id IN (SELECT id FROM users WHERE store_id = ?)`,
    )
    .run(storeId);
}
