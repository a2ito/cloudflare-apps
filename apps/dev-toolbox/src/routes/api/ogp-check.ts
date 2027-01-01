import { defineHandler } from "void";
import { checkOutboundUrl } from "@/lib/outbound-url";
import { readTextPrefix } from "@/server/ogp-body";
import { extractOgp, fetchFollowingSafeRedirects } from "@/server/ogp";

/**
 * 取得先の本文を読む上限。これより後ろにある OGP は拾わない。
 * YouTube は OGP が 800KB を過ぎたところにあるので、それより余裕を持たせる
 */
const MAX_HTML_BYTES = 2 * 1024 * 1024;

/**
 * OGP チェッカーの取得先。利用者が入れた URL をサーバーから取りに行く唯一の入口なので、
 * 行き先は必ず checkOutboundUrl を通す（SSRF 対策）
 */
export const GET = defineHandler(async (c) => {
  const url = c.req.query("url");

  if (!url) {
    return c.json({ error: "URL parameter is required" }, 400);
  }

  const checked = checkOutboundUrl(url);
  if (!checked.ok) {
    return c.json({ error: checked.reason }, 400);
  }

  try {
    const response = await fetchFollowingSafeRedirects(checked.url);
    if (response === null) {
      return c.json({ error: "Redirected to a URL that is not allowed" }, 400);
    }

    if (!response.ok) {
      return c.json(
        { error: `Failed to fetch URL: ${response.status}` },
        // 取得先の 4xx・5xx をそのまま返す（旧版と同じ）
        response.status as 400,
      );
    }

    return c.json(extractOgp(await readTextPrefix(response, MAX_HTML_BYTES)));
  } catch (error) {
    console.error("Error fetching OGP data:", error);
    return c.json({ error: "Failed to fetch or parse the URL" }, 500);
  }
});
