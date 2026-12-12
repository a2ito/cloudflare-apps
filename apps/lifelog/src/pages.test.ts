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
  createEntry,
  getEntry,
  listEntries,
  upsertUser,
} from "@/db/queries";
import { MAX_PHOTOS_PER_ENTRY } from "@/lib/photo-limits";
import { fakeContext, photoForm, testUser } from "@/test/context";
import { createTestEnv, fakeImage, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: () => Promise.resolve(t.env) }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const newEntry = await import("@/pages/entries/new.server");
const detail = await import("@/pages/entries/[id].server");
const edit = await import("@/pages/entries/[id]/edit.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** loader の戻り値（オブジェクト）を取り出す */
const load = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await run(handler, c)) as unknown as Record<string, unknown>;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す。バリデータ付きは 204 を返す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
  await upsertUser(t.db, {
    email: testUser.email,
    name: testUser.name,
    image: null,
  });
});

async function bucketKeys(): Promise<string[]> {
  return (await t.bucket.list()).objects.map((o) => o.key);
}

async function allEntries(userId = 1) {
  return (await listEntries(t.db, userId, { limit: 100 })).entries;
}

async function otherUserId(): Promise<number> {
  return (
    await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    })
  ).id;
}

const valid = { happenedAt: "2026-09-25T12:30", body: "公園を散歩した" };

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

describe("保存（/entries/new）", () => {
  const save = (form: FormData | Record<string, unknown>) =>
    run(
      newEntry.action,
      form instanceof FormData
        ? fakeContext({ user: testUser, form })
        : fakeContext({ user: testUser, body: form }),
    );

  it("日記を保存して詳細画面へ進める", async () => {
    const response = await save(valid);
    const [entry] = await allEntries();
    expect(entry).toMatchObject({ userId: 1, ...valid });
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe(`/entries/${entry.id}`);
  });

  it("ブラウザが秒まで送ってきても分単位で保存する", async () => {
    await save({ ...valid, happenedAt: "2026-09-25T12:30:15" });
    expect((await allEntries())[0].happenedAt).toBe("2026-09-25T12:30");
  });

  it("写真を R2 に置き、キーを日記に紐づける（multipart）", async () => {
    const response = await save(
      photoForm(valid, [
        fakeImage("image/jpeg"),
        fakeImage("image/png", 2048, "b.png"),
      ]),
    );
    expect(response?.status).toBe(302);

    const [entry] = await allEntries();
    expect(entry.photos.map((p) => p.contentType)).toEqual([
      "image/jpeg",
      "image/png",
    ]);
    expect((await bucketKeys()).sort()).toEqual(
      entry.photos.map((p) => p.key).sort(),
    );
    expect(entry.photos[0].key).toMatch(
      new RegExp(`^entries/${entry.id}/[0-9a-f-]{36}\\.jpg$`),
    );
  });

  it("写真が 1 枚だけでも保存できる", async () => {
    await save(photoForm(valid, [fakeImage()]));
    expect((await allEntries())[0].photos).toHaveLength(1);
  });

  it("写真だけの日記も書ける", async () => {
    const response = await save(
      photoForm({ ...valid, body: "" }, [fakeImage()]),
    );
    expect(response?.status).toBe(302);
    expect(await allEntries()).toHaveLength(1);
  });

  it("中身の空のファイルは写真として扱わない", async () => {
    await save(
      photoForm(valid, [
        new File([], "", { type: "application/octet-stream" }),
      ]),
    );
    expect((await allEntries())[0].photos).toHaveLength(0);
  });

  it.each([
    [{ body: "   " }, "本文か写真のどちらかを入れてください"],
    [{ happenedAt: "2026-02-30T12:00" }, "日時の形式が不正です"],
    [{ happenedAt: "" }, "日時の形式が不正です"],
    [{ body: "あ".repeat(10_001) }, "本文は 10,000 文字までです"],
  ])(
    "不正な入力 %o は保存せず、画面に出すメッセージを 422 で返す",
    async (override, message) => {
      const response = await save({ ...valid, ...override });
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe(message);
      expect(await allEntries()).toHaveLength(0);
    },
  );

  it("写真が駄目なら本文も保存しない（送り直しで 2 件にならないように）", async () => {
    const response = await save(
      photoForm(valid, [fakeImage("application/pdf", 1024, "a.pdf")]),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "対応していない画像形式です: application/pdf",
    );
    expect(await allEntries()).toHaveLength(0);
    expect(await bucketKeys()).toHaveLength(0);
  });

  it("未ログインなら 401 で、保存しない", async () => {
    const response = await run(
      newEntry.action,
      fakeContext({ user: null, body: valid }),
    );
    expect(response?.status).toBe(401);
    expect(await allEntries()).toHaveLength(0);
  });
});

