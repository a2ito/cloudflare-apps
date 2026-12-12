/**
 * 管理画面（/admin 以下）のガード。グループの画面（/g/<id>）はログイン不要なので、
 * kcalog と違い「管理画面だけを守る」作りにしている。
 * 足したルートはここに載せない限り公開になるので、管理者向けの画面や API は必ず /admin の下に置く。
 */

/** /admin の下でも、ログイン無しで開けるもの */
const ADMIN_OPEN_PATHS: ReadonlySet<string> = new Set([
  // ログイン画面
  "/admin/login",
  // ブラウザは manifest と apple-touch-icon を Cookie 無しで取りに来る。中身は公開して困るものではない
  "/admin/manifest.webmanifest",
  "/admin/apple-icon.png",
]);

/** 管理者だけが開けるパスか。/admin と、その下（ログイン画面など上の例外を除く） */
export function requiresAdmin(path: string): boolean {
  const inAdmin = path === "/admin" || path.startsWith("/admin/");
  return inAdmin && !ADMIN_OPEN_PATHS.has(path);
}

/**
 * ガードの外でも、画面のフォームから送られてくるものは自分のオリジンからだけ受け付ける。
 * 別サイトから送らせて、他人をログアウトさせたり、ログインを始めさせたりできないようにする。
 * better-auth（/api/auth/*、Google からの戻りを含む）は対象外。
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
 * グループの画面の書き込みも同じ。ログインが無いぶん、別サイトのページから他人のグループを
 * 書き換えさせる経路を塞ぐ意味がある。
 */
export function isSameOriginWrite(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return true;
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
