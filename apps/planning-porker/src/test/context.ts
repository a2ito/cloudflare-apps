/** ページの loader / アクションに渡る context のうち、このアプリが使う部分だけを作る */
export function fakeContext(options: {
  /** URL のパラメータ（/room/[id] の id） */
  params?: Record<string, string>;
  /** アクションの本文（JSON として送る）。省略すると本文なし */
  body?: unknown;
  contentType?: string;
}) {
  const url = new URL("http://localhost/");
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
      param: (name?: string) =>
        name === undefined ? { ...options.params } : options.params?.[name],
    },
    text: (message: string, status = 200) => new Response(message, { status }),
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
}
