import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addMember, createTree, loadFamily } from "@/db/queries";
import { EDITOR, fakeContext, OWNER, STRANGER, userOf } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const home = await import("@/pages/index.server");
const treePage = await import("@/pages/trees/[id]/index.server");
const settings = await import("@/pages/trees/[id]/settings.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as unknown;
const asResponse = (value: unknown) => value as Response;

/** オブジェクトの入れ子（配列を含む）のどこかにあるキーを全部集める */
function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => collectKeys(v, keys));
  else if (typeof value === "object" && value !== null)
    for (const [key, child] of Object.entries(value)) {
      keys.add(key);
      collectKeys(child, keys);
    }
  return keys;
}

const owner = userOf(OWNER);
const editor = userOf(EDITOR);
const stranger = userOf(STRANGER);

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
});

describe("一覧（/）", () => {
  it("自分が入っている家系図だけを、画面に要る列で返す", async () => {
    await createTree(t.db, OWNER, "山田家");
    const other = await createTree(t.db, STRANGER, "よその家");
    await addMember(t.db, other.id, EDITOR);

    const result = (await run(home.loader, fakeContext({ user: owner }))) as {
      trees: Record<string, unknown>[];
    };
    expect(result.trees).toEqual([
      { id: 1, name: "山田家", role: "owner", personCount: 0 },
    ]);
  });

  it("未ログインなら /login へ送り、家系図は渡さない", async () => {
    const response = asResponse(
      await run(home.loader, fakeContext({ user: null })),
    );
    expect(response.headers.get("location")).toBe("/login");
  });

  it("createTree は作ったら、その家系図へリダイレクトする", async () => {
    const response = asResponse(
      await run(
        home.actions.createTree,
        fakeContext({ user: owner, body: { name: "山田家" } }),
      ),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/trees/1");
  });

  it("createTree は名前が空なら 422 で、作らない", async () => {
    const response = asResponse(
      await run(
        home.actions.createTree,
        fakeContext({ user: owner, body: { name: " " } }),
      ),
    );
    expect(response.status).toBe(422);
    expect(await response.text()).toBe("家系図の名前を入力してください");
  });

  it("createTree は未ログインなら 401", async () => {
    const response = asResponse(
      await run(
        home.actions.createTree,
        fakeContext({ user: null, body: { name: "山田家" } }),
      ),
    );
    expect(response.status).toBe(401);
  });
});

describe("家系図の画面（/trees/[id]）", () => {
  it("メンバーには人物とつながりを返す。持ち主の id やメールは含めない", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    await addMember(t.db, tree.id, EDITOR);
    await run(
      treePage.actions.savePerson,
      fakeContext({ user: owner, id: tree.id, body: { name: "太郎" } }),
    );

    const result = (await run(
      treePage.loader,
      fakeContext({ user: editor, id: tree.id }),
    )) as { tree: unknown; role: string; persons: { name: string }[] };
    expect(result.role).toBe("editor");
    expect(result.persons.map((p) => p.name)).toEqual(["太郎"]);

    // 持ち主の id（user_id など）やメンバーのメールが、入れ子のどこにも載らない
    const keys = collectKeys(result);
    for (const key of ["userId", "user_id", "ownerId", "uid", "email"])
      expect(keys.has(key)).toBe(false);
  });

  it("メンバーでない人には、家系図があることも教えず 404", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(treePage.loader, fakeContext({ user: stranger, id: tree.id })),
    );
    expect(response.status).toBe(404);
  });

  it.each(["abc", "0", "-1"])("不正な id %s は 404", async (id) => {
    const response = asResponse(
      await run(treePage.loader, fakeContext({ user: owner, id })),
    );
    expect(response.status).toBe(404);
  });

  it("未ログインなら /login へ送る", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(treePage.loader, fakeContext({ user: null, id: tree.id })),
    );
    expect(response.headers.get("location")).toBe("/login");
  });

  it("savePerson は保存した人物の id とメッセージを返す", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const done = await run(
      treePage.actions.savePerson,
      fakeContext({ user: owner, id: tree.id, body: { name: "太郎" } }),
    );
    expect(done).toEqual({ message: "太郎 を追加しました", personId: 1 });
    expect((await loadFamily(t.db, tree.id)).persons).toHaveLength(1);
  });

  it("本文の treeId ではなく URL の id の家系図で権限を確かめ、書き込む", async () => {
    const mine = await createTree(t.db, OWNER, "山田家");
    const theirs = await createTree(t.db, STRANGER, "よその家");

    // 他人の家系図の id を本文に混ぜても、URL の自分の家系図に入る
    await run(
      treePage.actions.savePerson,
      fakeContext({
        user: owner,
        id: mine.id,
        body: { name: "太郎", treeId: theirs.id },
      }),
    );
    expect((await loadFamily(t.db, mine.id)).persons).toHaveLength(1);
    expect((await loadFamily(t.db, theirs.id)).persons).toHaveLength(0);

    // URL が他人の家系図なら、本文が自分の家系図でも断る
    const response = asResponse(
      await run(
        treePage.actions.savePerson,
        fakeContext({
          user: owner,
          id: theirs.id,
          body: { name: "侵入", treeId: mine.id },
        }),
      ),
    );
    expect(response.status).toBe(422);
    expect((await loadFamily(t.db, theirs.id)).persons).toHaveLength(0);
  });

  it("メンバーでない人の書き込みは 422 のメッセージで断る", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(
        treePage.actions.savePerson,
        fakeContext({ user: stranger, id: tree.id, body: { name: "侵入" } }),
      ),
    );
    expect(response.status).toBe(422);
    expect(await response.text()).toBe(
      "家系図が見つからないか、操作する権限がありません",
    );
    expect((await loadFamily(t.db, tree.id)).persons).toHaveLength(0);
  });

  it("未ログインなら 401 で、書き込まない", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(
        treePage.actions.savePerson,
        fakeContext({ user: null, id: tree.id, body: { name: "太郎" } }),
      ),
    );
    expect(response.status).toBe(401);
    expect((await loadFamily(t.db, tree.id)).persons).toHaveLength(0);
  });

  it("本文が JSON でなければ 415、オブジェクトでなければ 400", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const text = asResponse(
      await run(
        treePage.actions.savePerson,
        fakeContext({
          user: owner,
          id: tree.id,
          body: "name=x",
          contentType: "text/plain",
        }),
      ),
    );
    expect(text.status).toBe(415);
    const array = asResponse(
      await run(
        treePage.actions.savePerson,
        fakeContext({ user: owner, id: tree.id, body: [1] }),
      ),
    );
    expect(array.status).toBe(400);
  });

  it("deletePerson / linkPersons / unlinkPersons も結果を返す", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const ctx = (body: unknown) =>
      fakeContext({ user: owner, id: tree.id, body });
    await run(treePage.actions.savePerson, ctx({ name: "太郎" }));
    await run(treePage.actions.savePerson, ctx({ name: "花子" }));

    expect(
      await run(
        treePage.actions.linkPersons,
        ctx({ personId: 1, otherId: 2, kind: "partner" }),
      ),
    ).toEqual({ message: "つなぎました", personId: 1 });
    expect(
      await run(
        treePage.actions.unlinkPersons,
        ctx({ kind: "partner", a: 1, b: 2 }),
      ),
    ).toEqual({ message: "つながりを外しました" });
    expect(
      await run(treePage.actions.deletePerson, ctx({ personId: 1 })),
    ).toEqual({ message: "削除しました" });
  });
});

