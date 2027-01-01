import { checkOutboundUrl } from "@/lib/outbound-url";

export interface OgpData {
  title?: string;
  type?: string;
  image?: string;
  ogpDescription?: string;
  siteName?: string;
  locale?: string;
  url?: string;
}

/** OGP の property と、返す値の名前の対応 */
const OGP_FIELDS: ReadonlyMap<string, keyof OgpData> = new Map([
  ["og:title", "title"],
  ["og:type", "type"],
  ["og:image", "image"],
  ["og:description", "ogpDescription"],
  ["og:site_name", "siteName"],
  ["og:locale", "locale"],
  ["og:url", "url"],
]);

/** 1 つのタグとして読む長さの上限（文字）。閉じていないタグを末尾まで読み続けないため */
const MAX_TAG_LENGTH = 8192;

// 属性 1 つ（名前と、あれば値）。y フラグで、読み終えた位置から順に進める
const ATTRIBUTE =
  /[\s/]*([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/y;

/**
 * タグ名の直後からの属性と、読み終えた位置を返す。
 * 同じ名前が重なったら最初のものを使う（ブラウザと同じ）
 */
function parseAttributes(source: string): {
  attributes: Map<string, string>;
  end: number;
} {
  const attributes = new Map<string, string>();
  let end = 0;
  ATTRIBUTE.lastIndex = 0;
  for (
    let match = ATTRIBUTE.exec(source);
    match !== null;
    match = ATTRIBUTE.exec(source)
  ) {
    end = ATTRIBUTE.lastIndex;
    const name = match[1].toLowerCase();
    if (!attributes.has(name))
      attributes.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return { attributes, end };
}

/**
 * HTML から OGP のメタタグを拾う。1 つも無ければ title タグと description で代える。
 * HTML は利用者が選んだサイトのものなので、`<meta[^>]+…[^>]+…` のように本文全体を
 * 何度も読み直す正規表現は使わない（細工した HTML で CPU を使い切られる）。
 */
export function extractOgp(html: string): OgpData {
  const ogpData: OgpData = {};
  let description: string | undefined;

  const metaTag = /<meta(?=[\s/])/gi;
  while (metaTag.exec(html) !== null) {
    const start = metaTag.lastIndex;
    const { attributes, end } = parseAttributes(
      html.slice(start, start + MAX_TAG_LENGTH),
    );
    // 読んだところは読み直さない（同じ範囲を何度も読むと、本文が長いときに終わらない）
    metaTag.lastIndex = start + end;
    const content = attributes.get("content");
    if (!content) continue;

    const field = OGP_FIELDS.get(
      attributes.get("property")?.toLowerCase() ?? "",
    );
    if (field) ogpData[field] ??= content;
    if (attributes.get("name")?.toLowerCase() === "description")
      description ??= content;
  }

  if (Object.keys(ogpData).length > 0) return ogpData;

  const title = extractTitle(html);
  if (title) ogpData.title = title;
  if (description) ogpData.ogpDescription = description;
  return ogpData;
}

/** 中身のある最初の title タグの中身。閉じていないもの・空のものは飛ばす */
function extractTitle(html: string): string | undefined {
  const openTag = /<title(?=[\s>])/gi;
  while (openTag.exec(html) !== null) {
    const start = html.indexOf(">", openTag.lastIndex);
    if (start === -1) return undefined;
    const end = html.indexOf("<", start);
    if (end === -1) return undefined;
    if (end > start + 1 && /^<\/title/i.test(html.slice(end, end + 7)))
      return html.slice(start + 1, end);
    openTag.lastIndex = end;
  }
  return undefined;
}

const MAX_REDIRECTS = 5;
/** 取得全体（リダイレクトと本文を含む）にかけてよい時間 */
const FETCH_TIMEOUT_MS = 10_000;

/**
 * リダイレクトは自動で追わず、行き先を 1 回ずつ確かめてから追う。
 * 公開ページから内部向けのアドレスへ飛ばして制限をすり抜けるのを防ぐ。
 * 許していない行き先へ飛ばされたら null を返す
 */
export async function fetchFollowingSafeRedirects(
  start: URL,
): Promise<Response | null> {
  let current = start;
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const response = await fetch(current, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; OGP-Checker/1.0)",
      },
      redirect: "manual",
      signal,
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) {
      return response;
    }
    const next = checkOutboundUrl(new URL(location, current).toString());
    if (!next.ok) return null;
    current = next.url;
  }
  return null;
}
