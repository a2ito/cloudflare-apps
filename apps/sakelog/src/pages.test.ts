import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addPhotos, createDrink, getDrink, upsertUser } from "@/db/queries";
import { initialDrinkForm } from "@/lib/drink-form";
import { fakeContext, photoForm, testUser } from "@/test/context";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
const mocks = vi.hoisted(() => ({
  photoBase: undefined as string | undefined,
}));
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/env-string")>(
      "@/lib/env-string",
    );
  return {
    ...actual,
    getEnv: () =>
      Promise.resolve({ ...t.env, PHOTOS_BASE_URL: mocks.photoBase }),
  };
});
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const guide = await import("@/pages/guide.server");
const login = await import("@/pages/login.server");
const newDrink = await import("@/pages/drinks/new.server");
const detail = await import("@/pages/drinks/[id].server");
const edit = await import("@/pages/drinks/[id]/edit.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** loader の戻り値（オブジェクト）を取り出す */
const load = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await run(handler, c)) as unknown as Record<string, unknown>;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  mocks.photoBase = undefined;
  await t.truncate();
  await upsertUser(t.db, {
    email: testUser.email,
    name: testUser.name,
    image: null,
  });
});

const input = (overrides: Partial<Parameters<typeof createDrink>[1]> = {}) => ({
  name: "シャトー・マルゴー",
  category: "wine",
  ingredients: [],
  specifics: {},
  ...overrides,
});

const seed = async (
  overrides: Partial<Parameters<typeof createDrink>[1]> = {},
) => createDrink(t.db, input(overrides), 1);

async function bucketKeys(): Promise<string[]> {
  return (await t.bucket.list()).objects.map((o) => o.key);
}

/** 画面のフォームが送る本文。欄はすべて文字列で揃って届く（足りないと 400 になる） */
const formBody = (fields: Record<string, string>): Record<string, string> => {
  const { photos: _photos, ...base } = initialDrinkForm(undefined, "");
  return { ...base, ...fields };
};

/** 入れ子も含めて、オブジェクトの中のキーを全部集める */
function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) collectKeys(item, keys);
  else if (typeof value === "object" && value !== null)
    for (const [key, child] of Object.entries(value)) {
      keys.add(key);
      collectKeys(child, keys);
    }
  return keys;
}

/** 持ち主（記録者）の id を表すキー。ブラウザに渡る値に含めてはいけない */
const OWNER_KEY = /^(user_?id|author_?id)$/i;

/** ブラウザに渡る値のどこにも、記録者の id が無い（入れ子も含む） */
const expectNoOwnerId = (value: unknown, mustContain: string) => {
  const keys = [...collectKeys(value)];
  expect(keys).toContain(mustContain); // 空の戻り値で素通りしていないこと
  expect(keys.filter((k) => OWNER_KEY.test(k))).toEqual([]);
};

