import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => t.env }));
// ログインの確認（better-auth）は Worker の外では動かない
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const { GET } = await import("@/routes/api/images/[...key]");

type Handler = (c: never) => Promise<Response>;
const get = (path: string, user: typeof testUser | null) =>
  (GET as unknown as Handler)(fakeContext({ user, path }) as never);

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(() => t.truncate());

describe("GET /api/images/*（手元の開発用の画像配信）", () => {
  it("未ログインは、ログイン画面へのリダイレクトではなく 401", async () => {
    await t.bucket.put("products/a.jpg", new Uint8Array([1, 2, 3]));
    const response = await get("/api/images/products/a.jpg", null);
    expect(response.status).toBe(401);
    expect(response.headers.get("location")).toBeNull();
    expect(await response.text()).toBe("Unauthorized");
  });

  it("ログイン済みなら R2 の中身を返す", async () => {
    await t.bucket.put("products/a.jpg", new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: "image/jpeg" },
    });
    const response = await get("/api/images/products/a.jpg", testUser);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=86400",
    );
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("無いキーは 404", async () => {
    const response = await get("/api/images/products/none.jpg", testUser);
    expect(response.status).toBe(404);
  });

  it("products/ の外のキーは、R2 にあっても返さない", async () => {
    await t.bucket.put("secret/b.txt", new Uint8Array([9]));
    const response = await get("/api/images/secret/b.txt", testUser);
    expect(response.status).toBe(404);
  });
});
