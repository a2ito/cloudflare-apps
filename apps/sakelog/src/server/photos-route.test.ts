import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { upsertUser } from "@/db/queries";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/lib/cloudflare", () => ({ getEnv: () => Promise.resolve(t.env) }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
const { GET } = await import("@/routes/api/photos/[...key]");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());

const key = "drinks/1/photo.jpg";
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: "tester@example.com",
    name: null,
    image: null,
  });
  await t.bucket.put(key, new Uint8Array([1, 2, 3]), {
    httpMetadata: { contentType: "image/jpeg" },
  });
});

type Handler = (c: never) => Promise<Response>;
function get(objectKey: string, loggedIn = true) {
  const c = fakeContext({
    user: loggedIn ? testUser : null,
    params: { key: objectKey },
  });
  return (GET as unknown as Handler)(c as never);
}

describe("GET /api/photos", () => {
  it("ログイン中なら写真を返す。共有キャッシュには載せない", async () => {
    const res = await get(key);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toBe("private, max-age=86400");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("未ログインは 401", async () => {
    expect((await get(key, false)).status).toBe(401);
  });

  it("写真の置き場所の外は辿らせない", async () => {
    await t.bucket.put("other/secret.txt", "x");
    expect((await get("other/secret.txt")).status).toBe(404);
  });

  it("R2 に実体が無ければ 404", async () => {
    expect((await get("drinks/1/missing.jpg")).status).toBe(404);
  });
});
