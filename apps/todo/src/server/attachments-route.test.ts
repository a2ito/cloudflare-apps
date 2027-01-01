import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addAttachments, createTodo, upsertUser } from "@/db/queries";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => t.env }));
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
const { GET } = await import("@/routes/api/attachments/[id]");

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());

const todo = {
  title: "t",
  body: "",
  priority: "medium",
  dueOn: null,
  github: null,
} as const;

beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, { email: testUser.email, name: null, image: null });
  const other = await upsertUser(t.db, {
    email: "other@example.com",
    name: null,
    image: null,
  });
  const mine = await createTodo(t.db, 1, todo);
  const theirs = await createTodo(t.db, other.id, todo);
  await t.bucket.put("todos/1/a.png", new Uint8Array([1, 2, 3]), {
    // R2 のメタデータは使わず、D1 の形式を返すことを確かめるため、わざと違う値にする
    httpMetadata: { contentType: "text/html" },
  });
  await t.bucket.put("todos/2/b.pdf", "%PDF-");
  await addAttachments(t.db, mine.id, [
    {
      r2Key: "todos/1/a.png",
      fileName: "画面.png",
      contentType: "image/png",
      size: 3,
    },
  ]);
  await addAttachments(t.db, theirs.id, [
    {
      r2Key: "todos/2/b.pdf",
      fileName: "b.pdf",
      contentType: "application/pdf",
      size: 5,
    },
  ]);
});

type Handler = (c: never) => Promise<Response>;
const get = (
  id: string,
  user: typeof testUser | null = testUser,
  headers?: Record<string, string>,
) =>
  (GET as unknown as Handler)(
    fakeContext({ user, params: { id }, headers }) as never,
  );

describe("GET /api/attachments/[id]", () => {
  it("持ち主には、保存時に決めた形式と名前で返す。共有キャッシュには載せない", async () => {
    const res = await get("1");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("content-disposition")).toContain(
      "filename*=UTF-8''%E7%94%BB%E9%9D%A2.png",
    );
    // ログアウトした後に、確かめずに使い回されないこと
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-security-policy")).toContain("sandbox");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("etag が同じなら 304 で本文を返さない", async () => {
    const etag = (await get("1")).headers.get("etag")!;
    const res = await get("1", testUser, { "if-none-match": etag });
    expect(res.status).toBe(304);
    // 手元に残っていても、本人だと確かめられなければ使わせない
    const headers = { "if-none-match": etag };
    expect((await get("1", null, headers)).status).toBe(401);
  });

  it("他人の添付は 404", async () => {
    expect((await get("2")).status).toBe(404);
  });

  it("未ログインは 401、不正な ID と無い ID は 404", async () => {
    expect((await get("1", null)).status).toBe(401);
    expect((await get("1x")).status).toBe(404);
    expect((await get("999")).status).toBe(404);
  });
});
