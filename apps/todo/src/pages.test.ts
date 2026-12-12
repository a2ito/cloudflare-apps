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
  addComment,
  createTodo,
  getTodo,
  listAttachments,
  listComments,
  upsertUser,
} from "@/db/queries";
import type { TodoInput } from "@/lib/todo-input";
import { fakeContext, multipart, sampleFiles, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => t.env }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const newTodo = await import("@/pages/todos/new.server");
const detail = await import("@/pages/todos/[id].server");
const edit = await import("@/pages/todos/[id]/edit.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す。バリデータ付きは 204 を返す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

let other: { id: number };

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
  other = await upsertUser(t.db, {
    email: "other@example.com",
    name: null,
    image: null,
  });
});

const input = (overrides: Partial<TodoInput> = {}): TodoInput => ({
  title: "レビューする",
  body: "",
  priority: "medium",
  dueOn: null,
  github: null,
  ...overrides,
});

const form = {
  title: "PR をレビューする",
  body: "見るところ https://example.com",
  priority: "high",
  dueOn: "2026-12-24",
  github: "https://github.com/my-org/my-repo/pull/3",
};

/** 入れ子の中も含めて、キー名を全部集める */
const keysOf = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap(keysOf)
    : v !== null && typeof v === "object"
      ? Object.entries(v).flatMap(([k, x]) => [k, ...keysOf(x)])
      : [];

describe("一覧（/）", () => {
  type ListResult = {
    todos: { id: number; title: string }[];
    githubFilters: string[];
    github: string | null;
  };
  const list = async (query: Record<string, string> = {}) =>
    (await run(
      home.loader,
      fakeContext({ user: testUser, query }),
    )) as unknown as ListResult;

  it("自分の未完了の todo だけを、進行中・締切の順に返す", async () => {
    await createTodo(t.db, 1, input({ title: "後" }));
    const doing = await createTodo(t.db, 1, input({ title: "進行中" }));
    await run(
      detail.actions.status,
      fakeContext({
        user: testUser,
        params: { id: String(doing.id) },
        body: { status: "doing" },
      }),
    );
    await createTodo(t.db, 1, input({ title: "近い", dueOn: "2026-12-14" }));
    const done = await createTodo(t.db, 1, input({ title: "完了" }));
    await run(
      detail.actions.status,
      fakeContext({
        user: testUser,
        params: { id: String(done.id) },
        body: { status: "done" },
      }),
    );
    await createTodo(t.db, other.id, input({ title: "他人" }));

    expect((await list()).todos.map((x) => x.title)).toEqual([
      "進行中",
      "近い",
      "後",
    ]);
    expect((await list({ show: "done" })).todos.map((x) => x.title)).toEqual([
      "完了",
    ]);
    expect((await list({ show: "all" })).todos).toHaveLength(4);
  });

  it("GitHub の組織・リポジトリで絞る。組織だけなら配下のリポジトリも含める", async () => {
    await createTodo(
      t.db,
      1,
      input({ title: "A", github: { owner: "o", repo: "a" } }),
    );
    await createTodo(
      t.db,
      1,
      input({ title: "B", github: { owner: "o", repo: "b" } }),
    );
    await createTodo(
      t.db,
      1,
      input({ title: "組織", github: { owner: "o", repo: null } }),
    );
    await createTodo(t.db, 1, input({ title: "なし" }));
    await createTodo(
      t.db,
      other.id,
      input({ title: "他人", github: { owner: "x", repo: null } }),
    );

    const all = await list();
    expect(all.githubFilters).toEqual(["o", "o/a", "o/b"]);
    expect((await list({ gh: "o/a" })).todos.map((x) => x.title)).toEqual([
      "A",
    ]);
    expect((await list({ gh: "o" })).todos).toHaveLength(3);
    // 読めない値は絞り込まない
    expect((await list({ gh: "a b" })).todos).toHaveLength(4);
  });

  it("件数を数える。戻り値に userId や R2 のキーを含めない", async () => {
    const todo = await createTodo(t.db, 1, input());
    await addComment(t.db, 1, todo.id, "a");
    await addComment(t.db, 1, todo.id, "b");
    await run(
      detail.actions.attach,
      fakeContext({
        user: testUser,
        params: { id: String(todo.id) },
        form: multipart({}, [sampleFiles.png()]),
      }),
    );
    const result = await list();
    expect(result.todos[0]).toMatchObject({
      commentCount: 2,
      attachmentCount: 1,
    });
    const keys = keysOf(result);
    expect(keys).toContain("title");
    expect(keys.filter((k) => /^user_?id$|r2_?key/i.test(k))).toEqual([]);
  });

  it("一覧から完了にできる。他人の todo は 404 で変えない", async () => {
    const mine = await createTodo(t.db, 1, input());
    const theirs = await createTodo(t.db, other.id, input());
    expect(
      succeeded(
        await run(
          home.actions.status,
          fakeContext({
            user: testUser,
            body: { id: mine.id, status: "done" },
          }),
        ),
      ),
    ).toBe(true);
    expect((await getTodo(t.db, 1, mine.id))?.completedAt).not.toBeNull();

    const response = await run(
      home.actions.status,
      fakeContext({ user: testUser, body: { id: theirs.id, status: "done" } }),
    );
    expect(response?.status).toBe(404);
    expect((await getTodo(t.db, other.id, theirs.id))?.status).toBe("todo");
  });

  it("未ログインなら /login へ送る", async () => {
    const response = await run(home.loader, fakeContext({ user: null }));
    expect(response?.headers.get("location")).toBe("/login");
  });
});

