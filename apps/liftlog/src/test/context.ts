import type { AppUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、liftlog が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  query?: Record<string, string>;
  /** アクションの本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  contentType?: string;
}) {
  const url = new URL("http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers();
  const hasBody = options.body !== undefined;
  if (hasBody)
    headers.set("content-type", options.contentType ?? "application/json");
  const raw = new Request(url, {
    method: hasBody ? "POST" : "GET",
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
  return {
    req: {
      url: url.toString(),
      raw,
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      query: (name: string) => url.searchParams.get(name) ?? undefined,
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
}

export const testUser: AppUser = {
  id: 1,
  email: "tester@example.com",
  name: "Tester",
  image: null,
};

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
export const run = async (
  handler: unknown,
  c: ReturnType<typeof fakeContext>,
) => (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す。バリデータ付きは 204 を返す） */
export const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

/** 入れ子の中も含めて、オブジェクトのどこかに key があるか（ブラウザへ渡す値に持ち主の id が無いことの確認用） */
export function containsKey(value: unknown, key: string): boolean {
  if (Array.isArray(value)) return value.some((v) => containsKey(v, key));
  if (typeof value !== "object" || value === null) return false;
  return Object.entries(value).some(
    ([k, v]) => k === key || containsKey(v, key),
  );
}
