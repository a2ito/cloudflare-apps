import type { AdminUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、warikan が使う部分だけを作る */
export function fakeContext(
  options: {
    /** ミドルウェアが載せた管理者。undefined は「載せていない」（/admin の外） */
    user?: AdminUser | null;
    /** URL のパラメータ（/g/[id] の id） */
    params?: Record<string, string>;
    query?: Record<string, string>;
    /** アクションの本文（JSON として送る）。省略すると本文なし */
    body?: unknown;
    contentType?: string;
  } = {},
) {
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
      param: (name?: string) =>
        name === undefined ? { ...options.params } : options.params?.[name],
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
    notFound: () => new Response("Not Found", { status: 404 }),
  };
}

export const testAdmin: AdminUser = { email: "admin@example.com" };
