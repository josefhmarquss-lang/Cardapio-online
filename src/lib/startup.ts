import { startMaintenance } from "./maintenance";
import { ensureSetup } from "./setup";

console.log(`[inicio] Node ${process.version} — banco em ${process.env.DATABASE_PATH || "./data/cardapio.db"}`);
try {
  ensureSetup({ log: (m) => console.log(`[inicio] ${m}`) });
  console.log("[inicio] banco pronto");
  startMaintenance();
} catch (e) {
  console.error("[inicio] ERRO ao preparar o banco:", e);
  throw e;
}

// Desligamento limpo: a Railway manda SIGTERM ao trocar de versão. Fechamos o banco
// (grava o WAL no arquivo principal) e saímos com código 0, para o deploy antigo
// aparecer como encerrado, e não como "travou" (crashed).
let stopping = false;
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => {
    if (stopping) return;
    stopping = true;
    console.log(`[fim] ${sig} recebido — encerrando`);
    try {
      globalThis.__cardapioDb?.close();
    } catch {}
    process.exit(0);
  });
}
