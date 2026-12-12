import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  addPhotos,
  createComment,
  createEntry,
  createTrip,
  getEntry,
  getTrip,
  listComments,
  upsertUser,
} from "@/db/queries";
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
const login = await import("@/pages/login.server");
const newTrip = await import("@/pages/trips/new.server");
const tripPage = await import("@/pages/trips/[id].server");
const editTrip = await import("@/pages/trips/[id]/edit.server");
const newEntry = await import("@/pages/trips/[id]/entries/new.server");
const entryPage = await import("@/pages/trips/[id]/entries/[entryId].server");
const editEntry =
  await import("@/pages/trips/[id]/entries/[entryId]/edit.server");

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

const seedTrip = (
  overrides: Partial<Parameters<typeof createTrip>[1]> = {},
  userId = 1,
) =>
  createTrip(
    t.db,
    {
      name: "台湾旅行",
      startDate: "2026-03-01",
      currencies: [{ code: "TWD", rateToJpy: 4.7 }],
      areas: ["台北", "高雄"],
      ...overrides,
    },
    userId,
  );

const seedEntry = (
  overrides: Partial<Parameters<typeof createEntry>[2]> = {},
  tripId = 1,
  userId = 1,
) =>
  createEntry(
    t.db,
    tripId,
    {
      kind: "food",
      title: "小籠包",
      happenedAt: "2026-03-01T12:30",
      ...overrides,
    },
    userId,
  );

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

/** 持ち主（作成者・記録者・コメントした人）の id を表すキー。ブラウザに渡る値に含めてはいけない */
const OWNER_KEY = /^(user_?id|author_?id|created_?by)$/i;

/** ブラウザに渡る値のどこにも、持ち主の id が無い（入れ子も含む） */
const expectNoOwnerId = (value: unknown, mustContain: string) => {
  const keys = [...collectKeys(value)];
  expect(keys).toContain(mustContain); // 空の戻り値で素通りしていないこと
  expect(keys.filter((k) => OWNER_KEY.test(k))).toEqual([]);
};

async function bucketKeys(): Promise<string[]> {
  return (await t.bucket.list()).objects.map((o) => o.key);
}

