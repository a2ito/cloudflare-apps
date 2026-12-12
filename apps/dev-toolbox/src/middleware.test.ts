import { describe, expect, it } from "vitest";
import middleware from "@/middleware/locale";
import staticFiles from "@/middleware/static-files";

type Handler = (c: never, next: () => Promise<unknown>) => Promise<unknown>;

/** ミドルウェアを 1 回動かす。next が呼ばれたか、返した Response は何かを返す */
async function run(path: string, acceptLanguage?: string) {
  const url = `https://toolbox.example.com${path}`;
  const raw = new Request(url, {
    headers: acceptLanguage ? { "accept-language": acceptLanguage } : {},
  });
  const c = {
    req: {
      url,
      raw,
      header: (name: string) => raw.headers.get(name) ?? undefined,
    },
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
  let nextCalled = false;
  const result = await (middleware as unknown as Handler)(
    c as never,
    async () => {
      nextCalled = true;
    },
  );
  return { result: result as Response | undefined, nextCalled };
}

describe('"/" の言語の振り分け', () => {
  it("Accept-Language が en なら /en へ 307", async () => {
    const { result, nextCalled } = await run("/", "en-US,en;q=0.9");
    expect(nextCalled).toBe(false);
    expect(result?.status).toBe(307);
    expect(result?.headers.get("location")).toBe("/en");
  });

  it("Accept-Language が無ければ /ja へ 307", async () => {
    const { result } = await run("/");
    expect(result?.status).toBe(307);
    expect(result?.headers.get("location")).toBe("/ja");
  });

  it.each(["/ja", "/en/tools/jwt-decoder", "/robots.txt", "/api/ogp-check"])(
    "%s には何もしない",
    async (path) => {
      const { result, nextCalled } = await run(path, "en");
      expect(nextCalled).toBe(true);
      expect(result).toBeUndefined();
    },
  );
});

describe("1 階層の静的ファイル", () => {
  const runStatic = async (path: string, assetStatus: number) => {
    const url = `https://toolbox.example.com${path}`;
    const raw = new Request(url);
    const asset = new Response("file", { status: assetStatus });
    const c = {
      req: { url, raw, method: "GET" },
      env: { ASSETS: { fetch: async () => asset } },
    };
    let nextCalled = false;
    const result = await (staticFiles as unknown as Handler)(
      c as never,
      async () => {
        nextCalled = true;
      },
    );
    return { result, nextCalled, asset };
  };

  it("/robots.txt は [lang] のページに渡さず public/ のファイルを返す", async () => {
    const { result, nextCalled, asset } = await runStatic("/robots.txt", 200);
    expect(nextCalled).toBe(false);
    expect(result).toBe(asset);
  });

  it("ファイルが無ければページ（404）へ回す", async () => {
    expect((await runStatic("/nope.txt", 404)).nextCalled).toBe(true);
  });

  it.each(["/ja", "/en/tools/jwt-decoder", "/ja/a.b"])(
    "%s は対象外",
    async (path) => {
      expect((await runStatic(path, 200)).nextCalled).toBe(true);
    },
  );
});