describe("一覧（/）", () => {
  it("記録を飲んだ日の新しい順に返す。未開栓は末尾", async () => {
    await seed({ name: "古い", drunkAt: "2026-01-01" });
    await seed({ name: "未開栓" });
    await seed({ name: "新しい", drunkAt: "2026-09-01" });

    const result = await load(home.loader, fakeContext({ user: testUser }));
    expect((result.drinks as { name: string }[]).map((d) => d.name)).toEqual([
      "新しい",
      "古い",
      "未開栓",
    ]);
  });

  it("絞り込みと並び順を URL から読み、画面にも返す", async () => {
    await seed({ name: "赤ワイン", category: "wine", ratingOverall: 4 });
    await seed({ name: "ビール", category: "beer", ratingOverall: 5 });

    const result = await load(
      home.loader,
      fakeContext({
        user: testUser,
        query: {
          category: "wine",
          q: " 赤 ",
          minRating: "4",
          sort: "rating",
          ingredient: "",
        },
      }),
    );
    expect(result).toMatchObject({
      q: "赤",
      category: "wine",
      ingredient: null,
      minRating: 4,
      sort: "rating",
      hasFilter: true,
    });
    expect((result.drinks as { name: string }[]).map((d) => d.name)).toEqual([
      "赤ワイン",
    ]);
  });

  it("知らない並び順や不正な評価の絞り込みは、既定に倒す", async () => {
    await seed();
    const result = await load(
      home.loader,
      fakeContext({ user: testUser, query: { sort: "x", minRating: "abc" } }),
    );
    expect(result).toMatchObject({
      sort: "recent",
      minRating: null,
      hasFilter: false,
    });
  });

  it("種類ごとの件数と、その種類の材料の候補を返す", async () => {
    await seed({ category: "wine", ingredients: ["メルロー"] });
    await seed({ name: "B", category: "beer", ingredients: ["カスケード"] });

    const result = await load(
      home.loader,
      fakeContext({ user: testUser, query: { category: "wine" } }),
    );
    expect(result.counts).toEqual({ wine: 1, beer: 1 });
    expect(result.ingredientNames).toEqual(["メルロー"]);
  });

  it("カードの写真は、並び順の先頭の写真の URL。基底 URL があればそちらを指す", async () => {
    const drink = await seed();
    await addPhotos(t.db, drink.id, [
      { key: `drinks/${drink.id}/a.jpg`, contentType: "image/jpeg" },
    ]);
    await seed({ name: "写真なし" });

    const cards = async () =>
      (
        (await load(home.loader, fakeContext({ user: testUser }))) as {
          drinks: { name: string; coverSrc: string | null }[];
        }
      ).drinks;
    expect(await cards()).toMatchObject([
      { name: "写真なし", coverSrc: null },
      {
        name: "シャトー・マルゴー",
        coverSrc: `/api/photos/drinks/${drink.id}/a.jpg`,
      },
    ]);

    mocks.photoBase = "https://photos.example.com/";
    expect((await cards()).map((c) => c.coverSrc)).toEqual([
      null,
      `https://photos.example.com/drinks/${drink.id}/a.jpg`,
    ]);
  });

  it("戻り値のどこにも記録者の id を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    await seed({ ingredients: ["メルロー"] });
    const result = await run(home.loader, fakeContext({ user: testUser }));
    expectNoOwnerId(result, "ingredientNames");
  });

  it("未ログインなら /login へ送り、記録は渡さない", async () => {
    await seed();
    const response = await run(home.loader, fakeContext({ user: null }));
    expect(response).toBeInstanceOf(Response);
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("ガイド（/guide）", () => {
  it("種類ごとの記録の件数を返す", async () => {
    await seed({ category: "sake" });
    await seed({ name: "B", category: "sake" });
    const result = await load(guide.loader, fakeContext({ user: testUser }));
    expect(result).toEqual({ counts: { sake: 2 } });
  });

  it("未ログインなら /login へ送る", async () => {
    const response = await run(guide.loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("ログイン（/login）", () => {
  it("better-auth が付けて戻すエラーコードを文言にする", async () => {
    const result = await load(
      login.loader,
      fakeContext({ user: null, query: { error: "unable_to_create_user" } }),
    );
    expect(result.message).toBe(
      "このアカウントにはログインが許可されていません",
    );
  });

  it("ログイン済みなら一覧へ送る", async () => {
    const response = await run(login.loader, fakeContext({ user: testUser }));
    expect(response?.headers.get("location")).toBe("/");
  });
});

describe("記録する（/drinks/new）", () => {
  const valid = formBody({ name: "シャトー・マルゴー", category: "wine" });
  const save = (form: FormData | Record<string, unknown>, user = testUser) =>
    run(
      newDrink.action,
      form instanceof FormData
        ? fakeContext({ user, form })
        : fakeContext({ user, body: form }),
    );

  it("今日（日本時間）の日付を渡す", async () => {
    const result = await load(newDrink.loader, fakeContext({ user: testUser }));
    expect(result.todayStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("記録を保存して詳細画面へ進める。記録者は自分", async () => {
    const response = await save(valid);
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/drinks/1");
    expect(await getDrink(t.db, 1)).toMatchObject({
      name: "シャトー・マルゴー",
      authorId: 1,
    });
  });

  it("写真を R2 に置き、キーを記録に紐づける（multipart）", async () => {
    const response = await save(
      photoForm(valid, [
        fakeImage("image/jpeg"),
        fakeImage("image/png", 2048, "b.png"),
      ]),
    );
    expect(response?.status).toBe(302);

    const drink = await getDrink(t.db, 1);
    expect(drink?.photos.map((p) => p.contentType)).toEqual([
      "image/jpeg",
      "image/png",
    ]);
    expect((await bucketKeys()).sort()).toEqual(
      drink!.photos.map((p) => p.key).sort(),
    );
    expect(drink?.photos[0].key).toMatch(/^drinks\/1\/[0-9a-f-]{36}\.jpg$/);
  });

  it("写真が 1 枚だけでも保存できる", async () => {
    await save(photoForm(valid, [fakeImage()]));
    expect((await getDrink(t.db, 1))?.photos).toHaveLength(1);
  });

  it("入力の誤りは保存せず、画面に出すメッセージを 422 で返す", async () => {
    const response = await save({ ...valid, name: "  " });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain("銘柄を入力してください");
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  it("写真が駄目なら記録も保存しない（送り直しで 2 件にならないように）", async () => {
    const response = await save(
      photoForm(valid, [fakeImage("application/pdf", 1024, "a.pdf")]),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "対応していない画像形式です: application/pdf",
    );
    expect(await getDrink(t.db, 1)).toBeNull();
    expect(await bucketKeys()).toHaveLength(0);
  });

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await run(
      newDrink.action,
      fakeContext({ user: null, body: valid }),
    );
    expect(response?.status).toBe(401);
    expect(await getDrink(t.db, 1)).toBeNull();
  });

  it("未ログインなら /login へ送る", async () => {
    const response = await run(newDrink.loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("詳細（/drinks/[id]）", () => {
  const view = (id: string, user: typeof testUser | null = testUser) =>
    run(detail.loader, fakeContext({ user, params: { id } }));

  it("記録・材料・写真を返す。写真の URL とダウンロード名はサーバで作る", async () => {
    const drink = await seed({ ingredients: ["メルロー", "シラー"] });
    await addPhotos(t.db, drink.id, [
      { key: `drinks/${drink.id}/a.jpg`, contentType: "image/jpeg" },
    ]);

    const result = (await view(String(drink.id))) as unknown as {
      drink: Record<string, unknown>;
    };
    expect(result.drink).toMatchObject({
      id: drink.id,
      name: "シャトー・マルゴー",
      authorName: "Tester",
      ingredients: [{ name: "メルロー" }, { name: "シラー" }],
      photos: [
        {
          src: `/api/photos/drinks/${drink.id}/a.jpg`,
          downloadName: "シャトー・マルゴー-1.jpg",
        },
      ],
    });
  });

  it("名前の無い記録者はメールで表示する", async () => {
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    });
    const drink = await createDrink(t.db, input(), other.id);
    const result = (await view(String(drink.id))) as unknown as {
      drink: { authorName: string };
    };
    expect(result.drink.authorName).toBe("other@example.com");
  });

  it("戻り値のどこにも記録者の id を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    const drink = await seed({ ingredients: ["メルロー"] });
    expectNoOwnerId(await view(String(drink.id)), "authorName");
  });

  it.each(["abc", "0", "1.5", "999"])("ID が %s なら 404", async (id) => {
    const response = await view(id);
    expect(response?.status).toBe(404);
  });

  it("未ログインなら /login へ送る", async () => {
    const drink = await seed();
    const response = await view(String(drink.id), null);
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("記録を直す（/drinks/[id]/edit）", () => {
  const save = (
    id: string,
    body: Record<string, unknown> | FormData,
    user: typeof testUser | null = testUser,
  ) =>
    run(
      edit.action,
      body instanceof FormData
        ? fakeContext({ user, form: body, params: { id } })
        : fakeContext({ user, body, params: { id } }),
    );

  it("フォームの初期値に使う記録と、今日の日付を返す。記録者の id は含めない", async () => {
    const drink = await seed({ ingredients: ["メルロー"] });
    const result = await run(
      edit.loader,
      fakeContext({ user: testUser, params: { id: String(drink.id) } }),
    );
    expect(result).toMatchObject({ drink: { name: "シャトー・マルゴー" } });
    expectNoOwnerId(result, "authorName");
  });

  it("無い記録・不正な ID は 404", async () => {
    for (const id of ["999", "abc"]) {
      const response = await run(
        edit.loader,
        fakeContext({ user: testUser, params: { id } }),
      );
      expect(response?.status).toBe(404);
    }
  });

  it("既存の記録を書き換え、写真は足していく", async () => {
    const drink = await seed({ ingredients: ["メルロー"] });
    await addPhotos(t.db, drink.id, [
      { key: `drinks/${drink.id}/old.jpg`, contentType: "image/jpeg" },
    ]);

    const response = await save(
      String(drink.id),
      photoForm(
        formBody({ name: "別の銘柄", category: "wine", ingredients: "シラー" }),
        [fakeImage()],
      ),
    );
    expect(response?.headers.get("location")).toBe(`/drinks/${drink.id}`);

    const updated = await getDrink(t.db, drink.id);
    expect(updated).toMatchObject({ name: "別の銘柄", authorId: 1 });
    expect(updated?.ingredients.map((i) => i.name)).toEqual(["シラー"]);
    expect(updated?.photos).toHaveLength(2);
  });

  it("無い記録の更新は 422", async () => {
    const response = await save(
      "999",
      formBody({ name: "A", category: "wine" }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("記録が見つかりません");
  });

  it("ID が不正なら 400", async () => {
    expect(
      (await save("abc", formBody({ name: "A", category: "wine" })))?.status,
    ).toBe(400);
  });

  it("未ログインなら 401 で、書き換えない", async () => {
    const drink = await seed();
    const response = await save(
      String(drink.id),
      formBody({ name: "乗っ取り", category: "wine" }),
      null,
    );
    expect(response?.status).toBe(401);
    expect((await getDrink(t.db, drink.id))?.name).toBe("シャトー・マルゴー");
  });
});

describe("削除（/drinks/[id]?delete）", () => {
  const remove = (id: string, user: typeof testUser | null = testUser) =>
    run(detail.actions.delete, fakeContext({ user, params: { id } }));

  it("記録と、R2 に置いた写真の実体を消して一覧へ戻す", async () => {
    await run(
      newDrink.action,
      fakeContext({
        user: testUser,
        form: photoForm(formBody({ name: "A", category: "wine" }), [
          fakeImage(),
        ]),
      }),
    );
    expect(await bucketKeys()).toHaveLength(1);

    const response = await remove("1");
    expect(response?.headers.get("location")).toBe("/");
    expect(await getDrink(t.db, 1)).toBeNull();
    expect(await bucketKeys()).toHaveLength(0);
  });

  it("ID が不正なら 400", async () => {
    expect((await remove("abc"))?.status).toBe(400);
  });

  it("未ログインなら 401 で、消さない", async () => {
    const drink = await seed();
    expect((await remove(String(drink.id), null))?.status).toBe(401);
    expect(await getDrink(t.db, drink.id)).not.toBeNull();
  });
});

describe("写真の操作（/drinks/[id]?cover・?removePhoto）", () => {
  async function seedTwoPhotos() {
    await run(
      newDrink.action,
      fakeContext({
        user: testUser,
        form: photoForm(formBody({ name: "A", category: "wine" }), [
          fakeImage(),
          fakeImage(),
        ]),
      }),
    );
    return (await getDrink(t.db, 1))!.photos;
  }

  const call = (
    action: unknown,
    body: unknown,
    user: typeof testUser | null = testUser,
  ) => run(action, fakeContext({ user, params: { id: "1" }, body }));

  it("サムネにした写真が先頭へ来る", async () => {
    const photos = await seedTwoPhotos();
    await call(detail.actions.cover, { photoId: photos[1].id });
    expect((await getDrink(t.db, 1))?.photos[0].id).toBe(photos[1].id);
  });

  it("写真を 1 枚だけ消す（行と R2 の実体）", async () => {
    const photos = await seedTwoPhotos();
    await call(detail.actions.removePhoto, { photoId: photos[0].id });
    expect((await getDrink(t.db, 1))?.photos.map((p) => p.id)).toEqual([
      photos[1].id,
    ]);
    expect(await bucketKeys()).toEqual([photos[1].key]);
  });

  it("ID が不正なら 400", async () => {
    const response = await call(detail.actions.cover, { photoId: "abc" });
    expect(response?.status).toBe(400);
  });

  it("未ログインなら 401 で、何も変えない", async () => {
    const photos = await seedTwoPhotos();
    const response = await call(
      detail.actions.removePhoto,
      { photoId: photos[0].id },
      null,
    );
    expect(response?.status).toBe(401);
    expect((await getDrink(t.db, 1))?.photos).toHaveLength(2);
  });
});
