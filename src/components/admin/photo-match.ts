/** Liga o nome de um arquivo de foto ao produto com nome mais parecido. */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "com", "a", "o", "img", "foto", "pizza", "lanche"]);
const tokens = (s: string) => normalize(s).split(" ").filter((t) => t && !STOP.has(t) && !/^\d+$/.test(t));

function close(a: string, b: string): boolean {
  if (a.length < 4 || b.length < 4) return false;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[n] / Math.max(m, n) >= 0.75;
}

export function score(file: string, product: string): number {
  const f = normalize(file);
  const p = normalize(product);
  if (!f || !p) return 0;
  if (f === p) return 1;
  const ft = new Set(tokens(file));
  const pt = new Set(tokens(product));
  if (!ft.size || !pt.size) return 0;
  let inter = 0;
  for (const t of ft) if (pt.has(t) || [...pt].some((x) => (x.length > 3 && (x.startsWith(t) || t.startsWith(x))) || close(t, x))) inter++;
  const j = inter / new Set([...ft, ...pt]).size;
  return f.includes(p) || p.includes(f) ? Math.max(j, 0.8) : j;
}

/** Para cada arquivo, o id do produto mais parecido (ou null se nada bater bem). */
export function matchFiles(files: string[], products: { id: number; name: string }[]): (number | null)[] {
  return files.map((f) => {
    let best: number | null = null;
    let bs = 0;
    for (const p of products) {
      const s = score(f, p.name);
      if (s > bs) {
        bs = s;
        best = p.id;
      }
    }
    return bs >= 0.5 ? best : null;
  });
}
