import type { AppUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、このアプリが使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  /** リクエストのパス。省略すると / */
  path?: string;
  query?: Record<string, string>;
  /** URL のパラメータ（/products/[id] の id など） */
  params?: Record<string, string>;
  /** アクションの本文。FormData なら multipart、それ以外は JSON として送る。省略すると本文なし */
  body?: unknown;
  contentType?: string;
}) {
  const url = new URL(options.path ?? "/", "http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers();
  const hasBody = options.body !== undefined;
  const isForm = options.body instanceof FormData;
  if (hasBody && !isForm)
    headers.set("content-type", options.contentType ?? "application/json");
  const raw = new Request(url, {
    method: hasBody ? "POST" : "GET",
    headers,
    body: !hasBody
      ? undefined
      : isForm
        ? (options.body as FormData)
        : JSON.stringify(options.body),
  });
  return {
    req: {
      url: url.toString(),
      raw,
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      query: (name: string) => url.searchParams.get(name) ?? undefined,
      param: (name: string) => options.params?.[name],
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
    notFound: () => new Response("Not Found", { status: 404 }),
  };
}

export const testUser: AppUser = {
  email: "tester@example.com",
  name: "Tester",
  image: null,
};