describe("一覧（/）", () => {
  it("旅行を新しい順に、記録の件数と金額つきで返す", async () => {
    await seedTrip({ name: "古い旅行", startDate: "2025-01-01" });
    await seedTrip({ name: "新しい旅行", startDate: "2026-09-01" });
    await seedEntry({ amountMinor: 20000, amountCurrency: "TWD" }, 1);

    const result = await load(home.loader, fakeContext({ user: testUser }));
    expect(
      (result.trips as { name: string }[]).map((trip) => trip.name),
    ).toEqual(["新しい旅行", "古い旅行"]);
    expect((result.trips as unknown[])[1]).toMatchObject({
      id: 1,
      entryCount: 1,
      amounts: [{ minor: 20000, currency: "TWD" }],
      currencies: [{ code: "TWD", rateToJpy: 4.7 }],
    });
  });

  it("戻り値のどこにも作成者の id を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    await seedTrip();
    const result = await run(home.loader, fakeContext({ user: testUser }));
    expectNoOwnerId(result, "entryCount");
  });

  it("未ログインなら /login へ送り、旅行は渡さない", async () => {
    await seedTrip();
    const response = await run(home.loader, fakeContext({ user: null }));
    expect(response).toBeInstanceOf(Response);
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

describe("旅行をつくる（/trips/new）", () => {
  const body = {
    name: "台湾旅行",
    startDate: "2026-03-01",
    endDate: "2026-03-05",
    note: "",
    currencies: [{ code: "TWD", rate: "4.7" }],
    areas: ["台北"],
  };
  const save = (form: Record<string, unknown>, user = testUser) =>
    run(newTrip.action, fakeContext({ user, body: form }));

  it("旅行を保存して旅行ページへ進める。作成者は自分", async () => {
    const response = await save(body);
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/trips/1");
    expect(await getTrip(t.db, 1)).toMatchObject({
      name: "台湾旅行",
      createdBy: 1,
    });
  });

  it("入力の誤りは保存せず、画面に出すメッセージを 422 で返す", async () => {
    const response = await save({ ...body, name: "  " });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain("旅行名を入力してください");
    expect(await getTrip(t.db, 1)).toBeNull();
  });

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await run(
      newTrip.action,
      fakeContext({ user: null, body }),
    );
    expect(response?.status).toBe(401);
    expect(await getTrip(t.db, 1)).toBeNull();
  });

  it("未ログインなら /login へ送る", async () => {
    const response = await run(newTrip.loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("旅行ページ（/trips/[id]）", () => {
  const view = (
    id: string,
    query: Record<string, string> = {},
    user: typeof testUser | null = testUser,
  ) => run(tripPage.loader, fakeContext({ user, params: { id }, query }));

  const titles = (result: unknown) =>
    (result as { entries: { title: string }[] }).entries.map((e) => e.title);

  it("旅行と記録を、日時の新しい順に返す", async () => {
    await seedTrip();
    await seedEntry({ title: "朝食", happenedAt: "2026-03-01T08:00" });
    await seedEntry({ title: "夕食", happenedAt: "2026-03-01T19:00" });

    const result = await view("1");
    expect(result).toMatchObject({
      trip: {
        name: "台湾旅行",
        areas: [{ name: "台北" }, { name: "高雄" }],
        currencies: [{ code: "TWD" }],
      },
      kind: null,
      minRating: null,
      areaId: null,
    });
    expect(titles(result)).toEqual(["夕食", "朝食"]);
  });

  it("種別・評価・エリアの絞り込みを URL から読み、画面にも返す", async () => {
    await seedTrip();
    await seedEntry({ title: "良い食事", rating: 5, areaId: 1 });
    await seedEntry({ title: "普通の食事", rating: 2, areaId: 1 });
    await seedEntry({ title: "別のエリア", rating: 5, areaId: 2 });
    await seedEntry({
      title: "買い物",
      kind: "shopping",
      rating: 5,
      areaId: 1,
    });

    const result = await view("1", {
      kind: "food",
      rating: "4",
      area: "1",
    });
    expect(result).toMatchObject({ kind: "food", minRating: 4, areaId: 1 });
    expect(titles(result)).toEqual(["良い食事"]);
  });

  it("知らない種別・範囲外の評価・他の旅行のエリアは、絞り込まない", async () => {
    await seedTrip();
    await seedTrip({ name: "別の旅行", areas: ["別の街"] });
    await seedEntry({ title: "食事", rating: 1 });

    const result = await view("1", { kind: "drink", rating: "9", area: "3" });
    expect(result).toMatchObject({ kind: null, minRating: null, areaId: null });
    expect(titles(result)).toEqual(["食事"]);
  });

  it("カードの写真は、並び順の先頭の写真の URL。基底 URL があればそちらを指す", async () => {
    await seedTrip();
    const entry = await seedEntry();
    await addPhotos(t.db, entry.id, [
      { key: "trips/1/a.jpg", contentType: "image/jpeg" },
    ]);
    await seedEntry({ title: "写真なし", happenedAt: "2026-03-02T12:00" });

    const covers = async () =>
      (
        (await view("1")) as unknown as {
          entries: { title: string; coverSrc: string | null }[];
        }
      ).entries.map((e) => [e.title, e.coverSrc]);
    expect(await covers()).toEqual([
      ["写真なし", null],
      ["小籠包", "/api/photos/trips/1/a.jpg"],
    ]);

    mocks.photoBase = "https://photos.example.com/";
    expect(await covers()).toEqual([
      ["写真なし", null],
      ["小籠包", "https://photos.example.com/trips/1/a.jpg"],
    ]);
  });

  it("戻り値のどこにも作成者・記録者の id を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    await seedTrip();
    await seedEntry();
    expectNoOwnerId(await view("1"), "commentCount");
  });

  it.each(["abc", "0", "1.5", "999"])("ID が %s なら 404", async (id) => {
    const response = await view(id);
    expect(response?.status).toBe(404);
  });

  it("未ログインなら /login へ送る", async () => {
    await seedTrip();
    const response = await view("1", {}, null);
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("旅行を直す（/trips/[id]/edit）", () => {
  const body = {
    name: "台湾旅行（改）",
    startDate: "",
    endDate: "",
    note: "",
    currencies: [],
    areas: [],
  };
  const params = (id: string) => ({ id });

  it("フォームの初期値に使う旅行を返す。作成者の id は含めない", async () => {
    await seedTrip();
    const result = await run(
      editTrip.loader,
      fakeContext({ user: testUser, params: params("1") }),
    );
    expect(result).toMatchObject({ trip: { name: "台湾旅行" } });
    expectNoOwnerId(result, "currencies");
  });

  it("無い旅行・不正な ID は 404", async () => {
    for (const id of ["999", "abc"]) {
      const response = await run(
        editTrip.loader,
        fakeContext({ user: testUser, params: params(id) }),
      );
      expect(response?.status).toBe(404);
    }
  });

  it("保存して旅行ページへ進める。通貨とエリアは入れ替わる", async () => {
    await seedTrip();
    const response = await run(
      editTrip.actions.save,
      fakeContext({ user: testUser, params: params("1"), body }),
    );
    expect(response?.headers.get("location")).toBe("/trips/1");
    const trip = await getTrip(t.db, 1);
    expect(trip).toMatchObject({
      name: "台湾旅行（改）",
      currencies: [],
      areas: [],
    });
  });

  it("無い旅行の更新は 422 でメッセージを返す", async () => {
    const response = await run(
      editTrip.actions.save,
      fakeContext({ user: testUser, params: params("999"), body }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain("旅行が見つかりません");
  });

  it("削除すると、写真の実体ごと消して一覧へ戻す", async () => {
    await seedTrip();
    const entry = await seedEntry();
    await t.bucket.put("trips/1/a.jpg", new Uint8Array([1]));
    await addPhotos(t.db, entry.id, [
      { key: "trips/1/a.jpg", contentType: "image/jpeg" },
    ]);

    const response = await run(
      editTrip.actions.delete,
      fakeContext({ user: testUser, params: params("1"), body: {} }),
    );
    expect(response?.headers.get("location")).toBe("/");
    expect(await getTrip(t.db, 1)).toBeNull();
    expect(await bucketKeys()).toEqual([]);
  });

  it("存在しない旅行の削除は 404", async () => {
    const response = await run(
      editTrip.actions.delete,
      fakeContext({ user: testUser, params: params("999"), body: {} }),
    );
    expect(response?.status).toBe(404);
  });

  it("未ログインなら 401 で、更新も削除もしない", async () => {
    await seedTrip();
    for (const action of [editTrip.actions.save, editTrip.actions.delete]) {
      const response = await run(
        action,
        fakeContext({ user: null, params: params("1"), body }),
      );
      expect(response?.status).toBe(401);
    }
    expect((await getTrip(t.db, 1))?.name).toBe("台湾旅行");
  });
});

describe("記録する（/trips/[id]/entries/new）", () => {
  const valid = {
    kind: "food",
    title: "小籠包",
    areaId: "0",
    place: "",
    mapUrl: "",
    amount: "200",
    amountCurrency: "TWD",
    happenedAt: "2026-03-01T12:30",
    rating: "0",
    note: "",
  };
  const save = (
    form: FormData | Record<string, unknown>,
    user: typeof testUser | null = testUser,
    id = "1",
  ) =>
    run(
      newEntry.action,
      form instanceof FormData
        ? fakeContext({ user, form, params: { id } })
        : fakeContext({ user, body: form, params: { id } }),
    );

  beforeEach(async () => {
    await seedTrip();
  });

  it("旅行と、いま（日本時間の壁時計）を渡す", async () => {
    const result = await load(
      newEntry.loader,
      fakeContext({ user: testUser, params: { id: "1" } }),
    );
    expect(result).toMatchObject({ trip: { id: 1, name: "台湾旅行" } });
    expect(result.nowStr).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("記録を保存して記録の画面へ進める。記録者は自分", async () => {
    const response = await save(valid);
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/trips/1/entries/1");
    expect(await getEntry(t.db, 1)).toMatchObject({
      title: "小籠包",
      amountMinor: 20000,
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

    const entry = await getEntry(t.db, 1);
    expect(entry?.photos.map((p) => p.contentType)).toEqual([
      "image/jpeg",
      "image/png",
    ]);
    expect((await bucketKeys()).sort()).toEqual(
      entry!.photos.map((p) => p.key).sort(),
    );
    expect(entry?.photos[0].key).toMatch(/^trips\/1\/[0-9a-f-]{36}\.jpg$/);
  });

  it("写真が 1 枚だけでも保存できる", async () => {
    await save(photoForm(valid, [fakeImage()]));
    expect((await getEntry(t.db, 1))?.photos).toHaveLength(1);
  });

  it("入力の誤りは保存せず、画面に出すメッセージを 422 で返す", async () => {
    const response = await save({ ...valid, title: "  " });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain("入力してください");
    expect(await getEntry(t.db, 1)).toBeNull();
  });

  it("写真が駄目なら記録も保存しない（送り直しで 2 件にならないように）", async () => {
    const response = await save(
      photoForm(valid, [fakeImage("application/pdf", 1024, "a.pdf")]),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "対応していない画像形式です: application/pdf",
    );
    expect(await getEntry(t.db, 1)).toBeNull();
    expect(await bucketKeys()).toHaveLength(0);
  });

  it("無い旅行・不正な ID には保存しない", async () => {
    expect((await save(valid, testUser, "999"))?.status).toBe(422);
    expect((await save(valid, testUser, "abc"))?.status).toBe(400);
    expect(await getEntry(t.db, 1)).toBeNull();
  });

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await save(valid, null);
    expect(response?.status).toBe(401);
    expect(await getEntry(t.db, 1)).toBeNull();
  });

  it("無い旅行の画面は 404、未ログインなら /login へ送る", async () => {
    const missing = await run(
      newEntry.loader,
      fakeContext({ user: testUser, params: { id: "999" } }),
    );
    expect(missing?.status).toBe(404);
    const anonymous = await run(
      newEntry.loader,
      fakeContext({ user: null, params: { id: "1" } }),
    );
    expect(anonymous?.headers.get("location")).toBe("/login");
  });
});

describe("記録（/trips/[id]/entries/[entryId]）", () => {
  const params = (id = "1", entryId = "1") => ({ id, entryId });
  const view = (
    p: Record<string, string>,
    user: typeof testUser | null = testUser,
  ) => run(entryPage.loader, fakeContext({ user, params: p }));

  beforeEach(async () => {
    await seedTrip();
  });

  it("記録・写真・コメントを返す。写真の URL とダウンロード名はサーバで作る", async () => {
    const entry = await seedEntry();
    await addPhotos(t.db, entry.id, [
      { key: "trips/1/a.jpg", contentType: "image/jpeg" },
    ]);

    const result = (await view(params())) as unknown as {
      entry: Record<string, unknown>;
    };
    expect(result.entry).toMatchObject({
      id: 1,
      tripId: 1,
      title: "小籠包",
      authorName: "Tester",
      photos: [
        { src: "/api/photos/trips/1/a.jpg", downloadName: "小籠包-1.jpg" },
      ],
    });
  });

  it("名前の無い記録者はメールで表示する", async () => {
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    });
    await seedEntry({}, 1, other.id);
    const result = (await view(params())) as unknown as {
      entry: { authorName: string };
    };
    expect(result.entry.authorName).toBe("other@example.com");
  });

  it("コメントは、自分が書いたものだけ isMine になる（書いた人の id は渡さない）", async () => {
    const entry = await seedEntry();
    const other = await upsertUser(t.db, {
      email: "other@example.com",
      name: "Other",
      image: "https://example.com/o.png",
    });
    await createComment(t.db, { entryId: entry.id, body: "自分" }, 1);
    await createComment(t.db, { entryId: entry.id, body: "他人" }, other.id);

    const result = (await view(params())) as unknown as {
      comments: { body: string; isMine: boolean; authorName: string }[];
    };
    expect(result.comments).toMatchObject([
      { body: "自分", isMine: true, authorName: "Tester" },
      {
        body: "他人",
        isMine: false,
        authorName: "Other",
        authorImage: "https://example.com/o.png",
      },
    ]);
  });

  it("戻り値のどこにも記録者・コメントした人の id を含めない（入れ子も含む。ブラウザに渡るため）", async () => {
    const entry = await seedEntry();
    await createComment(t.db, { entryId: entry.id, body: "やあ" }, 1);
    expectNoOwnerId(await view(params()), "isMine");
  });

  it.each([
    ["abc", "1"],
    ["1", "abc"],
    ["1", "999"],
    ["999", "1"],
  ])("旅行 %s・記録 %s なら 404", async (id, entryId) => {
    await seedEntry();
    expect((await view(params(id, entryId)))?.status).toBe(404);
  });

  it("別の旅行の記録は、その旅行のものとして開けない", async () => {
    await seedTrip({ name: "別の旅行" });
    await seedEntry();
    expect((await view(params("2", "1")))?.status).toBe(404);
  });

  it("未ログインなら /login へ送る", async () => {
    await seedEntry();
    const response = await view(params(), null);
    expect(response?.headers.get("location")).toBe("/login");
  });

  describe("アクション", () => {
    const act = (
      handler: unknown,
      body: Record<string, unknown>,
      user: typeof testUser | null = testUser,
    ) => run(handler, fakeContext({ user, params: params(), body }));

    beforeEach(async () => {
      await seedEntry();
    });

    it("コメントを投稿する（204 を返し、Void が loader を読み直す）", async () => {
      const response = await act(entryPage.actions.comment, {
        body: "美味しそう",
        parentId: null,
      });
      expect(response?.status).toBe(204);
      expect((await listComments(t.db, 1)).map((c) => c.body)).toEqual([
        "美味しそう",
      ]);
    });

    it("コメントの誤りは 422 でメッセージを返す", async () => {
      const response = await act(entryPage.actions.comment, {
        body: "  ",
        parentId: null,
      });
      expect(response?.status).toBe(422);
      expect(await response?.text()).toContain("コメントを入力してください");
    });

    it("自分のコメントは消せる。他の人のコメントは 403", async () => {
      const other = await upsertUser(t.db, {
        email: "other@example.com",
        name: "Other",
        image: null,
      });
      await createComment(t.db, { entryId: 1, body: "自分" }, 1);
      await createComment(t.db, { entryId: 1, body: "他人" }, other.id);

      const forbidden = await act(entryPage.actions.deleteComment, {
        commentId: 2,
      });
      expect(forbidden?.status).toBe(403);
      expect(await listComments(t.db, 1)).toHaveLength(2);

      expect(
        (await act(entryPage.actions.deleteComment, { commentId: 1 }))?.status,
      ).toBe(204);
      expect((await listComments(t.db, 1)).map((c) => c.body)).toEqual([
        "他人",
      ]);
    });

    it("写真のサムネイルを差し替え、1 枚だけ消せる", async () => {
      await t.bucket.put("trips/1/a.jpg", new Uint8Array([1]));
      await t.bucket.put("trips/1/b.jpg", new Uint8Array([2]));
      await addPhotos(t.db, 1, [
        { key: "trips/1/a.jpg", contentType: "image/jpeg" },
        { key: "trips/1/b.jpg", contentType: "image/jpeg" },
      ]);

      await act(entryPage.actions.cover, { photoId: 2 });
      expect((await getEntry(t.db, 1))?.photos.map((p) => p.key)).toEqual([
        "trips/1/b.jpg",
        "trips/1/a.jpg",
      ]);

      await act(entryPage.actions.removePhoto, { photoId: 2 });
      expect((await getEntry(t.db, 1))?.photos.map((p) => p.key)).toEqual([
        "trips/1/a.jpg",
      ]);
      expect(await bucketKeys()).toEqual(["trips/1/a.jpg"]);
    });

    it("未ログインなら、どのアクションも 401 で何もしない", async () => {
      await createComment(t.db, { entryId: 1, body: "自分" }, 1);
      await addPhotos(t.db, 1, [
        { key: "trips/1/a.jpg", contentType: "image/jpeg" },
      ]);

      const bodies: [unknown, Record<string, unknown>][] = [
        [entryPage.actions.comment, { body: "x", parentId: null }],
        [entryPage.actions.deleteComment, { commentId: 1 }],
        [entryPage.actions.cover, { photoId: 1 }],
        [entryPage.actions.removePhoto, { photoId: 1 }],
      ];
      for (const [handler, body] of bodies) {
        const response = await act(handler, body, null);
        expect(response?.status).toBe(401);
      }
      expect(await listComments(t.db, 1)).toHaveLength(1);
      expect((await getEntry(t.db, 1))?.photos).toHaveLength(1);
    });
  });
});

describe("記録を直す（/trips/[id]/entries/[entryId]/edit）", () => {
  const params = (id = "1", entryId = "1") => ({ id, entryId });
  const valid = {
    kind: "food",
    title: "小籠包（改）",
    areaId: "0",
    place: "",
    mapUrl: "",
    amount: "",
    amountCurrency: "JPY",
    happenedAt: "2026-03-01T12:30",
    rating: "4",
    note: "",
  };

  beforeEach(async () => {
    await seedTrip();
    await seedEntry();
  });

  it("フォームの初期値に使う旅行と記録を返す。記録者の id は含めない", async () => {
    const result = await run(
      editEntry.loader,
      fakeContext({ user: testUser, params: params() }),
    );
    expect(result).toMatchObject({
      trip: { name: "台湾旅行" },
      entry: { title: "小籠包" },
    });
    expectNoOwnerId(result, "authorName");
  });

  it("無い記録・別の旅行の記録は 404", async () => {
    await seedTrip({ name: "別の旅行" });
    for (const p of [
      params("1", "999"),
      params("2", "1"),
      params("1", "abc"),
    ]) {
      const response = await run(
        editEntry.loader,
        fakeContext({ user: testUser, params: p }),
      );
      expect(response?.status).toBe(404);
    }
  });

  it("保存して記録の画面へ進める。写真は追記される", async () => {
    await t.bucket.put("trips/1/a.jpg", new Uint8Array([1]));
    await addPhotos(t.db, 1, [
      { key: "trips/1/a.jpg", contentType: "image/jpeg" },
    ]);
    const response = await run(
      editEntry.actions.save,
      fakeContext({
        user: testUser,
        params: params(),
        form: photoForm(valid, [fakeImage()]),
      }),
    );
    expect(response?.headers.get("location")).toBe("/trips/1/entries/1");
    const entry = await getEntry(t.db, 1);
    expect(entry).toMatchObject({ title: "小籠包（改）", rating: 4 });
    expect(entry?.photos).toHaveLength(2);
  });

  it("別の旅行の記録 ID では更新できない", async () => {
    await seedTrip({ name: "別の旅行" });
    const response = await run(
      editEntry.actions.save,
      fakeContext({ user: testUser, params: params("2", "1"), body: valid }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("記録が見つかりません");
    expect((await getEntry(t.db, 1))?.title).toBe("小籠包");
  });

  it("削除すると写真の実体ごと消して、旅行ページへ戻す", async () => {
    await t.bucket.put("trips/1/a.jpg", new Uint8Array([1]));
    await addPhotos(t.db, 1, [
      { key: "trips/1/a.jpg", contentType: "image/jpeg" },
    ]);
    const response = await run(
      editEntry.actions.delete,
      fakeContext({ user: testUser, params: params(), body: {} }),
    );
    expect(response?.headers.get("location")).toBe("/trips/1");
    expect(await getEntry(t.db, 1)).toBeNull();
    expect(await bucketKeys()).toEqual([]);
  });

  it("別の旅行の記録 ID での削除は 404 で、何も消さない", async () => {
    await seedTrip({ name: "別の旅行" });
    const response = await run(
      editEntry.actions.delete,
      fakeContext({ user: testUser, params: params("2", "1"), body: {} }),
    );
    expect(response?.status).toBe(404);
    expect(await getEntry(t.db, 1)).not.toBeNull();
  });

  it("未ログインなら 401 で、更新も削除もしない", async () => {
    for (const action of [editEntry.actions.save, editEntry.actions.delete]) {
      const response = await run(
        action,
        fakeContext({ user: null, params: params(), body: valid }),
      );
      expect(response?.status).toBe(401);
    }
    expect((await getEntry(t.db, 1))?.title).toBe("小籠包");
  });
});
