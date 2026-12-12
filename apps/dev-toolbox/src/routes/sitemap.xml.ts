import { defineHandler } from "void";
import { tools } from "@/config/tools";
import { locales } from "@/i18n/config";

/**
 * /sitemap.xml。旧版（app/sitemap.ts）は https://example.com 固定の URL を返していたので、
 * リクエストのオリジンから組み立てる
 */
export const GET = defineHandler((c) => {
  const origin = new URL(c.req.url).origin;
  const lastmod = new Date().toISOString();

  const paths = locales.flatMap((locale) => [
    `/${locale}`,
    ...tools.map((tool) => `/${locale}/tools/${tool.slug}`),
  ]);
  const urls = paths
    .map(
      (path) =>
        `<url>\n<loc>${origin}${path}</loc>\n<lastmod>${lastmod}</lastmod>\n</url>`,
    )
    .join("\n");

  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    200,
    { "content-type": "application/xml" },
  );
});
