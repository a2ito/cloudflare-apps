/**
 * ログインしていなくても開ける画面。
 * /unauthorized は旧版でもミドルウェアの対象外だった（グループ未所属の人がログアウトに来る画面）
 */
export const PUBLIC_PAGES: ReadonlySet<string> = new Set([
  "/login",
  "/unauthorized",
]);

/**
 * ログイン無しで取りに来る静的ファイル。クローラ（robots.txt）がログイン前に読む。
 * favicon.ico はログイン画面のタブにも出る（旧版は静的ファイルでミドルウェアの対象外だった）。
 * 「拡張子が付いていれば通す」にはしない。画面のパスまで素通しになるため。
 */
const PUBLIC_FILES: ReadonlySet<string> = new Set([
  "/robots.txt",
  "/favicon.ico",
  // 旧版は静的ファイルとして誰でも取れた。外から参照されていても切れないようにする
  "/account-book.png",
]);
/** Vite の出力（ブラウザ用の JavaScript と CSS）。画面を描くのに要る */
const PUBLIC_PREFIXES = ["/assets/"] as const;

/**
 * ログインのガードを通さないパス。
 * - /api/auth/google/callback: Google からの戻り（旧版と同じ URL）。state は better-auth が確かめる。
 *   better-auth のほかの入口（get-session など）は公開しない。持ち主の id を返すものがあるため
 * - /api/login/*・/api/logout: ログイン・ログアウトの入口。セッションの有無を問わない
 * - /__void/ready: デプロイ時の準備完了の確認。ほかの /__void/*（scheduled など）は使っていないので通さない
 *
 * /api/ 全体は通さない。足したルートが、うっかり認証無しで公開されるのを避けるため。
 */
export function isUnguarded(path: string): boolean {
  return (
    path === "/api/auth/google/callback" ||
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
 * Google からの戻り（/api/auth/google/callback）は Origin が付かないので対象外。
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
