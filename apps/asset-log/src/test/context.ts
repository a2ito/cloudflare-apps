import type { AppUser } from "@/server/auth";

/** ページの loader / アクションとルートに渡る context のうち、資産ログが使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  query?: Record<string, string>;
  /** URL のパラメータ（/accounts/[id] の id など） */
  params?: Record<string, string>;
  /** アクションの本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  contentType?: string;
  headers?: Record<string, string>;
}) {
  const url = new URL("http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers(options.headers);
  const hasBody = options.body !== undefined;
  if (hasBody)
    headers.set("content-type", options.contentType ?? "application/json");
  const raw = new Request(url, {
    method: hasBody ? "POST" : "GET",
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
  const params = options.params ?? {};
  return {
    req: {
      url: url.toString(),
      raw,
      method: raw.method,
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      query: (name: string) => url.searchParams.get(name) ?? undefined,
      param: (name: string) => params[name],
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    notFound: () => new Response("Not Found", { status: 404 }),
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
