import type { AppUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、wifi-monitor が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  query?: Record<string, string>;
  /** 動的ルートのパラメータ（/devices/[id] の id など） */
  params?: Record<string, string>;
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
      param: () => options.params ?? {},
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
