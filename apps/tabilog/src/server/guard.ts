/**
 * ログインしていなくても開ける画面。
 * /offline は Service Worker が圏外のときに代わりに見せるページで、インストール時に
 * ログイン前でも取りに行く（旧版も認証を通していなかった）。
 */
export const PUBLIC_PAGES: ReadonlySet<string> = new Set([
  "/login",
  "/offline",
]);

/**
 * ログイン無しで取りに来る静的ファイル。
 * - /robots.txt: クローラがログイン前に読む
 * - /manifest.webmanifest: ブラウザは Cookie を付けずに取りに行くので、守るとインストールできない
 * - /sw.js: Service Worker の本体。登録と更新の確認で取りに来る
 * - /favicon.ico: ブックマークや外部サービスが直接取りに来る
 * 「拡張子が付いていれば通す」にはしない。画面のパスまで素通しになるため。
 */
const PUBLIC_FILES: ReadonlySet<string> = new Set([
  "/robots.txt",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
]);

/**
 * 画面を描くのに要る静的ファイル。
 * - /assets/: Vite の出力（ブラウザ用の JavaScript と CSS）
 * - /icons/: アイコン（ログイン画面のタブにも出る）
 */
const PUBLIC_PREFIXES = ["/assets/", "/icons/"] as const;

/**
 * Google の認可画面から戻ってくる入口。ログインの途中なのでセッションはまだ無い。
 * better-auth の入口（/api/auth/*）のうち、旧版が実際に使っていたのはここだけ（ログイン開始と
 * ログアウトはサーバ側で auth.api を呼んでいた）。get-session などを外から叩けないよう、
 * /api/auth/ 全体は通さない（src/routes/api/auth/[...all].ts も、ここ以外は 404 にする）。
 */
export const AUTH_CALLBACK_PATH = "/api/auth/callback/google";

export function isAuthCallback(path: string): boolean {
  return path === AUTH_CALLBACK_PATH;
}

/**
 * ログインのガードを通さないパス。
 * - /api/auth/callback/google: Google からの戻り（isAuthCallback の注）
 * - /api/login/*・/api/logout: ログイン・ログアウトの入口。セッションの有無を問わない
 * - /__void/ready: デプロイ時の準備完了の確認。ほかの /__void/*（scheduled など）は使っていないので通さない
 *
 * /api/ 全体は通さない。足したルートが、うっかり認証無しで公開されるのを避けるため。
 */
export function isUnguarded(path: string): boolean {
  return (
    isAuthCallback(path) ||
    path.startsWith("/api/login/") ||
    path === "/api/logout" ||
    path === "/__void/ready" ||
    PUBLIC_FILES.has(path) ||
    PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))
  );
}

/**
 * 未ログインの /api/ 配下（写真など）には、ログイン画面への 302 ではなく 401 を返す。
 * 画像の取得がログイン画面の HTML に化けないようにするため（旧版の /api/photos と同じ応答）。
 */
export function isApiPath(path: string): boolean {
  return path.startsWith("/api/");
}

/**
 * ガードの外でも、画面のフォームから送られてくるものは自分のオリジンからだけ受け付ける。
 * 別サイトから送らせて、他人をログアウトさせたり、ログインを始めさせたりできないようにする。
 * Google からの戻り（/api/auth/callback/google）は GET なので対象外。
 */
export function isFormEndpoint(path: string): boolean {
  return path === "/api/logout" || path.startsWith("/api/login/");
}

const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * 書き込み系のリクエスト（ページアクション）が、自分の画面から来たか。
 * ブラウザは POST などに必ず Origin を付ける。無い・違うものは他サイトからの送信（CSRF）か機械なので弾く。
 * 旧構成（Next.js の Server Actions）が Origin と Host を比べていたのと同じ守り。
 * Void の既定のチェックに頼らず、ここでも確かめる（ミドルウェアはアクションより先に動く）。
 */
export function isSameOriginWrite(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return true;
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
