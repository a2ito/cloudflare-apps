import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { categories, products, specFields } from "@/db/schema";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: () => Promise.resolve(t.env) }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const compare = await import("@/pages/categories/[id].server");
const settings = await import("@/pages/categories/[id]/settings.server");
const productPage = await import("@/pages/products/[id].server");
const newProduct = await import("@/pages/products/new.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as unknown;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  await t.db.insert(categories).values({ name: "PC" });
  await t.db
    .insert(specFields)
    .values({ categoryId: 1, name: "メモリ", kind: "number", position: 0 });
  await t.db.insert(products).values({ categoryId: 1, name: "PC-A" });
});

describe("loader", () => {
  it("未ログインなら、データを返さずログインへ送る", async () => {
    const response = await run(home.loader, fakeContext({ user: null }));
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(302);
  });

  it("カテゴリ一覧を返す", async () => {
    const data = await run(home.loader, fakeContext({ user: testUser }));
    expect(data).toEqual({
      categories: [{ id: 1, name: "PC", productCount: 1, fieldCount: 1 }],
    });
  });

  it("比較表は Map を使わず JSON に載る形で返す（best は組の配列）", async () => {
    const data = await run(
      compare.loader,
      fakeContext({ user: testUser, params: { id: "1" } }),
    );
    expect(Array.isArray((data as { best: unknown }).best)).toBe(true);
    // JSON に直しても落ちる値が無い（Map のままだと {} になって壊れる）
    expect(() => JSON.stringify(data)).not.toThrow();
  });

  it("無い ID・数字でない ID は 404", async () => {
    for (const id of ["99", "abc"]) {
      const response = (await run(
        compare.loader,
        fakeContext({ user: testUser, params: { id } }),
      )) as Response;
      expect(response.status).toBe(404);
    }
  });

  it("どの loader も、ユーザの識別子（userId・メールアドレス）を返さない", async () => {
    const results = await Promise.all([
      run(home.loader, fakeContext({ user: testUser })),
      run(compare.loader, fakeContext({ user: testUser, params: { id: "1" } })),
      run(
        settings.loader,
        fakeContext({ user: testUser, params: { id: "1" } }),
      ),
      run(
        productPage.loader,
        fakeContext({ user: testUser, params: { id: "1" } }),
      ),
      run(
        newProduct.loader,
        fakeContext({ user: testUser, query: { category: "1" } }),
      ),
    ]);
    for (const data of results) {
      const json = JSON.stringify(data);
      expect(json).not.toMatch(/userId/);
      expect(json).not.toContain(testUser.email);
    }
  });
});

describe("pageAction", () => {
  it("未ログインは 401（画面を移さない）", async () => {
    const response = (await run(
      home.actions.createCategory,
      fakeContext({ user: null, body: { name: "モニター" } }),
    )) as Response;
    expect(response.status).toBe(401);
  });

  it("JSON でカテゴリを作り、比較表へ移す", async () => {
    const response = (await run(
      home.actions.createCategory,
      fakeContext({ user: testUser, body: { name: "モニター" } }),
    )) as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/categories/2");
  });

  it("入力の誤りは 422 と文言で返す", async () => {
    const response = (await run(
      home.actions.createCategory,
      fakeContext({ user: testUser, body: { name: "" } }),
    )) as Response;
    expect(response.status).toBe(422);
    expect((await response.text()).length).toBeGreaterThan(0);
  });

  it("本文が JSON でも multipart でもなければ 415", async () => {
    const response = (await run(
      home.actions.createCategory,
      fakeContext({
        user: testUser,
        body: { name: "x" },
        contentType: "text/plain",
      }),
    )) as Response;
    expect(response.status).toBe(415);
  });
});