describe("設定・共有（/trees/[id]/settings）", () => {
  it("メンバーの一覧にはメールと役割だけを載せる", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    await addMember(t.db, tree.id, EDITOR);

    const result = (await run(
      settings.loader,
      fakeContext({ user: editor, id: tree.id }),
    )) as { role: string; members: unknown[] };
    expect(result.role).toBe("editor");
    expect(result.members).toEqual([
      { email: OWNER, role: "owner" },
      { email: EDITOR, role: "editor" },
    ]);
    const keys = collectKeys(result);
    for (const key of ["userId", "user_id", "ownerId", "uid", "createdAt"])
      expect(keys.has(key)).toBe(false);
  });

  it("メンバーでない人は 404", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(settings.loader, fakeContext({ user: stranger, id: tree.id })),
    );
    expect(response.status).toBe(404);
  });

  it("deleteTree は消したら一覧（/）へリダイレクトする", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    const response = asResponse(
      await run(
        settings.actions.deleteTree,
        fakeContext({
          user: owner,
          id: tree.id,
          body: { confirm: "山田家" },
        }),
      ),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/");
  });

  it("編集者は名前を変えられず、422 で断られる", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    await addMember(t.db, tree.id, EDITOR);
    const response = asResponse(
      await run(
        settings.actions.rename,
        fakeContext({ user: editor, id: tree.id, body: { name: "乗っ取り" } }),
      ),
    );
    expect(response.status).toBe(422);
    expect(await response.text()).toBe(
      "この操作は家系図の持ち主しかできません",
    );
  });

  it("持ち主は共有・名前の変更ができ、メッセージを返す", async () => {
    const tree = await createTree(t.db, OWNER, "山田家");
    expect(
      await run(
        settings.actions.addMember,
        fakeContext({ user: owner, id: tree.id, body: { email: EDITOR } }),
      ),
    ).toEqual({ message: `${EDITOR} と共有しました` });
    expect(
      await run(
        settings.actions.rename,
        fakeContext({ user: owner, id: tree.id, body: { name: "本家" } }),
      ),
    ).toEqual({ message: "名前を変えました" });
    expect(
      await run(
        settings.actions.removeMember,
        fakeContext({ user: owner, id: tree.id, body: { email: EDITOR } }),
      ),
    ).toEqual({ message: `${EDITOR} との共有をやめました` });
  });
});
