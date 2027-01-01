import { betterAuth } from "better-auth";
import { sql } from "drizzle-orm";
import { isRegisteredUser } from "@/server/registration";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getEnv, requireEnvString } from "@/lib/cloudflare";
import { resolveSignInUid } from "@/lib/signIn";

/** セッションの有効期間（30 日）。以前の自前のセッション Cookie と同じ */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/**
 * Google に登録してあるリダイレクト URI のパス。better-auth の既定（/api/auth/callback/google）ではなく、
 * 以前から使っているものに揃える（Google Cloud Console の設定を変えずに済むように）。
 * このパスのルート（src/routes/api/auth/google/callback.ts）が better-auth の callback に中継する。
 */
export const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";

/** better-auth の Google の callback（GOOGLE_CALLBACK_PATH から中継する先） */
export const BETTER_AUTH_GOOGLE_CALLBACK_PATH = "/api/auth/callback/google";

/**
 * better-auth のインスタンスを作る。
 *
 * better-auth 自身は DB を持たない（ステートレス）。セッションは暗号化した Cookie（JWE）に載せ、
 * OAuth の state も Cookie に置く。
 *
 * 誰が入れるかは以前と同じ。users 表に事前登録されたメールアドレスだけがログインでき、
 * そのユーザの id（uid）をセッションに載せる。グループに所属しているかはミドルウェアと API が毎回見る。
 *
 * 署名鍵は GOOGLE_CLIENT_SECRET から作る。Client secret を作り直すと全員ログアウトになる。
 * env は Worker の中でしか読めないので、モジュールの読み込み時ではなく初回の呼び出しで作る。
 */
async function createAuth() {
  const env = await getEnv();
  const origin = requireEnvString(env, "ORIGIN");
  const clientSecret = requireEnvString(env, "GOOGLE_CLIENT_SECRET");

  return betterAuth({
    baseURL: origin,
    secret: `account-book-better-auth:${clientSecret}`,
    socialProviders: {
      google: {
        clientId: requireEnvString(env, "GOOGLE_CLIENT_ID"),
        clientSecret,
        redirectURI: `${origin}${GOOGLE_CALLBACK_PATH}`,
      },
    },
    user: {
      additionalFields: {
        // users 表の id。ログインのときに databaseHooks で入れる
        uid: { type: "string", required: false, input: false },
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
          // 事前登録されていないアカウント・メール未確認のアカウントはここで弾く
          // （/login?error=unable_to_create_user に戻る）。
          // DB を持たないため、better-auth のユーザは isolate のメモリにしか無い。同じ isolate に
          // 前のログインのユーザが残っているとここは通らないが、uid はそのユーザに載ったまま残る。
          async before(user) {
            const db = await getDb();
            const uid = await resolveSignInUid(user, async (email) => {
              // users.email に大文字が混ざっていても照合できるよう、小文字にそろえて比べる
              const row = await db
                .select({ id: users.id })
                .from(users)
                .where(sql`lower(${users.email}) = ${email}`)
                .get();
              return row?.id ?? null;
            });
            if (!uid) return false;
            return { data: { ...user, uid } };
          },
        },
      },
    },
    // state を読む前に失敗したときの戻り先。既定の /api/auth/error ではなくログイン画面に出す
    onAPIError: { errorURL: "/login" },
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

/** /api/auth/*（better-auth の入口）のハンドラ */
export async function handleAuthRequest(request: Request): Promise<Response> {
  const auth = await getAuth();
  return auth.handler(request);
}

/**
 * Google からの戻り。Google に登録してあるリダイレクト URI は GOOGLE_CALLBACK_PATH なので、
 * クエリ（code / state）をそのまま付けて better-auth の callback に中継する。
 */
export async function handleGoogleCallback(
  request: Request,
): Promise<Response> {
  const url = new URL(request.url);
  url.pathname = BETTER_AUTH_GOOGLE_CALLBACK_PATH;
  return handleAuthRequest(new Request(url, request));
}

/**
 * セッションからユーザの id（users.id）を返す。未ログイン・期限切れ・改ざんは null。
 * セッションは Cookie に載っていて取り消せないため、登録（users の行とメールアドレス）が
 * いまも同じかを毎回確かめる。登録を消した人や、メールを差し替えた元の人をここで締め出す。
 * グループに所属しているかは見ない（呼び出し側が見る）。
 */
export async function getSessionUser(headers: Headers): Promise<string | null> {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers });
  const uid = session?.user.uid;
  if (!session || typeof uid !== "string" || uid === "") return null;
  const isRegistered = await isRegisteredUser(
    await getDb(),
    uid,
    session.user.email,
  );
  return isRegistered ? uid : null;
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
 * Next.js の時代は Route Handler が自分で Set-Cookie を引き継いでいた。ここでも同じ。
 */
export async function startGoogleSignIn(headers: Headers): Promise<Response> {
  const auth = await getAuth();
  const response = await auth.api.signInSocial({
    body: { provider: "google", callbackURL: "/", errorCallbackURL: "/login" },
    headers,
    asResponse: true,
  });
  const { url } = (await response.clone().json()) as { url?: string };
  if (!url) throw new Error("Google のログイン URL を取得できませんでした");
  return redirectWithCookies(response, url);
}

/** ログアウトして /login へ戻す */
export async function signOut(headers: Headers): Promise<Response> {
  const auth = await getAuth();
  const response = await auth.api.signOut({ headers, asResponse: true });
  return redirectWithCookies(response, "/login");
}
