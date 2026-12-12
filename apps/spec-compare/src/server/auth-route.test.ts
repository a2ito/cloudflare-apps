import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleAuthRequest } from "@/server/auth";
import { GET } from "@/routes/api/auth/[...all]";

vi.mock("@/server/auth", () => ({ handleAuthRequest: vi.fn() }));

type Handler = (c: unknown) => Promise<Response> | Response;

const call = (path: string) => {
  const raw = new Request(`http://localhost${path}`);
  return (GET as unknown as Handler)({
    req: { url: raw.url, raw },
    notFound: () => new Response(null, { status: 404 }),
  });
};

describe("better-auth の入口", () => {
  beforeEach(() => {
    vi.mocked(handleAuthRequest).mockReset();
    vi.mocked(handleAuthRequest).mockResolvedValue(new Response("ok"));
  });

  it("Google からの戻りは better-auth に渡す", async () => {
    expect((await call("/api/auth/callback/google?state=s")).status).toBe(200);
    expect(handleAuthRequest).toHaveBeenCalledOnce();
  });

  it.each([
    "/api/auth/get-session",
    "/api/auth/list-sessions",
    "/api/auth/ok",
    "/api/auth/callback/googlex",
  ])("%s は 404 にして better-auth に渡さない", async (path) => {
    expect((await call(path)).status).toBe(404);
    expect(handleAuthRequest).not.toHaveBeenCalled();
  });
});
