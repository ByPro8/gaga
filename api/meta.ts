interface ApiRequest {
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

const DEFAULT_TITLE = "GAGALENS — Levan Gaga Kapanadze";
const DEFAULT_DESCRIPTION =
  "Portfolio of Levan Gaga Kapanadze — filmmaker, photographer, and media producer based in Tbilisi, Georgia.";

const SANITY_QUERY_URL =
  "https://vhc079ss.apicdn.sanity.io/v2025-01-01/data/query/production?query=" +
  encodeURIComponent('*[_id == "siteSettings"][0]{ shareDescription }');

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] || "";
  return raw || "";
}

function buildPageTitle(rawPath: string): string {
  const clean = rawPath.split("?")[0].replace(/\/+$/, "") || "/";
  if (clean === "/") return DEFAULT_TITLE;
  if (clean === "/about") return "About — GAGALENS";
  if (clean === "/projects") return "Projects — GAGALENS";
  if (clean === "/photography") return "Photography — GAGALENS";
  if (clean === "/photo-stories") return "Photo Stories — GAGALENS";
  if (clean === "/videography") return "Videography — GAGALENS";
  if (clean === "/slideshow") return "Slideshow — GAGALENS";
  if (clean === "/contact") return "Contact — GAGALENS";

  const segments = clean.split("/").filter(Boolean);
  if (
    (segments[0] === "photography" || segments[0] === "photo-stories") &&
    segments[1]
  ) {
    try {
      return `${decodeURIComponent(segments[1])} — GAGALENS`;
    } catch {
      return `${segments[1]} — GAGALENS`;
    }
  }

  return DEFAULT_TITLE;
}

/**
 * Lightweight serverless OpenGraph endpoint hit ONLY by social link-preview crawlers
 * (WhatsApp, Facebook/Messenger, Instagram, Telegram, LinkedIn, Twitter, iMessage).
 * Human visitors bypass this completely and get static CDN HTML with 0ms overhead.
 */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  const forwardedHost = getHeader(req.headers, "x-forwarded-host");
  const host = (forwardedHost || getHeader(req.headers, "host") || "gaga-snowy.vercel.app")
    .split(",")[0]
    .trim();
  const origin = `https://${host}`;

  const rawPathParam = Array.isArray(req.query?.path)
    ? req.query?.path[0]
    : req.query?.path;
  const pagePath =
    rawPathParam && rawPathParam.startsWith("/") ? rawPathParam : "/";
  const canonicalUrl = `${origin}${pagePath === "/" ? "/" : pagePath}`;
  const ogImageUrl = `${origin}/og-preview.png`;

  let description = DEFAULT_DESCRIPTION;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const sanityRes = await fetch(SANITY_QUERY_URL, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (sanityRes.ok) {
      const payload = (await sanityRes.json()) as {
        result?: { shareDescription?: string } | null;
      };
      const liveDesc = payload?.result?.shareDescription?.trim();
      if (liveDesc) {
        description = liveDesc;
      }
    }
  } catch {
    // Fall back cleanly to DEFAULT_DESCRIPTION if Sanity times out
  }

  const title = buildPageTitle(pagePath);
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeCanonicalUrl = escapeHtml(canonicalUrl);
  const safeImageUrl = escapeHtml(ogImageUrl);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/png" href="${origin}/favicon.png" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDescription}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="GAGALENS" />
    <meta property="og:url" content="${safeCanonicalUrl}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDescription}" />
    <meta property="og:image" content="${safeImageUrl}" />
    <meta property="og:image:secure_url" content="${safeImageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${safeTitle}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDescription}" />
    <meta name="twitter:image" content="${safeImageUrl}" />
  </head>
  <body></body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=3600",
  );
  res.status(200).send(html);
}