describe("保存（/entries/[id]/edit）", () => {
  const save = (
    id: string,
    form: FormData | Record<string, unknown>,
    user: typeof testUser | null = testUser,
  ) =>
    run(
      edit.action,
      form instanceof FormData
        ? fakeContext({ user, form, params: { id } })
        : fakeContext({ user, body: form, params: { id } }),
    );

  it("既存の日記を書き換え、写真は足していく", async () => {
    const entry = await createEntry(t.db, 1, valid);
    await addPhotos(t.db, entry.id, [
      { key: `entries/${entry.id}/old.jpg`, contentType: "image/jpeg" },
    ]);

    const response = await save(
      String(entry.id),
      photoForm({ happenedAt: "2026-09-25T20:00", body: "夜に追記" }, [
        fakeImage(),
      ]),
    );
    expect(response?.headers.get("location")).toBe(`/entries/${entry.id}`);

    const updated = await getEntry(t.db, 1, entry.id);
    expect(updated).toMatchObject({
      happenedAt: "2026-09-25T20:00",
      body: "夜に追記",
    });
    expect(updated?.photos).toHaveLength(2);
    expect(updated?.updatedAt).not.toBe(entry.updatedAt);
  });

  it("すでに付いている写真と合わせて上限を超えるなら断る", async () => {
    const entry = await createEntry(t.db, 1, valid);
    await addPhotos(
      t.db,
      entry.id,
      Array.from({ length: MAX_PHOTOS_PER_ENTRY }, (_, i) => ({
        key: `entries/${entry.id}/${i}.jpg`,
        contentType: "image/jpeg",
      })),
    );
    const response = await save(
      String(entry.id),
      photoForm(valid, [fakeImage()]),
    );
    expect(response?.status).toBe(422);
    expect((await getEntry(t.db, 1, entry.id))?.photos).toHaveLength(
      MAX_PHOTOS_PER_ENTRY,
    );
  });

  it("他人の日記は書き換えない", async () => {
    const other = await otherUserId();
    const entry = await createEntry(t.db, other, valid);
    const response = await save(String(entry.id), {
      ...valid,
      body: "乗っ取り",
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("日記が見つかりません");
    expect((await getEntry(t.db, other, entry.id))?.body).toBe(valid.body);
  });

  it("ID が不正なら 400", async () => {
    expect((await save("abc", valid))?.status).toBe(400);
  });

  it("未ログインなら 401 で、書き換えない", async () => {
    const entry = await createEntry(t.db, 1, valid);
    const response = await save(
      String(entry.id),
      { ...valid, body: "x" },
      null,
    );
    expect(response?.status).toBe(401);
    expect((await getEntry(t.db, 1, entry.id))?.body).toBe(valid.body);
  });
});

describe("日記の削除（/entries/[id]?deleteEntry）", () => {
  const remove = (id: string, user: typeof testUser | null = testUser) =>
    run(detail.actions.deleteEntry, fakeContext({ user, params: { id } }));

  it("日記と、R2 に置いた写真の実体を消して一覧へ戻す", async () => {
    await run(
      newEntry.action,
      fakeContext({ user: testUser, form: photoForm(valid, [fakeImage()]) }),
    );
    const [entry] = await allEntries();
    expect(await bucketKeys()).toHaveLength(1);

    const response = await remove(String(entry.id));
    expect(response?.headers.get("location")).toBe("/");
    expect(await allEntries()).toHaveLength(0);
    expect(await bucketKeys()).toHaveLength(0);
  });

  it("他人の日記は消さない", async () => {
    const other = await otherUserId();
    const entry = await createEntry(t.db, other, valid);
    await remove(String(entry.id));
    expect(await getEntry(t.db, other, entry.id)).not.toBeNull();
  });

  it("ID が不正なら 400", async () => {
    expect((await remove("abc"))?.status).toBe(400);
  });

  it("未ログインなら 401 で、消さない", async () => {
    const entry = await createEntry(t.db, 1, valid);
    expect((await remove(String(entry.id), null))?.status).toBe(401);
    expect(await getEntry(t.db, 1, entry.id)).not.toBeNull();
  });
});

describe("写真の削除（/entries/[id]?deletePhoto）", () => {
  const removePhoto = (
    body: unknown,
    user: typeof testUser | null = testUser,
    contentType?: string,
  ) =>
    run(
      detail.actions.deletePhoto,
      fakeContext({ user, params: { id: "1" }, body, contentType }),
    );

  it("写真を 1 枚だけ消す（行と R2 の実体）", async () => {
    await run(
      newEntry.action,
      fakeContext({
        user: testUser,
        form: photoForm(valid, [fakeImage(), fakeImage()]),
      }),
    );
    const [entry] = await allEntries();
    const [first, second] = entry.photos;

    expect(succeeded(await removePhoto({ id: first.id }))).toBe(true);
    expect(
      (await getEntry(t.db, 1, entry.id))?.photos.map((p) => p.id),
    ).toEqual([second.id]);
    expect(await bucketKeys()).toEqual([second.key]);
  });

  it("他人の写真は消さない", async () => {
    const other = await otherUserId();
    const entry = await createEntry(t.db, other, valid);
    const key = `entries/${entry.id}/theirs.jpg`;
    await t.bucket.put(key, new Uint8Array(8));
    await addPhotos(t.db, entry.id, [{ key, contentType: "image/jpeg" }]);
    const [photo] = (await getEntry(t.db, other, entry.id))?.photos ?? [];

    await removePhoto({ id: photo.id });
    expect((await getEntry(t.db, other, entry.id))?.photos).toHaveLength(1);
    expect(await bucketKeys()).toEqual([key]);
  });

  it.each([{ id: "abc" }, { id: 0 }, {}])(
    "不正な ID %o は 400",
    async (body) => {
      expect((await removePhoto(body))?.status).toBe(400);
    },
  );

  it("本文が JSON でなければ 415", async () => {
    expect((await removePhoto("id=1", testUser, "text/plain"))?.status).toBe(
      415,
    );
  });

  it("未ログインなら 401", async () => {
    expect((await removePhoto({ id: 1 }, null))?.status).toBe(401);
  });
});

describe("一覧の loader", () => {
  it("持ち主の日記を新しい順に返し、続きがあればカーソルを返す", async () => {
    const other = await otherUserId();
    await createEntry(t.db, other, {
      happenedAt: "2026-09-25T12:00",
      body: "他人",
    });
    for (let i = 0; i < 31; i += 1)
      await createEntry(t.db, 1, {
        happenedAt: `2026-09-25T${String(i % 24).padStart(2, "0")}:${String(i).padStart(2, "0")}`,
        body: `日記 ${i}`,
      });

    const first = (await load(
      home.loader,
      fakeContext({ user: testUser }),
    )) as {
      entries: { body: string }[];
      next: string | null;
      hasCursor: boolean;
    };
    expect(first.entries).toHaveLength(30);
    expect(first.entries.some((e) => e.body === "他人")).toBe(false);
    expect(first.next).not.toBeNull();
    expect(first.hasCursor).toBe(false);

    const second = (await load(
      home.loader,
      fakeContext({ user: testUser, query: { before: first.next ?? "" } }),
    )) as { entries: unknown[]; next: string | null; hasCursor: boolean };
    expect(second.entries).toHaveLength(1);
    expect(second.next).toBeNull();
    expect(second.hasCursor).toBe(true);
  });

  it("未ログインなら /login へ", async () => {
    const response = await run(home.loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("loader の戻り値に持ち主の id を入れない", () => {
  it("一覧・詳細・編集のどこにも userId が無い（入れ子も含む）", async () => {
    const entry = await createEntry(t.db, 1, valid);
    await addPhotos(t.db, entry.id, [
      { key: `entries/${entry.id}/a.jpg`, contentType: "image/jpeg" },
    ]);

    const results = {
      home: await load(home.loader, fakeContext({ user: testUser })),
      detail: await load(
        detail.loader,
        fakeContext({ user: testUser, params: { id: String(entry.id) } }),
      ),
      edit: await load(
        edit.loader,
        fakeContext({ user: testUser, params: { id: String(entry.id) } }),
      ),
      newEntry: await load(newEntry.loader, fakeContext({ user: testUser })),
    };
    for (const [name, result] of Object.entries(results)) {
      const keys = collectKeys(result);
      expect(keys.has("userId"), `${name} に userId がある`).toBe(false);
      expect(keys.has("user_id"), `${name} に user_id がある`).toBe(false);
      // 写真の R2 キーそのものや、日記の持ち主を辿れる列も載せない
      expect(keys.has("key"), `${name} に key がある`).toBe(false);
      expect(keys.has("entryId"), `${name} に entryId がある`).toBe(false);
    }
  });
});

describe("詳細・編集の loader", () => {
  const params = (id: number | string) => ({ id: String(id) });

  it("自分の日記と、写真の配信 URL・ダウンロード名を返す", async () => {
    const entry = await createEntry(t.db, 1, valid);
    await addPhotos(t.db, entry.id, [
      { key: `entries/${entry.id}/a.jpg`, contentType: "image/jpeg" },
    ]);
    const result = (await load(
      detail.loader,
      fakeContext({ user: testUser, params: params(entry.id) }),
    )) as { entry: { photos: unknown[] } };
    expect(result.entry).toMatchObject({
      id: entry.id,
      body: valid.body,
      photos: [
        {
          src: `/api/photos/entries/${entry.id}/a.jpg`,
          downloadName: "2026-09-25-1230-1.jpg",
        },
      ],
    });
  });

  it.each(["detail", "edit"] as const)(
    "%s: 他人の日記と不正な ID は 404",
    async (page) => {
      const other = await otherUserId();
      const entry = await createEntry(t.db, other, valid);
      const loader = page === "detail" ? detail.loader : edit.loader;
      for (const id of [String(entry.id), "abc", "0", "99999"]) {
        const response = await run(
          loader,
          fakeContext({ user: testUser, params: { id } }),
        );
        expect(response?.status, id).toBe(404);
      }
    },
  );

  it.each(["detail", "edit"] as const)(
    "%s: 未ログインなら /login へ",
    async (page) => {
      const loader = page === "detail" ? detail.loader : edit.loader;
      const response = await run(
        loader,
        fakeContext({ user: null, params: params(1) }),
      );
      expect(response?.headers.get("location")).toBe("/login");
    },
  );
});
