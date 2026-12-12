/** ログインしていなくても開ける画面 */
export const PUBLIC_PAGES: ReadonlySet<string> = new Set(["/login"]);

/**
 * ログイン無しで取りに来る静的ファイル。クローラ（robots.txt）がログイン前に読むほか、
 * ブラウザは Cookie を付けずにマニフェスト・アイコン・Service Worker を取りに来る（ログインの画面に飛ばすと
 * ホーム画面へのインストールが壊れる）。旧版でもこれらは認証の外にあった。
 * 「拡張子が付いていれば通す」にはしない。画面のパスまで素通しになるため。
 */
const PUBLIC_FILES: ReadonlySet<string> = new Set([
  "/robots.txt",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
]);
/** Vite の出力（ブラウザ用の JavaScript と CSS）。画面を描くのに要る */
const PUBLIC_PREFIXES = ["/assets/"] as const;

/**
 * ログインのガードを通さないパス。
 * - /api/auth/callback/google: Google からの戻り。state は better-auth が確かめる。
 *   better-auth のほかの入口（get-session など）は外に出さない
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

/** Google からの戻り。better-auth の入口（/api/auth/*）のうち、外に出すのはこれだけ */
export const AUTH_CALLBACK_PATH = "/api/auth/callback/google";

export function isAuthCallback(path: string): boolean {
  return path === AUTH_CALLBACK_PATH;
}
