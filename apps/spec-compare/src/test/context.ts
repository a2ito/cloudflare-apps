import type { AppUser } from "@/server/auth";

/** アクションの本文の指定。JSON はオブジェクト、multipart は FormData */
export type FakeBody = Record<string, unknown> | FormData;

/** ページの loader / アクションに渡る context のうち、spec-compare が使う部分だけを作る */
export function fakeContext(options: {
  user: AppUser | null;
  /** loader が読む URL の検索パラメータ */
  query?: Record<string, string>;
  /** loader が読むパスのパラメータ（[id] など） */
  params?: Record<string, string>;
  /** アクションの本文。省略すると本文なし */
  body?: FakeBody;
  contentType?: string;
}) {
  const url = new URL("http://localhost/");
  for (const [key, value] of Object.entries(options.query ?? {}))
    url.searchParams.set(key, value);
  const headers = new Headers();
  const body = options.body;
  const isForm = body instanceof FormData;
  // FormData を渡すと Request が boundary 付きの content-type を付ける。JSON は自分で付ける
  if (body !== undefined && !isForm)
    headers.set("content-type", options.contentType ?? "application/json");
  const raw = new Request(url, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  return {
    req: {
      url: url.toString(),
      raw,
      header: (name: string) => raw.headers.get(name) ?? undefined,
      json: () => raw.clone().json() as Promise<unknown>,
      formData: () => raw.clone().formData(),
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
