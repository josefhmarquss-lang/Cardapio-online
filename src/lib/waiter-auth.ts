import "server-only";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import { HttpError } from "./http";
import { storeIsOperational } from "./repo/billing";
import { getSessionUser } from "./auth";

/** Login do garçom: separado do dono, só dá acesso ao app do garçom. */
export const WAITER_COOKIE = "cardapio_garcom";
const DAYS = 30;

export type Waiter = { id: number; store_id: number; name: string; created_at: string };

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

export function listWaiters(storeId: number): Waiter[] {
  return db().prepare("SELECT id, store_id, name, created_at FROM waiters WHERE store_id = ? ORDER BY name").all(storeId) as Waiter[];
}

export async function addWaiter(storeId: number, name: string, pin: string): Promise<Waiter> {
  if (listWaiters(storeId).length >= 50) throw new HttpError(400, "Limite de 50 garçons.");
  const info = db().prepare("INSERT INTO waiters (store_id, name, pin_hash) VALUES (?, ?, ?)").run(storeId, name, await bcrypt.hash(pin, 10));
  return db().prepare("SELECT id, store_id, name, created_at FROM waiters WHERE id = ?").get(info.lastInsertRowid) as Waiter;
}

export function removeWaiter(storeId: number, id: number) {
  db().prepare("DELETE FROM waiters WHERE id = ? AND store_id = ?").run(id, storeId);
}

export async function loginWaiter(storeId: number, waiterId: number, pin: string): Promise<boolean> {
  const row = db().prepare("SELECT pin_hash FROM waiters WHERE id = ? AND store_id = ?").get(waiterId, storeId) as { pin_hash: string } | undefined;
  if (!row || !(await bcrypt.compare(pin, row.pin_hash))) return false;
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = Date.now() + DAYS * 86400_000;
  db().prepare("DELETE FROM waiter_sessions WHERE expires_at < ?").run(Date.now());
  db().prepare("INSERT INTO waiter_sessions (token_hash, waiter_id, expires_at) VALUES (?, ?, ?)").run(sha256(token), waiterId, expires);
  (await cookies()).set(WAITER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true",
    path: "/",
    expires: new Date(expires),
  });
  return true;
}

export async function logoutWaiter() {
  const jar = await cookies();
  const t = jar.get(WAITER_COOKIE)?.value;
  if (t) db().prepare("DELETE FROM waiter_sessions WHERE token_hash = ?").run(sha256(t));
  jar.delete(WAITER_COOKIE);
}

export async function getWaiter(): Promise<Waiter | null> {
  const t = (await cookies()).get(WAITER_COOKIE)?.value;
  if (!t) return null;
  return (
    (db()
      .prepare(
        `SELECT w.id, w.store_id, w.name, w.created_at FROM waiter_sessions s JOIN waiters w ON w.id = s.waiter_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(sha256(t), Date.now()) as Waiter | undefined) ?? null
  );
}

/** Dono da loja ou garçom logado: devolve a loja e quem está lançando. */
export async function requireStaff(): Promise<{ storeId: number; by: string }> {
  const user = await getSessionUser();
  if (user?.role === "owner" && user.store_id) {
    if (!(await storeIsOperational(user.store_id))) throw new HttpError(402, "Assinatura vencida.");
    return { storeId: user.store_id, by: "" };
  }
  const w = await getWaiter();
  if (!w) throw new HttpError(401, "Entre de novo com o seu PIN.");
  if (!(await storeIsOperational(w.store_id))) throw new HttpError(402, "O sistema da loja está indisponível. Avise o responsável.");
  return { storeId: w.store_id, by: w.name };
}
