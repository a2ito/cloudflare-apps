/** ルートのハンドラに渡る context のうち、account-book が使う部分だけを作る */
export function fakeContext(options: {
  /** ミドルウェアが載せたユーザの id。省略すると載せていない（undefined）扱い */
  userId?: string | null;
  path?: string;
  method?: string;
  params?: Record<string, string>;
  body?: unknown;
}) {
  const url = new URL(options.path ?? "/", "http://localhost");
  const hasBody = options.body !== undefined;
  const raw = new Request(url, {
    method: options.method ?? (hasBody ? "POST" : "GET"),
    headers: hasBody ? { "content-type": "application/json" } : {},
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
  return {
    req: {
      url: url.toString(),
      raw,
      param: (name: string) => options.params?.[name],
    },
    get: (key: string) =>
      key === "sessionUserId" ? options.userId : undefined,
  };
}
