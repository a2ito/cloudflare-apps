/**
 * 記録に添える Google マップの URL。
 *
 * 貼られた文字列をそのままリンクにすると `javascript:` を踏ませられたり、
 * 地図のふりをした別サイトへ飛ばせたりするため、
 * https で、かつ Google マップのホストのものだけを通す。
 */

/** 共有メニューから出てくる短縮 URL のホスト */
const SHORT_LINK_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

/**
 * Google が検索を出している国別ドメインの、`google.` に続く部分（https://www.google.com/supported_domains）。
 * 「google. のあとに短い語が 1〜2 個」のような形で見ると、google.abc.xyz のように
 * 誰でも取れるドメインの下のホストまで通るので、実在するものを並べる。
 */
const GOOGLE_SUFFIXES: ReadonlySet<string> = new Set(
  (
    "ad ae al am as at az ba be bf bg bi bj bs " +
    "bt by ca cat cd cf cg ch ci cl cm cn co.ao co.bw " +
    "co.ck co.cr co.id co.il co.in co.jp co.ke co.kr co.ls co.ma co.mz co.nz co.th co.tz " +
    "co.ug co.uk co.uz co.ve co.vi co.za co.zm co.zw com com.af com.ag com.ar com.au com.bd " +
    "com.bh com.bn com.bo com.br com.bz com.co com.cu com.cy com.do com.ec com.eg com.et com.fj com.gh " +
    "com.gi com.gt com.hk com.jm com.kh com.kw com.lb com.ly com.mm com.mt com.mx com.my com.na com.ng " +
    "com.ni com.np com.om com.pa com.pe com.pg com.ph com.pk com.pr com.py com.qa com.sa com.sb com.sg " +
    "com.sl com.sv com.tj com.tr com.tw com.ua com.uy com.vc com.vn cv cz de dj dk " +
    "dm dz ee es fi fm fr ga ge gg gl gm gr gy " +
    "hn hr ht hu ie im iq is it je jo kg ki kz " +
    "la li lk lt lu lv md me mg mk ml mn mu mv " +
    "mw ne nl no nr nu pl pn ps pt ro rs ru rw " +
    "sc se sh si sk sm sn so sr st td tg tl tm " +
    "tn to tt vu ws"
  ).split(" "),
);

/** google.com / www.google.co.jp / maps.google.com など */
function isGoogleHost(host: string): boolean {
  const match = /^(?:(?:www|maps)\.)?google\.([a-z.]+)$/.exec(host);
  return match !== null && GOOGLE_SUFFIXES.has(match[1]);
}

/** 入力欄に出す案内と、弾いたときのエラー文で同じ例を使う */
export const MAP_URL_EXAMPLE = "https://maps.app.goo.gl/...";

/**
 * 受け取れる URL なら正規化して返し、そうでなければ null。
 * 空文字も null（「未入力」は呼び出し側で分ける）。
 */
export function normalizeMapUrl(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === "") return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase();
  if (SHORT_LINK_HOSTS.has(host)) {
    // goo.gl は地図以外の短縮にも使われていたので、/maps 配下だけ受ける
    if (host === "goo.gl" && !url.pathname.startsWith("/maps/")) return null;
    return url.toString();
  }
  if (!isGoogleHost(host)) return null;
  // google.com/search のような地図以外のページは受けない
  if (!url.pathname.startsWith("/maps") && !host.startsWith("maps."))
    return null;
  return url.toString();
}
