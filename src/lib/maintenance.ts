import fs from "node:fs";
import path from "node:path";
import { purgeOldEvents } from "./repo/analytics";
import { db } from "./db";
import { ORDER_RETENTION_DAYS } from "./legal";

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "cardapio.db");
/** Pasta das cópias de segurança (por padrão, ao lado do banco, no mesmo Volume). */
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(path.dirname(DB_PATH), "backups");
const BACKUP_KEEP = Math.max(1, Number(process.env.BACKUP_KEEP) || 3);
const DAY = 86400_000;

/** Cópia de segurança consistente do SQLite (funciona com o banco em uso), mantendo as últimas N. */
export async function backupDatabase(): Promise<string> {
  fs.mkdirSync(/*turbopackIgnore: true*/ BACKUP_DIR, { recursive: true });
  // não enche o disco: só faz a cópia se sobrar espaço para pelo menos 2x o tamanho do banco
  const dbSize = fs.statSync(/*turbopackIgnore: true*/ DB_PATH).size;
  const st = fs.statfsSync(/*turbopackIgnore: true*/ BACKUP_DIR);
  if (st.bavail * st.bsize < dbSize * 2)
    throw new Error(`pouco espaço no disco para a cópia (banco com ${(dbSize / 1e6).toFixed(0)} MB) — aumente o Volume`);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const file = path.join(BACKUP_DIR, `cardapio-${stamp}.db`);
  await db().backup(file);
  const old = fs
    .readdirSync(/*turbopackIgnore: true*/ BACKUP_DIR)
    .filter((f) => /^cardapio-[\d-]+\.db$/.test(f))
    .sort()
    .reverse()
    .slice(BACKUP_KEEP);
  for (const f of old) fs.rmSync(/*turbopackIgnore: true*/ path.join(BACKUP_DIR, f), { force: true });
  return file;
}

/**
 * LGPD (coleta mínima e prazo de guarda): tira nome, telefone e endereço dos clientes
 * de pedidos antigos. Totais e itens continuam para os relatórios da loja.
 */
export function anonymizeOldOrders(): number {
  const cutoff = new Date(Date.now() - ORDER_RETENTION_DAYS * DAY).toISOString();
  const r = db()
    .prepare(
      `UPDATE orders SET customer_name = 'Cliente', customer_phone = '', address_street = '', address_number = '',
              address_complement = '', address_reference = '', notes = ''
        WHERE created_at < ? AND (customer_phone <> '' OR customer_name <> 'Cliente')`,
    )
    .run(cutoff);
  return r.changes;
}

/** Remove sessões vencidas. */
function purgeSessions() {
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
}

async function runDaily() {
  try {
    const file = await backupDatabase();
    console.log(`[manutencao] cópia de segurança salva: ${file}`);
  } catch (e) {
    console.error("[manutencao] ERRO na cópia de segurança:", e);
  }
  try {
    const n = anonymizeOldOrders();
    purgeSessions();
    purgeOldEvents();
    if (n) console.log(`[manutencao] ${n} pedido(s) com mais de ${ORDER_RETENTION_DAYS} dias anonimizados`);
  } catch (e) {
    console.error("[manutencao] ERRO na limpeza:", e);
  }
}

declare global {
  var __cardapioMaintenance: NodeJS.Timeout | undefined;
}

/** Agenda a manutenção diária (primeira execução 2 minutos após o servidor subir). */
export function startMaintenance() {
  if (globalThis.__cardapioMaintenance || process.env.DISABLE_MAINTENANCE === "true") return;
  setTimeout(runDaily, 2 * 60_000).unref();
  globalThis.__cardapioMaintenance = setInterval(runDaily, DAY);
  globalThis.__cardapioMaintenance.unref();
}
