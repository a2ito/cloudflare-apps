import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addPhotos, createEntry, upsertUser } from "@/db/queries";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: () => Promise.resolve(t.env) }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
const { GET } = await import("@/routes/api/photos/[...key]");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());

let key: string;
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: "tester@example.com",
    name: null,
    image: null,
  });
  await upsertUser(t.db, {
    email: "other@example.com",
    name: null,
    image: null,
  });
  const entry = await createEntry(t.db, 1, {
    happenedAt: "2026-09-25T12:00",
    body: "x",
  });
  key = `entries/${entry.id}/photo.jpg`;
  await t.bucket.put(key, new Uint8Array([1, 2, 3]), {
    httpMetadata: { contentType: "image/jpeg" },
  });
  await addPhotos(t.db, entry.id, [{ key, contentType: "image/jpeg" }]);
});

type Handler = (c: never) => Promise<Response>;
function get(objectKey: string, userId: number | null = 1, etag?: string) {
  const user = userId === null ? null : { ...testUser, id: userId };
  const c = fakeContext({ user, params: { key: objectKey } });
  if (etag) c.req.raw.headers.set("if-none-match", etag);
  return (GET as unknown as Handler)(c as never);
}

describe("GET /api/photos", () => {
  it("持ち主には写真を返す。共有キャッシュには載せない", async () => {
    const res = await get(key);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    // ログアウトした後に、確かめずに使い回されないこと
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("変わっていなければ本文なしの 304。持ち主の確認は先に行う", async () => {
    const etag = (await get(key)).headers.get("etag") ?? "";
    const revalidated = await get(key, 1, etag);
    expect(revalidated.status).toBe(304);
    expect(await revalidated.text()).toBe("");
    expect((await get(key, null, etag)).status).toBe(401);
    expect((await get(key, 2, etag)).status).toBe(404);
  });

  it("未ログインは 401", async () => {
    expect((await get(key, null)).status).toBe(401);
  });

  it("他人の写真は、あるかどうかも知らせず 404", async () => {
    expect((await get(key, 2)).status).toBe(404);
  });

  it("写真の置き場所の外は辿らせない", async () => {
    expect((await get("other/secret.txt")).status).toBe(404);
  });

  it("DB に行があっても R2 に実体が無ければ 404", async () => {
    await t.bucket.delete(key);
    expect((await get(key)).status).toBe(404);
  });
});
