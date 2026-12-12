import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { eq } from "drizzle-orm";
import { getProduct, listRecords, listVariants } from "@/db/queries";
import { categories, priceRecords, products, variants } from "@/db/schema";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => t.env }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const categoriesPage = await import("@/pages/categories.server");
const newProduct = await import("@/pages/products/new.server");
const productPage = await import("@/pages/products/[id]/index.server");
const editProduct = await import("@/pages/products/[id]/edit.server");
const editRecord =
  await import("@/pages/products/[id]/records/[recordId]/edit.server");
const renewRecord =
  await import("@/pages/products/[id]/records/[recordId]/renew.server");
const editVariant =
  await import("@/pages/products/[id]/variants/[variantId]/edit.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
type Context = ReturnType<typeof fakeContext>;
const run = async (handler: unknown, c: Context) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

/** loader の戻り値（Response でなければ props のオブジェクト） */
const load = async (handler: unknown, c: Context) =>
  (await run(handler, c)) as unknown as Record<string, unknown>;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(() => t.truncate());

async function seed() {
  await t.db.insert(categories).values({ name: "飲料" });
  await t.db
    .insert(products)
    .values({ name: "無調整豆乳", categoryId: 1, unit: "ml" });
  await t.db.insert(variants).values({ productId: 1, amount: 1000 });
  await t.db.insert(priceRecords).values({
    variantId: 1,
    store: "OKストア",
    price: 198,
    recordedAt: "2026-09-10",
  });
}

/** 入れ子の中も含めて、キー名を全部集める */
const keys = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap(keys)
    : v !== null && typeof v === "object"
      ? Object.entries(v).flatMap(([k, x]) => [k, ...keys(x)])
      : [];

const loaders: [string, unknown, Partial<Parameters<typeof fakeContext>[0]>][] =
  [
    ["/", home.loader, { query: { category: "1" } }],
    ["/categories", categoriesPage.loader, {}],
    ["/products/new", newProduct.loader, {}],
    ["/products/[id]", productPage.loader, { params: { id: "1" } }],
    ["/products/[id]/edit", editProduct.loader, { params: { id: "1" } }],
    [
      "/products/[id]/records/[recordId]/edit",
      editRecord.loader,
      { params: { id: "1", recordId: "1" } },
    ],
    [
      "/products/[id]/records/[recordId]/renew",
      renewRecord.loader,
      { params: { id: "1", recordId: "1" } },
    ],
    [
      "/products/[id]/variants/[variantId]/edit",
      editVariant.loader,
      { params: { id: "1", variantId: "1" } },
    ],
  ];

describe("loader（全画面共通）", () => {
  it.each(loaders)(
    "%s: 未ログインなら /login へ送り、中身は渡さない",
    async (_p, loader, opts) => {
      await seed();
      const response = await run(loader, fakeContext({ user: null, ...opts }));
      expect(response).toBeInstanceOf(Response);
      expect(response?.headers.get("location")).toBe("/login");
    },
  );

  it.each(loaders)(
    "%s: 戻り値のどこにも userId を含めない（入れ子も含む。ブラウザに渡るため）",
    async (_p, loader, opts) => {
      await seed();
      const result = await run(
        loader,
        fakeContext({ user: testUser, ...opts }),
      );
      const found = keys(result);
      expect(found.length).toBeGreaterThan(0); // 空の戻り値で素通りしていないこと
      expect(found.filter((k) => /^user_?id$/i.test(k))).toEqual([]);
    },
  );
});

describe("/ の loader", () => {
  it("カテゴリを選ぶまでは一覧を出さず、件数だけ返す", async () => {
    await seed();
    const result = await load(home.loader, fakeContext({ user: testUser }));
    expect(result).toMatchObject({
      total: 1,
      uncategorized: 0,
      selected: "all",
      showList: false,
      items: [],
      categories: [{ id: 1, name: "飲料", count: 1 }],
    });
  });

  it("カテゴリを選ぶと、その商品を荷姿ごとの最安値つきで返す", async () => {
    await seed();
    const result = await load(
      home.loader,
      fakeContext({ user: testUser, query: { category: "1" } }),
    );
    expect(result).toMatchObject({ selected: 1, showList: true });
    expect(result.items).toMatchObject([
      {
        name: "無調整豆乳",
        categoryName: "飲料",
        variants: [{ amount: 1000, best: { store: "OKストア", price: 198 } }],
      },
    ]);
  });

  it("商品名で検索できる（前後の空白は無視する）", async () => {
    await seed();
    const hit = await load(
      home.loader,
      fakeContext({ user: testUser, query: { q: "  豆乳 " } }),
    );
    expect(hit).toMatchObject({ query: "豆乳", showList: true });
    expect(hit.items).toHaveLength(1);

    const miss = await load(
      home.loader,
      fakeContext({ user: testUser, query: { q: "卵" } }),
    );
    expect(miss.items).toEqual([]);
  });

  it("category=none は未分類", async () => {
    await seed();
    await t.db.insert(products).values({ name: "未分類の何か", unit: "g" });
    const result = await load(
      home.loader,
      fakeContext({ user: testUser, query: { category: "none" } }),
    );
    expect(result).toMatchObject({ selected: "none", uncategorized: 1 });
    expect(result.items).toMatchObject([{ name: "未分類の何か" }]);
  });
});

describe("商品ページの loader", () => {
  it("商品・荷姿・記録・店舗の候補・統合先を返す", async () => {
    await seed();
    await t.db.insert(products).values({ name: "別の豆乳", unit: "ml" });
    const result = await load(
      productPage.loader,
      fakeContext({ user: testUser, params: { id: "1" } }),
    );
    expect(result).toMatchObject({
      product: { id: 1, name: "無調整豆乳" },
      variants: [{ id: 1, amount: 1000 }],
      recordsByVariant: [[{ store: "OKストア" }]],
      stores: ["OKストア"],
      mergeTargets: [{ name: "別の豆乳" }],
    });
  });

  it.each(["abc", "0", "-1", "1.5", "999"])("id が %s なら 404", async (id) => {
    await seed();
    const response = await run(
      productPage.loader,
      fakeContext({ user: testUser, params: { id } }),
    );
    expect(response?.status).toBe(404);
  });
});

describe("編集ページの loader は別の商品の行を渡さない", () => {
  beforeEach(async () => {
    await seed();
    await t.db.insert(products).values({ name: "別の商品", unit: "g" });
    await t.db.insert(variants).values({ productId: 2, amount: 100 });
  });

  it("記録の編集（商品 2 から、商品 1 の荷姿の記録を開く）", async () => {
    const response = await run(
      editRecord.loader,
      fakeContext({ user: testUser, params: { id: "2", recordId: "1" } }),
    );
    expect(response?.status).toBe(404);
  });

  it("価格の更新（同上）", async () => {
    const response = await run(
      renewRecord.loader,
      fakeContext({ user: testUser, params: { id: "2", recordId: "1" } }),
    );
    expect(response?.status).toBe(404);
  });

  it("荷姿の編集（同上）", async () => {
    const response = await run(
      editVariant.loader,
      fakeContext({ user: testUser, params: { id: "2", variantId: "1" } }),
    );
    expect(response?.status).toBe(404);
  });

  it("商品の編集は存在しない商品なら 404", async () => {
    const response = await run(
      editProduct.loader,
      fakeContext({ user: testUser, params: { id: "99" } }),
    );
    expect(response?.status).toBe(404);
  });
});

describe("アクション（書き込み）", () => {
  it("未ログインなら 401 で、書き込まない", async () => {
    const response = await run(
      newProduct.action,
      fakeContext({
        user: null,
        body: { name: "卵", unit: "個", amount: "10" },
      }),
    );
    expect(response?.status).toBe(401);
    expect(await t.db.select().from(products)).toEqual([]);
  });

  it("本文が JSON でも multipart でもなければ 415", async () => {
    const response = await run(
      newProduct.action,
      fakeContext({
        user: testUser,
        body: "name=卵",
        contentType: "text/plain",
      }),
    );
    expect(response?.status).toBe(415);
  });

  it("入力の誤りは 422 のテキストで返す（画面がそのまま出す）", async () => {
    const response = await run(
      newProduct.action,
      fakeContext({ user: testUser, body: { name: "", unit: "g" } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toMatch(/商品名を入力/);
  });

  it("商品の登録（写真つきの multipart）は商品ページへ移り、写真を R2 に保存する", async () => {
    const body = new FormData();
    body.set("name", "卵");
    body.set("unit", "個");
    body.set("amount", "10");
    body.set("image", fakeImage("image/webp", 50, "a.webp"));
    const response = await run(
      newProduct.action,
      fakeContext({ user: testUser, body }),
    );
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/products/1");
    const product = await getProduct(t.db, 1);
    expect(product?.imageKey).toMatch(/^products\/.+\.webp$/);
    expect((await t.bucket.list()).objects.map((o) => o.key)).toEqual([
      product?.imageKey,
    ]);
  });

  it("商品の登録（写真なしの JSON）。数値は文字列で届いても受け付ける", async () => {
    const response = await run(
      newProduct.action,
      fakeContext({
        user: testUser,
        body: { name: "豆乳", unit: "ml", amount: 1000, count: 2 },
      }),
    );
    expect(response?.headers.get("location")).toBe("/products/1");
    expect(await listVariants(t.db, 1)).toMatchObject([
      { amount: 1000, count: 2 },
    ]);
  });

  it("商品の更新は商品ページへ戻る", async () => {
    await seed();
    const response = await run(
      editProduct.action,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: { id: 1, name: "新しい名前", unit: "ml" },
      }),
    );
    expect(response?.headers.get("location")).toBe("/products/1");
    expect((await getProduct(t.db, 1))?.name).toBe("新しい名前");
  });

  it("商品ページから価格を記録する。成功したら何も返さない（loader の読み直し）", async () => {
    await seed();
    const response = await run(
      productPage.actions.createRecord,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: {
          productId: 1,
          variantId: 1,
          store: "業務スーパー",
          price: 158,
          quantity: 1,
          recordedAt: "2026-09-12",
        },
      }),
    );
    expect(succeeded(response)).toBe(true);
    expect((await listRecords(t.db, 1)).map((r) => r.store).sort()).toEqual([
      "OKストア",
      "業務スーパー",
    ]);
  });

  it("価格の更新は、前の記録を残したまま新しい記録を足して商品ページへ戻る", async () => {
    await seed();
    const response = await run(
      renewRecord.action,
      fakeContext({
        user: testUser,
        params: { id: "1", recordId: "1" },
        body: {
          productId: 1,
          variantId: 1,
          store: "OKストア",
          price: 178,
          recordedAt: "2026-09-20",
        },
      }),
    );
    expect(response?.headers.get("location")).toBe("/products/1");
    expect((await listRecords(t.db, 1)).map((r) => r.price).sort()).toEqual([
      178, 198,
    ]);
  });

  it("価格の更新が入力の誤りなら、戻らずに 422 を返す", async () => {
    await seed();
    const response = await run(
      renewRecord.action,
      fakeContext({
        user: testUser,
        params: { id: "1", recordId: "1" },
        body: { productId: 1, variantId: 1, store: "", price: 0 },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await listRecords(t.db, 1)).toHaveLength(1);
  });

  it("記録の更新は商品ページへ戻る", async () => {
    await seed();
    const response = await run(
      editRecord.action,
      fakeContext({
        user: testUser,
        params: { id: "1", recordId: "1" },
        body: {
          id: 1,
          productId: 1,
          variantId: 1,
          store: "OKストア",
          price: 200,
          recordedAt: "2026-09-10",
        },
      }),
    );
    expect(response?.headers.get("location")).toBe("/products/1");
    expect((await listRecords(t.db, 1))[0]?.price).toBe(200);
  });

  it("荷姿の追加と更新と削除", async () => {
    await seed();
    const added = await run(
      productPage.actions.createVariant,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: { productId: 1, amount: 3000, count: 1 },
      }),
    );
    expect(succeeded(added)).toBe(true);
    expect(await listVariants(t.db, 1)).toHaveLength(2);

    const updated = await run(
      editVariant.action,
      fakeContext({
        user: testUser,
        params: { id: "1", variantId: "2" },
        body: { id: 2, productId: 1, amount: 2000, count: 3 },
      }),
    );
    expect(updated?.headers.get("location")).toBe("/products/1");
    expect((await listVariants(t.db, 1)).map((v) => v.amount)).toEqual([
      1000, 2000,
    ]);

    const removed = await run(
      productPage.actions.deleteVariant,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: { id: 2, productId: 1 },
      }),
    );
    expect(succeeded(removed)).toBe(true);
    expect(await listVariants(t.db, 1)).toHaveLength(1);
  });

  it("最後の荷姿は消せない（422）", async () => {
    await seed();
    const response = await run(
      productPage.actions.deleteVariant,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: { id: 1, productId: 1 },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toMatch(/最後の荷姿/);
  });

  it("記録の削除", async () => {
    await seed();
    const response = await run(
      productPage.actions.deleteRecord,
      fakeContext({
        user: testUser,
        params: { id: "1" },
        body: { id: 1, productId: 1 },
      }),
    );
    expect(succeeded(response)).toBe(true);
    expect(await listRecords(t.db, 1)).toEqual([]);
  });

  it("商品の削除は一覧へ移る", async () => {
    await seed();
    const response = await run(
      productPage.actions.deleteProduct,
      fakeContext({ user: testUser, params: { id: "1" }, body: { id: 1 } }),
    );
    expect(response?.headers.get("location")).toBe("/");
    expect(await t.db.select().from(products)).toEqual([]);
  });

  it("商品の統合は統合先のページへ移る", async () => {
    await seed();
    await t.db.insert(products).values({ name: "同じ豆乳", unit: "ml" });
    await t.db.insert(variants).values({ productId: 2, amount: 500 });
    const response = await run(
      productPage.actions.mergeProduct,
      fakeContext({
        user: testUser,
        params: { id: "2" },
        body: { id: 2, targetId: 1 },
      }),
    );
    expect(response?.headers.get("location")).toBe("/products/1");
    expect(await listVariants(t.db, 1)).toHaveLength(2);
    expect(
      await t.db.select().from(products).where(eq(products.id, 2)),
    ).toEqual([]);
  });

  it("カテゴリの追加・名前の変更・削除", async () => {
    const ctx = (body: unknown) => fakeContext({ user: testUser, body });
    expect(
      succeeded(
        await run(categoriesPage.actions.create, ctx({ name: "飲料" })),
      ),
    ).toBe(true);
    expect(
      succeeded(
        await run(
          categoriesPage.actions.rename,
          ctx({ id: 1, name: "ドリンク" }),
        ),
      ),
    ).toBe(true);
    expect((await t.db.select().from(categories))[0]?.name).toBe("ドリンク");
    expect(
      succeeded(await run(categoriesPage.actions.delete, ctx({ id: 1 }))),
    ).toBe(true);
    expect(await t.db.select().from(categories)).toEqual([]);
  });

  it("同じ名前のカテゴリは 422", async () => {
    await run(
      categoriesPage.actions.create,
      fakeContext({ user: testUser, body: { name: "飲料" } }),
    );
    const response = await run(
      categoriesPage.actions.create,
      fakeContext({ user: testUser, body: { name: "飲料" } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("「飲料」は既に存在します");
  });

  it.each([
    ["商品", () => productPage.actions.deleteProduct],
    ["荷姿", () => productPage.actions.deleteVariant],
    ["記録", () => productPage.actions.deleteRecord],
    ["カテゴリ", () => categoriesPage.actions.delete],
  ])("%sの削除は、未ログインなら 401 で、消さない", async (_label, pick) => {
    await seed();
    const response = await run(
      pick(),
      fakeContext({
        user: null,
        params: { id: "1" },
        body: { id: 1, productId: 1 },
      }),
    );
    expect(response?.status).toBe(401);
    expect(await t.db.select().from(products)).toHaveLength(1);
    expect(await t.db.select().from(categories)).toHaveLength(1);
    expect(await t.db.select().from(variants)).toHaveLength(1);
    expect(await t.db.select().from(priceRecords)).toHaveLength(1);
  });
});