describe("追加（/todos/new）", () => {
  it("入力を保存して詳細へ進む。GitHub の URL は組織/リポジトリにする", async () => {
    const response = await run(
      newTodo.action,
      fakeContext({ user: testUser, body: form }),
    );
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/todos/1");
    expect(await getTodo(t.db, 1, 1)).toMatchObject({
      userId: 1,
      title: "PR をレビューする",
      priority: "high",
      dueOn: "2026-12-24",
      githubOwner: "my-org",
      githubRepo: "my-repo",
      status: "todo",
    });
  });

  it("添付は R2 に置き、中身から決めた形式と送られた名前を残す", async () => {
    const response = await run(
      newTodo.action,
      fakeContext({
        user: testUser,
        form: multipart(form, [sampleFiles.png(), sampleFiles.pdf()]),
      }),
    );
    expect(response?.status).toBe(302);
    const rows = await listAttachments(t.db, 1, 1);
    expect(rows.map((r) => [r.fileName, r.contentType])).toEqual([
      ["screen.png", "image/png"],
      ["資料.pdf", "application/pdf"],
    ]);
    expect((await t.keys()).sort()).toEqual(rows.map((r) => r.r2Key).sort());
  });

  it("添付の形式が駄目なら、todo も添付も保存しない", async () => {
    const response = await run(
      newTodo.action,
      fakeContext({
        user: testUser,
        form: multipart(form, [sampleFiles.png(), sampleFiles.fakeImage()]),
      }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "evil.png は添付できない形式です（画像か PDF のみ）",
    );
    expect(await getTodo(t.db, 1, 1)).toBeUndefined();
    expect(await t.keys()).toEqual([]);
  });

  it("添付の保存に失敗したら、作った todo と置いた実体を残さない", async () => {
    // Miniflare の R2 は spy が効かないので、env のバインディングごと差し替える。1 件目は置けて、2 件目で落ちる
    const env = t.env as unknown as { ATTACHMENTS_BUCKET: R2Bucket };
    const real = env.ATTACHMENTS_BUCKET;
    let calls = 0;
    env.ATTACHMENTS_BUCKET = {
      put: async (...args: Parameters<R2Bucket["put"]>) => {
        if (++calls === 2) throw new Error("R2 down");
        return real.put(...args);
      },
      delete: (keys: string | string[]) => real.delete(keys),
    } as unknown as R2Bucket;
    try {
      await expect(
        run(
          newTodo.action,
          fakeContext({
            user: testUser,
            form: multipart(form, [sampleFiles.png(), sampleFiles.pdf()]),
          }),
        ),
      ).rejects.toThrow("R2 down");
    } finally {
      env.ATTACHMENTS_BUCKET = real;
    }
    expect(await getTodo(t.db, 1, 1)).toBeUndefined();
    expect(await t.keys()).toEqual([]);
  });

  it("入力の誤りは 422 で、保存しない", async () => {
    const response = await run(
      newTodo.action,
      fakeContext({ user: testUser, body: { ...form, title: " " } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("タイトルを入力してください");
    expect(await getTodo(t.db, 1, 1)).toBeUndefined();
  });

  it("未ログインなら 401", async () => {
    const response = await run(
      newTodo.action,
      fakeContext({ user: null, body: form }),
    );
    expect(response?.status).toBe(401);
  });
});

describe("詳細（/todos/[id]）", () => {
  const ctx = (id: number, body?: unknown, user = testUser) =>
    fakeContext({ user, params: { id: String(id) }, body });

  it("自分の todo とコメント・添付を返す。他人の todo は 404", async () => {
    const mine = await createTodo(
      t.db,
      1,
      input({ github: { owner: "o", repo: "r" } }),
    );
    await addComment(t.db, 1, mine.id, "メモ");
    const result = (await run(detail.loader, ctx(mine.id))) as unknown as {
      todo: { title: string; github: { label: string; url: string } };
      comments: { body: string }[];
    };
    expect(result.todo.github).toEqual({
      label: "o/r",
      url: "https://github.com/o/r",
    });
    expect(result.comments.map((c) => c.body)).toEqual(["メモ"]);
    expect(keysOf(result).filter((k) => /^user_?id$|r2_?key/i.test(k))).toEqual(
      [],
    );

    const theirs = await createTodo(t.db, other.id, input());
    expect((await run(detail.loader, ctx(theirs.id)))?.status).toBe(404);
    expect((await run(detail.loader, ctx(Number.NaN)))?.status).toBe(404);
  });

  it("状態を変える。完了時刻は完了の間だけ持つ", async () => {
    const todo = await createTodo(t.db, 1, input());
    await run(detail.actions.status, ctx(todo.id, { status: "done" }));
    const completedAt = (await getTodo(t.db, 1, todo.id))?.completedAt;
    expect(completedAt).not.toBeNull();
    // 完了のまま押し直しても完了時刻は動かない
    await run(detail.actions.status, ctx(todo.id, { status: "done" }));
    expect((await getTodo(t.db, 1, todo.id))?.completedAt).toBe(completedAt);
    await run(detail.actions.status, ctx(todo.id, { status: "doing" }));
    expect(await getTodo(t.db, 1, todo.id)).toMatchObject({
      status: "doing",
      completedAt: null,
    });

    expect(
      (await run(detail.actions.status, ctx(todo.id, { status: "x" })))?.status,
    ).toBe(400);
  });

  it("コメントを書いて消す。他人の todo には書けず、他人のコメントは消せない", async () => {
    const mine = await createTodo(t.db, 1, input());
    expect(
      succeeded(
        await run(detail.actions.comment, ctx(mine.id, { body: " 進めた " })),
      ),
    ).toBe(true);
    const [comment] = await listComments(t.db, 1, mine.id);
    expect(comment?.body).toBe("進めた");
    expect(
      (await run(detail.actions.comment, ctx(mine.id, { body: " " })))?.status,
    ).toBe(422);

    const theirs = await createTodo(t.db, other.id, input());
    await addComment(t.db, other.id, theirs.id, "他人のメモ");
    const [theirComment] = await listComments(t.db, other.id, theirs.id);
    expect(
      (await run(detail.actions.comment, ctx(theirs.id, { body: "x" })))
        ?.status,
    ).toBe(404);
    // 自分の todo の URL から他人のコメントの ID を送っても消えない
    expect(
      (
        await run(
          detail.actions.deleteComment,
          ctx(mine.id, { id: theirComment!.id }),
        )
      )?.status,
    ).toBe(404);
    expect(
      (
        await run(
          detail.actions.deleteComment,
          ctx(theirs.id, { id: theirComment!.id }),
        )
      )?.status,
    ).toBe(404);
    expect(await listComments(t.db, other.id, theirs.id)).toHaveLength(1);

    expect(
      succeeded(
        await run(
          detail.actions.deleteComment,
          ctx(mine.id, { id: comment!.id }),
        ),
      ),
    ).toBe(true);
    expect(await listComments(t.db, 1, mine.id)).toHaveLength(0);
  });

  it("添付を足して消す。消すと R2 の実体も消える", async () => {
    const todo = await createTodo(t.db, 1, input());
    const attach = await run(
      detail.actions.attach,
      fakeContext({
        user: testUser,
        params: { id: String(todo.id) },
        form: multipart({}, [sampleFiles.pdf()]),
      }),
    );
    expect(succeeded(attach)).toBe(true);
    const [row] = await listAttachments(t.db, 1, todo.id);
    expect(await t.keys()).toEqual([row!.r2Key]);

    expect(
      succeeded(
        await run(
          detail.actions.deleteAttachment,
          ctx(todo.id, { id: row!.id }),
        ),
      ),
    ).toBe(true);
    expect(await listAttachments(t.db, 1, todo.id)).toHaveLength(0);
    expect(await t.keys()).toEqual([]);
  });

  it("他人の todo には添付できない", async () => {
    const theirs = await createTodo(t.db, other.id, input());
    const response = await run(
      detail.actions.attach,
      fakeContext({
        user: testUser,
        params: { id: String(theirs.id) },
        form: multipart({}, [sampleFiles.png()]),
      }),
    );
    expect(response?.status).toBe(404);
    expect(await t.keys()).toEqual([]);
  });

  it("ファイルが無ければ 422", async () => {
    const todo = await createTodo(t.db, 1, input());
    const response = await run(
      detail.actions.attach,
      fakeContext({
        user: testUser,
        params: { id: String(todo.id) },
        form: multipart({}),
      }),
    );
    expect(response?.status).toBe(422);
  });

  it("todo を消すと、コメント・添付の行と R2 の実体も消えて一覧へ戻る", async () => {
    const todo = await createTodo(t.db, 1, input());
    await addComment(t.db, 1, todo.id, "x");
    await run(
      detail.actions.attach,
      fakeContext({
        user: testUser,
        params: { id: String(todo.id) },
        form: multipart({}, [sampleFiles.png()]),
      }),
    );
    const response = await run(detail.actions.delete, ctx(todo.id));
    expect(response?.headers.get("location")).toBe("/");
    expect(await getTodo(t.db, 1, todo.id)).toBeUndefined();
    const rows = await t.d1
      .prepare(
        "SELECT count(*) AS n FROM comments UNION ALL SELECT count(*) FROM attachments",
      )
      .all<{ n: number }>();
    expect(rows.results.map((r) => r.n)).toEqual([0, 0]);
    expect(await t.keys()).toEqual([]);
  });

  it("他人の todo は消せない", async () => {
    const theirs = await createTodo(t.db, other.id, input());
    expect((await run(detail.actions.delete, ctx(theirs.id)))?.status).toBe(
      404,
    );
    expect(await getTodo(t.db, other.id, theirs.id)).toBeDefined();
  });

  it("未ログインの操作は 401", async () => {
    const todo = await createTodo(t.db, 1, input());
    for (const handler of Object.values(detail.actions)) {
      const response = await run(
        handler,
        fakeContext({
          user: null,
          params: { id: String(todo.id) },
          body: { status: "done", body: "x", id: 1 },
        }),
      );
      expect(response?.status).toBe(401);
    }
    expect(await getTodo(t.db, 1, todo.id)).toMatchObject({ status: "todo" });
  });
});

describe("編集（/todos/[id]/edit）", () => {
  it("入力欄の初期値を返し、直したら詳細へ戻る", async () => {
    const todo = await createTodo(
      t.db,
      1,
      input({ dueOn: "2026-12-24", github: { owner: "o", repo: null } }),
    );
    const loaded = (await run(
      edit.loader,
      fakeContext({ user: testUser, params: { id: String(todo.id) } }),
    )) as unknown as { values: unknown };
    expect(loaded.values).toEqual({
      title: "レビューする",
      body: "",
      priority: "medium",
      dueOn: "2026-12-24",
      github: "o",
    });

    const response = await run(
      edit.action,
      fakeContext({
        user: testUser,
        params: { id: String(todo.id) },
        body: { ...form, dueOn: "", github: "" },
      }),
    );
    expect(response?.headers.get("location")).toBe(`/todos/${todo.id}`);
    expect(await getTodo(t.db, 1, todo.id)).toMatchObject({
      title: "PR をレビューする",
      dueOn: null,
      githubOwner: null,
      githubRepo: null,
    });
  });

  it("他人の todo は読めず、直せない", async () => {
    const theirs = await createTodo(t.db, other.id, input());
    const params = { id: String(theirs.id) };
    expect(
      (await run(edit.loader, fakeContext({ user: testUser, params })))?.status,
    ).toBe(404);
    expect(
      (
        await run(
          edit.action,
          fakeContext({ user: testUser, params, body: form }),
        )
      )?.status,
    ).toBe(404);
    expect((await getTodo(t.db, other.id, theirs.id))?.title).toBe(
      "レビューする",
    );
  });
});
