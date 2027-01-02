import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getImage } from "@/lib/repo/images";
import { getStoreBySlug } from "@/lib/repo/stores";

/** Prévia do link da loja (WhatsApp, Instagram...): banner, logo e nome. */
export const alt = "Cardápio digital";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const fontDir = join(process.cwd(), "src/assets/fonts");
const bold = readFile(join(fontDir, "inter-latin-800-normal.woff"));
const medium = readFile(join(fontDir, "inter-latin-500-normal.woff"));

/** Lê uma imagem da loja (enviada ou do kit de demonstração) e devolve como PNG em data URI. */
async function loadImage(url: string | null, width: number): Promise<string | null> {
  if (!url) return null;
  try {
    let data: Buffer | null = null;
    const up = url.match(/^\/api\/images\/([a-f0-9]{32})$/);
    if (up) data = getImage(up[1])?.data ?? null;
    else if (/^\/demo\/[a-z0-9/-]+\.(svg|png|jpg|webp)$/.test(url)) data = await readFile(join(process.cwd(), "public", url));
    if (!data) return null;
    const png = await sharp(data, { density: 200 }).resize({ width, withoutEnlargement: false }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const store = getStoreBySlug((await params).slug);
  const name = store?.name ?? "Cardápio digital";
  const color = store?.primary_color || "#c2410c";
  const [banner, logo] = await Promise.all([loadImage(store?.banner_url ?? null, 1200), loadImage(store?.logo_url ?? null, 320)]);
  const fontSize = name.length > 28 ? 60 : name.length > 18 ? 72 : 86;

  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: color, fontFamily: "Inter" }}>
        {banner && (
          <img alt="" src={banner} width={1200} height={630} style={{ position: "absolute", inset: 0, width: 1200, height: 630, objectFit: "cover" }} />
        )}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: "flex",
            background: banner ? "linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.82) 100%)" : "linear-gradient(135deg, rgba(255,255,255,0.12), rgba(0,0,0,0.25))",
          }}
        />
        <div style={{ position: "absolute", left: 64, right: 64, bottom: 56, display: "flex", alignItems: "center", gap: 36 }}>
          <div
            style={{
              width: 190,
              height: 190,
              borderRadius: 999,
              background: "#fff",
              border: "6px solid #fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
              boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
            }}
          >
            {logo ? (
              <img alt="" src={logo} width={178} height={178} style={{ width: 178, height: 178, objectFit: "cover", borderRadius: 999 }} />
            ) : (
              <div style={{ fontSize: 96, fontWeight: 800, color }}>{name.trim().charAt(0).toUpperCase()}</div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ fontSize, fontWeight: 800, color: "#fff", lineHeight: 1.05, letterSpacing: -2 }}>{name}</div>
            <div style={{ display: "flex", marginTop: 18 }}>
              <div style={{ fontSize: 30, fontWeight: 500, color: "#fff", background: "rgba(255,255,255,0.18)", border: "2px solid rgba(255,255,255,0.35)", borderRadius: 999, padding: "8px 26px" }}>
                Cardápio digital · peça pelo link
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: await bold, weight: 800, style: "normal" },
        { name: "Inter", data: await medium, weight: 500, style: "normal" },
      ],
    },
  );
  // JPEG fica bem menor que PNG com foto: o WhatsApp só mostra prévias leves
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" } });
}
