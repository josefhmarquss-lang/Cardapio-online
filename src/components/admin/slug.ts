/** Mesmo formato do servidor: só letras minúsculas e números ("Brasa & Massa" → "brasaemassa"). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function slugifyClient(s: string, _keepTrailingDash = false): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "e")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 30);
}
