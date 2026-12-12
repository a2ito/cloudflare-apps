import type { AppUser } from "@/server/auth";

/** ページの loader / アクションに渡る context のうち、family-tree が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  /** URL の [id]（/trees/[id] 配下のページ） */
  id?: string | number;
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
      param: (name: string) =>
        name === "id" && options.id !== undefined
          ? String(options.id)
          : undefined,
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
    notFound: () => new Response("404 Not Found", { status: 404 }),
  };
}

export const OWNER = "owner@example.com";
export const EDITOR = "editor@example.com";
export const STRANGER = "stranger@example.com";

/** メールで権限を持つので、ユーザの id は固定でよい */
export const userOf = (email: string): AppUser => ({
  id: 1,
  email,
  name: "Tester",
  image: null,
});

export const testUser = userOf(OWNER);
