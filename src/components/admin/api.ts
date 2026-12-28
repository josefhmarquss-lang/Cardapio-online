"use client";

/** Chamada às APIs do painel; lança Error com a mensagem do servidor. */
export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Sessão expirada.");
  }
  if (!res.ok) throw new Error(data.error || "Erro ao salvar.");
  return data as T;
}

/** Reduz a imagem no navegador antes do envio (carregamento mais rápido do cardápio). */
export async function shrink(file: File, maxSide: number): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  const keepAlpha = file.type === "image/png";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, keepAlpha ? "image/png" : "image/webp", 0.85));
  if (!blob) return file;
  return blob.size < file.size ? blob : file;
}

/** Abre a foto mesmo quando createImageBitmap não entende o formato (ex.: HEIC no Safari). */
async function decode(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (bmp) return bmp;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Foto para a leitura do cardápio: sempre JPG leve (~1600 px), que todo celular
 * consegue gerar e a IA aceita. Evita fotos pesadas ou em formato HEIC.
 */
export async function photoForReading(file: File): Promise<Blob> {
  let src;
  try {
    src = await decode(file);
  } catch {
    throw new Error(`Não conseguimos abrir a foto "${file.name || "do cardápio"}". Tente tirar um print da foto e enviar o print.`);
  }
  const scale = Math.min(1, 1600 / Math.max(src.width, src.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(src.width * scale);
  canvas.height = Math.round(src.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("Não conseguimos preparar a foto. Tente outra.");
  return blob;
}

export async function uploadImage(file: File, maxSide = 1400): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem (JPG, PNG ou WEBP).");
  const blob = await shrink(file, maxSide);
  if (blob.size > 4 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 4 MB).");
  const fd = new FormData();
  fd.append("file", blob, "imagem");
  const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Falha no envio da imagem.");
  return data.url as string;
}
