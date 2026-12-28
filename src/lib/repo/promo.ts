import { db } from "../db";

/** Faixa de promoção opcional do cardápio (desligada até o dono ativar). */
export type StorePromo = { enabled: boolean; title: string; text: string; button: string };

export const EMPTY_PROMO: StorePromo = { enabled: false, title: "", text: "", button: "" };

const key = (storeId: number) => `promo:${storeId}`;

export function getPromo(storeId: number): StorePromo {
  const row = db().prepare("SELECT v FROM app_kv WHERE k = ?").get(key(storeId)) as { v: string } | undefined;
  if (!row) return EMPTY_PROMO;
  try {
    return { ...EMPTY_PROMO, ...(JSON.parse(row.v) as Partial<StorePromo>) };
  } catch {
    return EMPTY_PROMO;
  }
}

export function setPromo(storeId: number, promo: StorePromo): StorePromo {
  db().prepare("INSERT INTO app_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(key(storeId), JSON.stringify(promo));
  return promo;
}

/** O que o cardápio público mostra: só quando ativada e com título. */
export function publicPromo(storeId: number): StorePromo | null {
  const p = getPromo(storeId);
  return p.enabled && p.title.trim() ? p : null;
}
