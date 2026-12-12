import type { AppUser } from "@/server/auth";

/** API ルートの handler に渡る context のうち、exam-lab が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  method?: string;
  query?: Record<string, string>;
  params?: Record<string, string>;
  /** 本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  /** JSON でない本文をそのまま送る（壊れた JSON のテスト用） */
  rawBody?: string;
}) {
  const url = new URL("http://localhost/api/test");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const hasBody = options.body !== undefined || options.rawBody !== undefined;
  const raw = new Request(url, {
    method: options.method ?? (hasBody ? "POST" : "GET"),
    headers: hasBody ? { "content-type": "application/json" } : {},
    body: hasBody
      ? (options.rawBody ?? JSON.stringify(options.body))
      : undefined,
  });
  return {
    req: {
      url: url.toString(),
      raw,
      json: () => raw.clone().json() as Promise<unknown>,
      query: (name: string) => url.searchParams.get(name) ?? undefined,
      param: (name: string) => options.params?.[name],
    },
    get: (key: string) => (key === "sessionUser" ? options.user : undefined),
    json: (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json" },
      }),
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
}

export const testUser: AppUser = {
  id: "google-sub-1",
  email: "tester@example.com",
};
