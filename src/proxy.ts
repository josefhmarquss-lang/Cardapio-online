import { NextResponse, type NextRequest } from "next/server";

/**
 * Subdomínio da loja: "sualoja.seucardapioonline.com/..." mostra o mesmo que
 * "seucardapioonline.com/sualoja/...". O domínio principal, o www e o endereço
 * do Railway seguem normais. API, painel e arquivos não são reescritos.
 */
const ROOT = (process.env.NEXT_PUBLIC_SITE_URL || "https://seucardapioonline.com").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
const SKIP = /^\/(api|_next|admin|garcom|assinar|demo|termos|privacidade|reembolso|cancelamento)(\/|$)|\.[a-z0-9]+$/i;

export function proxy(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  if (!host.endsWith("." + ROOT)) return NextResponse.next();
  const sub = host.slice(0, -(ROOT.length + 1));
  if (!sub || sub === "www" || !/^[a-z0-9-]{1,40}$/.test(sub)) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (SKIP.test(pathname) || pathname === `/${sub}` || pathname.startsWith(`/${sub}/`)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = `/${sub}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
