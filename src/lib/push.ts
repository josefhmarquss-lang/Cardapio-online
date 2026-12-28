import webpush from "web-push";
import { db } from "./db";

/**
 * Notificações de pedido novo no celular do lojista (Web Push).
 * As chaves VAPID são criadas na primeira vez e ficam guardadas no banco,
 * então não é preciso configurar nada na hospedagem.
 */
type Keys = { publicKey: string; privateKey: string };
let keys: Keys | null = null;

function vapid(): Keys {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  } else {
    const d = db();
    const row = d.prepare("SELECT v FROM app_kv WHERE k = 'vapid'").get() as { v: string } | undefined;
    if (row) keys = JSON.parse(row.v) as Keys;
    else {
      const k = webpush.generateVAPIDKeys();
      d.prepare("INSERT OR IGNORE INTO app_kv (k, v) VALUES ('vapid', ?)").run(JSON.stringify(k));
      keys = JSON.parse((d.prepare("SELECT v FROM app_kv WHERE k = 'vapid'").get() as { v: string }).v) as Keys;
    }
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:contato@seucardapioonline.com", keys.publicKey, keys.privateKey);
  return keys;
}

export const pushPublicKey = () => vapid().publicKey;

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };

export function savePushSubscription(storeId: number, userId: number, sub: PushSub, device: string) {
  db()
    .prepare(
      `INSERT INTO push_subscriptions (store_id, user_id, endpoint, p256dh, auth, device) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET store_id = excluded.store_id, user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device`,
    )
    .run(storeId, userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, device.slice(0, 80));
}

export function deletePushSubscription(storeId: number, endpoint: string) {
  db().prepare("DELETE FROM push_subscriptions WHERE store_id = ? AND endpoint = ?").run(storeId, endpoint);
}

export function countPushDevices(storeId: number): number {
  return (db().prepare("SELECT COUNT(*) n FROM push_subscriptions WHERE store_id = ?").get(storeId) as { n: number }).n;
}

/** Envia para todos os aparelhos da loja. Nunca lança erro (não pode atrapalhar o pedido). */
export async function notifyStore(storeId: number, payload: { title: string; body: string; url: string; tag?: string }) {
  try {
    vapid();
    const subs = db().prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE store_id = ?").all(storeId) as {
      id: number;
      endpoint: string;
      p256dh: string;
      auth: string;
    }[];
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
            TTL: 60 * 60,
            urgency: "high",
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // aparelho desinstalou ou desativou: remove
          if (code === 404 || code === 410) db().prepare("DELETE FROM push_subscriptions WHERE id = ?").run(s.id);
          else console.error("[push] falha ao notificar:", code ?? e);
        }
      }),
    );
  } catch (e) {
    console.error("[push] erro:", e);
  }
}

// ---------------- avisos para o dono da plataforma ----------------

export function saveSuperPush(userId: number, sub: PushSub, device: string) {
  db()
    .prepare(
      `INSERT INTO super_push_subscriptions (user_id, endpoint, p256dh, auth, device) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device`,
    )
    .run(userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, device.slice(0, 80));
}

export function deleteSuperPush(endpoint: string) {
  db().prepare("DELETE FROM super_push_subscriptions WHERE endpoint = ?").run(endpoint);
}

export function countSuperPush(): number {
  return (db().prepare("SELECT COUNT(*) n FROM super_push_subscriptions").get() as { n: number }).n;
}

/** Conta nova, pagamento recebido etc. Nunca lança erro (não pode atrapalhar o cadastro nem a cobrança). */
export async function notifySuper(payload: { title: string; body: string; url: string; tag?: string }) {
  try {
    vapid();
    const subs = db().prepare("SELECT id, endpoint, p256dh, auth FROM super_push_subscriptions").all() as {
      id: number;
      endpoint: string;
      p256dh: string;
      auth: string;
    }[];
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
            TTL: 24 * 60 * 60,
            urgency: "high",
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) db().prepare("DELETE FROM super_push_subscriptions WHERE id = ?").run(s.id);
          else console.error("[push] falha ao avisar a plataforma:", code ?? e);
        }
      }),
    );
  } catch (e) {
    console.error("[push] erro:", e);
  }
}
