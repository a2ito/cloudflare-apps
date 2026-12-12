import { betterAuth } from "better-auth";
import { isSignInAllowed, parseAllowedEmails } from "@/lib/allowlist";
import { getEnv, readEnvString, requireEnvString } from "@/lib/cloudflare";

/**
 * セッションの有効期間。Auth.js の既定（30 日）に揃える。
 * 使っていても延びず、ログインから 30 日で必ずログインし直しになる（Cookie だけで持つため）。
 */
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/**
 * better-auth のインスタンスを作る。ログインするのは管理画面（/admin）の管理者だけ。
 *
 * better-auth 自身は DB を持たない（ステートレス）。セッションは暗号化した Cookie（JWE）に
 * 載せ、OAuth の state も Cookie に置く。管理者は D1 に記録しない（users 表は無い）。
 *
 * env は Worker の中でしか読めないので、モジュールの読み込み時ではなく初回の呼び出しで作る。
 */
async function createAuth() {
  const env = await getEnv();
  const allowed = parseAllowedEmails(readEnvString(env, "ALLOWED_EMAILS"));

  return betterAuth({
    baseURL: requireEnvString(env, "BETTER_AUTH_URL"),
    secret: requireEnvString(env, "AUTH_SECRET"),
    socialProviders: {
      google: {
        clientId: requireEnvString(env, "AUTH_GOOGLE_ID"),
        clientSecret: requireEnvString(env, "AUTH_GOOGLE_SECRET"),
      },
    },
    session: {
      expiresIn: SESSION_MAX_AGE_SECONDS,
      cookieCache: {
        enabled: true,
        maxAge: SESSION_MAX_AGE_SECONDS,
        strategy: "jwe",
        refreshCache: true,
      },
    },
    // OAuth の state は Cookie に置く。Google のトークンはアプリで使わないので Cookie に載せない
    account: { storeStateStrategy: "cookie", storeAccountCookie: false },
    databaseHooks: {
      user: {
        create: {
          // 許可リストに無い Google アカウントはここで弾く（/admin/login?error=unable_to_create_user に戻る）。
          // DB を持たないため、better-auth のユーザは isolate のメモリにしか無い。同じ isolate に
          // 前のログインのユーザが残っているとここは通らない（許可リストは getSessionUser が毎回見直す）。
          async before(user) {
            return isSignInAllowed(
              { email: user.email, emailVerified: user.emailVerified },
              allowed,
            );
          },
        },
      },
    },
    // state を読む前に失敗したときの戻り先。既定の /api/auth/error ではなくログイン画面に出す
    onAPIError: { errorURL: "/admin/login" },
  });
}

type Auth = Awaited<ReturnType<typeof createAuth>>;

let authPromise: Promise<Auth> | undefined;

function getAuth(): Promise<Auth> {
  authPromise ??= createAuth().catch((error: unknown) => {
    // 設定漏れなどで失敗したら、次の呼び出しで作り直せるようにする
    authPromise = undefined;
    throw error;
  });
  return authPromise;
}

/** /api/auth/* のハンドラ */
export async function handleAuthRequest(request: Request): Promise<Response> {
  const auth = await getAuth();
  return auth.handler(request);
}

/** ログイン中の管理者。D1 に記録しないので、メールアドレスだけを持つ */
export type AdminUser = { email: string };

/**
 * セッションの状態。許可リストから外れた人のセッションは、未ログインと区別して denied にする
 * （ログイン画面で「許可されていません」と出すため。旧版の requireAdmin が AccessDenied を付けていた）。
 */
export type SessionState =
  { user: AdminUser } | { user: null; denied: boolean };

/**
 * セッションから管理者を確かめる。
 *
 * セッションがあっても、いまの許可リストに無ければログイン中として扱わない。
 * セッションは Cookie に載っていて取り消せないため、許可リストから外した人を
 * 次のリクエストから締め出すにはここで毎回見るしかない。
 */
export async function getSessionState(headers: Headers): Promise<SessionState> {
  const [auth, env] = await Promise.all([getAuth(), getEnv()]);
  const session = await auth.api.getSession({ headers });
  const user = session?.user;
  if (!user?.email) return { user: null, denied: false };

  const allowed = parseAllowedEmails(readEnvString(env, "ALLOWED_EMAILS"));
  if (
    !isSignInAllowed(
      { email: user.email, emailVerified: user.emailVerified },
      allowed,
    )
  ) {
    return { user: null, denied: true };
  }
  return { user: { email: user.email } };
}

/** ログイン中の管理者を返す。未ログイン、またはいまの許可リストに無ければ null */
export async function getSessionUser(
  headers: Headers,
): Promise<AdminUser | null> {
  return (await getSessionState(headers)).user;
}

/** better-auth の応答の Set-Cookie を引き継いで、location へリダイレクトする */
function redirectWithCookies(source: Response, location: string): Response {
  const headers = new Headers({ location });
  for (const cookie of source.headers.getSetCookie())
    headers.append("set-cookie", cookie);
  return new Response(null, { status: 302, headers });
}

/**
 * Google の認可画面へ送る。OAuth の state は Cookie に載る。
 * Next.js の nextCookies() が Set-Cookie を流してくれていた部分は、ここで自分で引き継ぐ。
 */
export async function startGoogleSignIn(headers: Headers): Promise<Response> {
  const auth = await getAuth();
  const response = await auth.api.signInSocial({
    body: {
      provider: "google",
      callbackURL: "/admin",
      errorCallbackURL: "/admin/login",
    },
    headers,
    asResponse: true,
  });
  const { url } = (await response.clone().json()) as { url?: string };
  if (!url) throw new Error("Google のログイン URL を取得できませんでした");
  return redirectWithCookies(response, url);
}

/** ログアウトして /admin/login へ戻す */
export async function signOut(headers: Headers): Promise<Response> {
  const auth = await getAuth();
  const response = await auth.api.signOut({ headers, asResponse: true });
  return redirectWithCookies(response, "/admin/login");
}
