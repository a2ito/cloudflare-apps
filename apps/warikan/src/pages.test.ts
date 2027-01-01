import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import {
  ADMIN_PAGE_SIZE,
  MAX_BODY_BYTES,
  MAX_GROUP_EXPENSES,
  MAX_GROUP_MEMBERS,
} from "@/lib/limits";
import { fakeContext, testAdmin } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({
  getSessionUser: async () => null,
  getSessionState: async () => ({ user: null, denied: false }),
}));
// 為替レートの取得は外のサービスを叩くので、固定の値を返す。USD だけ取得でき、それ以外は失敗する
vi.mock("@/lib/rate-api", () => ({
  fetchRates: async (currencies: string[]) =>
    new Map(
      currencies.includes("USD")
        ? [["USD", { rate: "150", date: "2026-12-01" }]]
        : [],
    ),
}));

// 回数を数えるのは Cloudflare の機能なので、上限に達したかどうかだけを差し替える
const rateLimit = vi.hoisted(() => ({ success: true, keys: [] as string[] }));
vi.mock("@/lib/cloudflare", () => ({
  getEnv: async () => ({
    CREATE_RATE_LIMITER: {
      limit: async ({ key }: { key: string }) => {
        rateLimit.keys.push(key);
        return { success: rateLimit.success };
      },
    },
  }),
}));

const home = await import("@/pages/index.server");
const groupPage = await import("@/pages/g/[id].server");
const adminHome = await import("@/pages/admin/index.server");
const adminGroup = await import("@/pages/admin/g/[id].server");
const adminLogin = await import("@/pages/admin/login.server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
type Ctx = ReturnType<typeof fakeContext>;
const run = async (handler: unknown, c: Ctx) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

/** loader の戻り値（オブジェクト）を取り出す */
const load = async (handler: unknown, c: Ctx) =>
  (await (handler as Handler)(c as never)) as Record<string, unknown>;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(async () => {
  await t.truncate();
});

/** グループを作って ID を返す */
async function createGroup(
  body: unknown = { name: "沖縄旅行", currency: "JPY", currencies: [] },
): Promise<string> {
  const response = await run(home.actions.create, fakeContext({ body }));
  const location = response?.headers.get("location") ?? "";
  const id = location.replace("/g/", "");
  if (!id) throw new Error(`作成に失敗した: ${response?.status}`);
  return id;
}

const call = (
  action: unknown,
  groupId: string,
  body?: unknown,
): Promise<Response | undefined> =>
  run(action, fakeContext({ params: { id: groupId }, body }));

const view = async (groupId: string) =>
  (await load(
    groupPage.loader,
    fakeContext({ params: { id: groupId } }),
  )) as unknown as import("@/lib/group-view").GroupView;

async function addMembers(groupId: string, ...names: string[]) {
  for (const name of names)
    expect(
      succeeded(await call(groupPage.actions.addMember, groupId, { name })),
    ).toBe(true);
  return (await view(groupId)).members;
}

/** 値の木のどこかに、持ち主の ID を表すキーが無いこと（入れ子の配列・オブジェクトも含む） */
function ownerKeysIn(value: unknown, path = "$"): string[] {
  if (Array.isArray(value))
    return value.flatMap((v, i) => ownerKeysIn(v, `${path}[${i}]`));
  if (value instanceof Date || value === null || typeof value !== "object")
    return [];
  return Object.entries(value).flatMap(([key, v]) =>
    /^(user_?id|owner_?id)$/i.test(key)
      ? [`${path}.${key}`]
      : ownerKeysIn(v, `${path}.${key}`),
  );
}

describe("グループの作成（/?create）", () => {
  it("ログイン無しで作れて、グループの画面へ移る", async () => {
    const response = await run(
      home.actions.create,
      fakeContext({
        body: { name: " 沖縄旅行 ", currency: "JPY", currencies: [] },
      }),
    );
    expect(response?.status).toBe(302);
    const id = (response?.headers.get("location") ?? "").replace("/g/", "");
    expect((await view(id)).group).toMatchObject({
      id,
      name: "沖縄旅行",
      currency: "JPY",
    });
  });

  it("外貨を選ぶとレートを取って登録する（取れなかった通貨はレート未設定で残す）", async () => {
    const id = await createGroup({
      name: "海外旅行",
      currency: "JPY",
      currencies: ["USD", "EUR"],
    });
    const { rates } = await view(id);
    // 並びは決めていない（行の順）ので、中身だけ確かめる
    expect(rates).toHaveLength(2);
    expect(rates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          currency: "USD",
          rate: "150",
          rateSource: "auto",
        }),
        expect.objectContaining({ currency: "EUR", rate: null }),
      ]),
    );
  });

  it("不正な入力は作らず、画面に出すメッセージを 422 で返す", async () => {
    const response = await run(
      home.actions.create,
      fakeContext({ body: { name: " ", currency: "JPY", currencies: [] } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("グループ名を入力してください");
    expect(await t.db.query.groups.findMany()).toHaveLength(0);
  });

  it("本文が JSON でなければ入力の誤りとして 422", async () => {
    const response = await run(home.actions.create, fakeContext({}));
    expect(response?.status).toBe(422);
  });
});

describe("グループの画面（/g/[id]）の loader", () => {
  it("無いグループは 404", async () => {
    const response = await run(
      groupPage.loader,
      fakeContext({ params: { id: "no-such-group" } }),
    );
    expect(response?.status).toBe(404);
  });

  it("ログイン無しで、グループの中身と精算結果を返す", async () => {
    const id = await createGroup();
    const [a, b] = await addMembers(id, "太郎", "花子");
    const response = await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "3000",
      currency: "JPY",
      description: "夕食",
      participantIds: [a.id, b.id],
      weighted: false,
      weights: {},
    });
    expect(succeeded(response)).toBe(true);

    const data = await view(id);
    expect(data.settlement.total).toBe(3000);
    expect(data.settlement.transfers).toEqual([
      { fromId: b.id, toId: a.id, amount: 1500 },
    ]);
    expect(data.expenses[0]).toMatchObject({
      description: "夕食",
      baseAmount: 3000,
    });
  });

  it("loader の戻り値のどこにも userId（持ち主の ID）が無い", async () => {
    const id = await createGroup({
      name: "海外",
      currency: "JPY",
      currencies: ["USD"],
    });
    const [a, b] = await addMembers(id, "太郎", "花子");
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "10",
      currency: "USD",
      description: "",
      participantIds: [a.id, b.id],
      weighted: true,
      weights: { [a.id]: "2", [b.id]: "1" },
    });
    expect(ownerKeysIn(await view(id))).toEqual([]);
  });

  it("DB の行をそのまま返さない（画面に要る列だけ）", async () => {
    const id = await createGroup();
    await addMembers(id, "太郎");
    const data = await view(id);
    expect(Object.keys(data.members[0]).sort()).toEqual(["id", "name"]);
    expect(Object.keys(data.group).sort()).toEqual([
      "createdAt",
      "currency",
      "id",
      "name",
    ]);
  });
});

describe("メンバー", () => {
  it("追加・名前変更・削除", async () => {
    const id = await createGroup();
    const [m] = await addMembers(id, "太郎");
    expect(
      succeeded(
        await call(groupPage.actions.renameMember, id, {
          memberId: m.id,
          name: "次郎",
        }),
      ),
    ).toBe(true);
    expect((await view(id)).members.map((x) => x.name)).toEqual(["次郎"]);

    expect(
      succeeded(
        await call(groupPage.actions.removeMember, id, { memberId: m.id }),
      ),
    ).toBe(true);
    expect((await view(id)).members).toEqual([]);
  });

  it("名前が空なら 422", async () => {
    const id = await createGroup();
    const response = await call(groupPage.actions.addMember, id, { name: " " });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("名前を入力してください");
  });

  it("立替に紐づくメンバーは消せない", async () => {
    const id = await createGroup();
    const [a, b] = await addMembers(id, "太郎", "花子");
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "100",
      currency: "JPY",
      participantIds: [a.id, b.id],
    });
    const response = await call(groupPage.actions.removeMember, id, {
      memberId: b.id,
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain(
      "立替に紐づいているため削除できません",
    );
    expect((await view(id)).members).toHaveLength(2);
  });

  it("他のグループのメンバーは、名前を変えることも消すこともできない", async () => {
    const mine = await createGroup();
    const other = await createGroup({
      name: "別",
      currency: "JPY",
      currencies: [],
    });
    const [victim] = await addMembers(other, "他人");

    const rename = await call(groupPage.actions.renameMember, mine, {
      memberId: victim.id,
      name: "乗っ取り",
    });
    expect(rename?.status).toBe(404);
    // 他のグループのメンバー ID を送って消そうとしても、条件の groupId が違うので消えない
    await call(groupPage.actions.removeMember, mine, { memberId: victim.id });
    expect((await view(other)).members).toEqual([
      { id: victim.id, name: "他人" },
    ]);
  });

  it("無いグループへの操作は 404", async () => {
    const response = await call(groupPage.actions.addMember, "nope", {
      name: "太郎",
    });
    expect(response?.status).toBe(404);
    expect(await response?.text()).toBe("グループが見つかりません");
  });
});

describe("立替", () => {
  it("傾斜をつけると倍率の比で分ける", async () => {
    const id = await createGroup();
    const [a, b] = await addMembers(id, "太郎", "花子");
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "3000",
      currency: "JPY",
      description: "",
      participantIds: [a.id, b.id],
      weighted: true,
      weights: { [a.id]: "2", [b.id]: "1" },
    });
    expect((await view(id)).settlement.transfers).toEqual([
      { fromId: b.id, toId: a.id, amount: 1000 },
    ]);
  });

  it("編集すると割り勘対象と金額が置き換わる", async () => {
    const id = await createGroup();
    const [a, b] = await addMembers(id, "太郎", "花子");
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "3000",
      currency: "JPY",
      participantIds: [a.id, b.id],
    });
    const [expense] = (await view(id)).expenses;
    const response = await call(groupPage.actions.updateExpense, id, {
      expenseId: expense.id,
      payerId: b.id,
      amount: "1000",
      currency: "JPY",
      description: "更新",
      participantIds: [a.id],
    });
    expect(succeeded(response)).toBe(true);
    const after = (await view(id)).expenses;
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({
      payerId: b.id,
      amount: 1000,
      description: "更新",
      participants: [{ memberId: a.id, weight: 10 }],
    });
  });

  it("他のグループの立替は、編集することも消すこともできない", async () => {
    const mine = await createGroup();
    const other = await createGroup({
      name: "別",
      currency: "JPY",
      currencies: [],
    });
    const [m] = await addMembers(mine, "太郎");
    const [o] = await addMembers(other, "他人");
    await call(groupPage.actions.addExpense, other, {
      payerId: o.id,
      amount: "500",
      currency: "JPY",
      participantIds: [o.id],
    });
    const [victim] = (await view(other)).expenses;

    const update = await call(groupPage.actions.updateExpense, mine, {
      expenseId: victim.id,
      payerId: m.id,
      amount: "1",
      currency: "JPY",
      participantIds: [m.id],
    });
    expect(update?.status).toBe(404);
    const remove = await call(groupPage.actions.removeExpense, mine, {
      expenseId: victim.id,
    });
    expect(remove?.status).toBe(404);

    const after = (await view(other)).expenses;
    expect(after).toHaveLength(1);
    // 割り勘対象も消えていない
    expect(after[0].participants).toEqual([{ memberId: o.id, weight: 10 }]);
  });

  it("他のグループのメンバーを払った人・割り勘対象にはできない", async () => {
    const mine = await createGroup();
    const other = await createGroup({
      name: "別",
      currency: "JPY",
      currencies: [],
    });
    const [m] = await addMembers(mine, "太郎");
    const [o] = await addMembers(other, "他人");
    const response = await call(groupPage.actions.addExpense, mine, {
      payerId: m.id,
      amount: "100",
      currency: "JPY",
      participantIds: [m.id, o.id],
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("不正なメンバーが指定されました");
    expect((await view(mine)).expenses).toEqual([]);
  });

  it("このグループで使っていない通貨・不正な金額・倍率は 422", async () => {
    const id = await createGroup();
    const [a] = await addMembers(id, "太郎");
    const base = {
      payerId: a.id,
      amount: "100",
      currency: "JPY",
      participantIds: [a.id],
    };
    const cases: [Record<string, unknown>, string][] = [
      [{ currency: "USD" }, "このグループで使っていない通貨です"],
      [{ amount: "abc" }, "金額が不正です"],
      [
        { weighted: true, weights: { [a.id]: "11" } },
        "傾斜は 0.5 から 10 までの 0.5 刻みで入力してください",
      ],
    ];
    for (const [override, message] of cases) {
      const response = await call(groupPage.actions.addExpense, id, {
        ...base,
        ...override,
      });
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe(message);
    }
    expect((await view(id)).expenses).toEqual([]);
  });
});

describe("通貨と為替レート", () => {
  it("外貨を足すとレートを取り、立替を精算通貨に換算する", async () => {
    const id = await createGroup();
    const [a] = await addMembers(id, "太郎");
    expect(
      succeeded(
        await call(groupPage.actions.addCurrency, id, { currency: "USD" }),
      ),
    ).toBe(true);
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "10",
      currency: "USD",
      participantIds: [a.id],
    });
    const data = await view(id);
    expect(data.rates).toEqual([
      expect.objectContaining({ currency: "USD", rate: "150" }),
    ]);
    // 10 USD × 150 = 1500 円
    expect(data.expenses[0].baseAmount).toBe(1500);
  });

  it("精算通貨・追加済みの通貨は足せない", async () => {
    const id = await createGroup();
    const own = await call(groupPage.actions.addCurrency, id, {
      currency: "JPY",
    });
    expect(await own?.text()).toBe("精算通貨はすでに使えます");
    await call(groupPage.actions.addCurrency, id, { currency: "USD" });
    const again = await call(groupPage.actions.addCurrency, id, {
      currency: "USD",
    });
    expect(again?.status).toBe(422);
    expect(await again?.text()).toBe("この通貨はすでに追加されています");
  });

  it("立替のある通貨は外せない。無ければ外せる", async () => {
    const id = await createGroup();
    const [a] = await addMembers(id, "太郎");
    await call(groupPage.actions.addCurrency, id, { currency: "USD" });
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "1",
      currency: "USD",
      participantIds: [a.id],
    });
    const refused = await call(groupPage.actions.removeCurrency, id, {
      currency: "USD",
    });
    expect(refused?.status).toBe(422);
    expect((await view(id)).rates).toHaveLength(1);

    const [expense] = (await view(id)).expenses;
    await call(groupPage.actions.removeExpense, id, { expenseId: expense.id });
    expect(
      succeeded(
        await call(groupPage.actions.removeCurrency, id, { currency: "USD" }),
      ),
    ).toBe(true);
    expect((await view(id)).rates).toEqual([]);
  });

  it("レートを手入力で上書きする", async () => {
    const id = await createGroup();
    await call(groupPage.actions.addCurrency, id, { currency: "USD" });
    expect(
      succeeded(
        await call(groupPage.actions.updateRate, id, {
          currency: "USD",
          rate: "148.5",
        }),
      ),
    ).toBe(true);
    expect((await view(id)).rates[0]).toMatchObject({
      rate: "148.5",
      rateSource: "manual",
      rateDate: null,
    });
    const bad = await call(groupPage.actions.updateRate, id, {
      currency: "USD",
      rate: "-1",
    });
    expect(bad?.status).toBe(422);
    expect(await bad?.text()).toBe("為替レートが不正です");
  });

  it("最新レートに更新。取れなかった通貨があれば、取れた分は保存したうえで 422 で知らせる", async () => {
    const id = await createGroup();
    await call(groupPage.actions.addCurrency, id, { currency: "USD" });
    await call(groupPage.actions.addCurrency, id, { currency: "EUR" });
    const response = await call(groupPage.actions.refreshRates, id);
    expect(response?.status).toBe(422);
    expect(await response?.text()).toContain(
      "EUR のレートを取得できませんでした",
    );
    const usd = (await view(id)).rates.find((r) => r.currency === "USD");
    expect(usd).toMatchObject({ rate: "150", rateSource: "auto" });
  });
});

describe("管理画面", () => {
  async function seed() {
    const id = await createGroup();
    const [a, b] = await addMembers(id, "太郎", "花子");
    await call(groupPage.actions.addExpense, id, {
      payerId: a.id,
      amount: "3000",
      currency: "JPY",
      participantIds: [a.id, b.id],
    });
    return id;
  }

  it("一覧: 未ログインなら一覧を渡さずログイン画面へ", async () => {
    await seed();
    const response = await run(adminHome.loader, fakeContext({ user: null }));
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/admin/login");
  });

  it("一覧: 管理者には全グループの集計を返す。ブラウザへ渡す値に持ち主の ID は無い", async () => {
    await seed();
    const data = await load(adminHome.loader, fakeContext({ user: testAdmin }));
    expect(data.email).toBe(testAdmin.email);
    expect(data.rows).toEqual([
      expect.objectContaining({
        name: "沖縄旅行",
        memberCount: 2,
        expenseCount: 1,
        total: 3000,
      }),
    ]);
    expect(ownerKeysIn(data)).toEqual([]);
  });

  it("グループの中身: 未ログインなら中身を渡さずログイン画面へ", async () => {
    const id = await seed();
    const response = await run(
      adminGroup.loader,
      fakeContext({ user: null, params: { id } }),
    );
    expect(response?.headers.get("location")).toBe("/admin/login");
  });

  it("グループの中身: 管理者には公開ページと同じ計算結果を返し、無いグループは 404", async () => {
    const id = await seed();
    const data = await load(
      adminGroup.loader,
      fakeContext({ user: testAdmin, params: { id } }),
    );
    expect(data.email).toBe(testAdmin.email);
    expect(data).toMatchObject({
      group: { id },
      settlement: { total: 3000 },
    });
    expect(ownerKeysIn(data)).toEqual([]);

    const missing = await run(
      adminGroup.loader,
      fakeContext({ user: testAdmin, params: { id: "nope" } }),
    );
    expect(missing?.status).toBe(404);
  });

  it("削除: 未ログインなら 401 で、消さない（ミドルウェアに頼らない）", async () => {
    const id = await seed();
    const response = await run(
      adminGroup.actions.delete,
      fakeContext({ user: null, params: { id } }),
    );
    expect(response?.status).toBe(401);
    expect(await t.db.query.groups.findMany()).toHaveLength(1);
  });

  it("削除: 管理者ならメンバー・立替・レートごと消えて、一覧へ戻る。他のグループは残る", async () => {
    const id = await seed();
    const keep = await createGroup({
      name: "残す",
      currency: "JPY",
      currencies: ["USD"],
    });
    await addMembers(keep, "残る人");

    const response = await run(
      adminGroup.actions.delete,
      fakeContext({ user: testAdmin, params: { id } }),
    );
    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/admin");

    expect(await t.db.query.groups.findMany()).toHaveLength(1);
    expect(await t.db.query.members.findMany()).toHaveLength(1);
    expect(await t.db.query.expenses.findMany()).toHaveLength(0);
    expect(await t.db.query.expenseParticipants.findMany()).toHaveLength(0);
    expect(await t.db.query.exchangeRates.findMany()).toHaveLength(1);
  });

  it("削除: 無いグループは 404", async () => {
    const response = await run(
      adminGroup.actions.delete,
      fakeContext({ user: testAdmin, params: { id: "nope" } }),
    );
    expect(response?.status).toBe(404);
  });

  it("ログイン画面: 管理者なら管理画面へ。エラー付きなら留まって文言を出す", async () => {
    const redirected = await run(
      adminLogin.loader,
      fakeContext({ user: testAdmin }),
    );
    expect(redirected?.headers.get("location")).toBe("/admin");

    const denied = await load(
      adminLogin.loader,
      fakeContext({ user: testAdmin, query: { error: "AccessDenied" } }),
    );
    expect(denied.message).toBe(
      "このアカウントには管理画面へのログインが許可されていません",
    );

    expect(
      (await load(adminLogin.loader, fakeContext({ user: null }))).message,
    ).toBeNull();
    expect(
      (
        await load(
          adminLogin.loader,
          fakeContext({ user: null, query: { error: "unknown_code" } }),
        )
      ).message,
    ).toBe("ログインに失敗しました。もう一度お試しください");
  });
});

describe("ログイン無しの書き込みの上限", () => {
  const insertGroup = async (id: string, currency = "JPY", at = 0) =>
    t.db.insert(schema.groups).values({
      id,
      name: id,
      currency,
      createdAt: new Date(at),
    });
  const insertExpenses = async (groupId: string, count: number) => {
    await t.db.insert(schema.members).values({
      id: `${groupId}-m`,
      groupId,
      name: "太郎",
      createdAt: new Date(0),
    });
    // 1 文の変数の上限（100 個）を超えないよう、数を数える CTE で一度に入れる
    await t.db.run(sql`
      with recursive n(i) as (select 1 union all select i + 1 from n where i < ${count})
      insert into expenses (id, group_id, payer_id, amount, currency, description, created_at)
      select ${groupId} || '-' || i, ${groupId}, ${`${groupId}-m`}, 1, 'JPY', '', i from n`);
    await t.db.run(sql`
      insert into expense_participants (expense_id, member_id, weight)
      select id, payer_id, 10 from expenses where group_id = ${groupId}`);
  };

  it("継承された名前は通貨として受け付けない", async () => {
    const response = await run(
      home.actions.create,
      fakeContext({
        body: { name: "x", currency: "constructor", currencies: ["USD"] },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await t.db.query.groups.findMany()).toHaveLength(0);
  });

  it("不正な通貨のグループがすでにあっても、管理画面は開ける", async () => {
    await insertGroup("bad", "constructor");
    await t.db.insert(schema.exchangeRates).values({
      groupId: "bad",
      currency: "USD",
      rate: "1",
      updatedAt: new Date(0),
    });
    await insertExpenses("bad", 1);
    await t.db.update(schema.expenses).set({ currency: "USD" });

    const list = await load(adminHome.loader, fakeContext({ user: testAdmin }));
    expect(list.rows).toHaveLength(1);
    const detail = await load(
      adminGroup.loader,
      fakeContext({ user: testAdmin, params: { id: "bad" } }),
    );
    expect(detail).not.toBeInstanceOf(Response);
  });

  it("立替が 100 件を超えても画面を開ける", async () => {
    await insertGroup("many");
    await insertExpenses("many", 150);
    const data = await view("many");
    expect(data.expenses).toHaveLength(150);
    expect(data.expenses.every((e) => e.participants.length === 1)).toBe(true);
  });

  it("立替は上限の件数までしか足せない", async () => {
    await insertGroup("full");
    await insertExpenses("full", MAX_GROUP_EXPENSES);
    const response = await call(groupPage.actions.addExpense, "full", {
      payerId: "full-m",
      amount: "1",
      currency: "JPY",
      participantIds: ["full-m"],
    });
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      `立替は ${MAX_GROUP_EXPENSES} 件までです`,
    );
  });

  it("メンバーは上限の人数までしか足せない", async () => {
    await insertGroup("crowd");
    await t.db.run(sql`
      with recursive n(i) as (select 1 union all select i + 1 from n where i < ${MAX_GROUP_MEMBERS})
      insert into members (id, group_id, name, created_at) select 'm' || i, 'crowd', 'x', i from n`);
    const response = await call(groupPage.actions.addMember, "crowd", {
      name: "太郎",
    });
    expect(response?.status).toBe(422);
  });

  it("管理画面の一覧は新しい順にページで分ける", async () => {
    for (let i = 1; i <= ADMIN_PAGE_SIZE + 1; i++)
      await insertGroup(`g${i}`, "JPY", i);
    const page = async (query?: Record<string, string>) =>
      load(adminHome.loader, fakeContext({ user: testAdmin, query }));
    const ids = (data: Record<string, unknown>) =>
      (data.rows as { id: string }[]).map((r) => r.id);

    const first = await page();
    expect(first).toMatchObject({
      total: ADMIN_PAGE_SIZE + 1,
      page: 1,
      pageCount: 2,
    });
    expect(ids(first)).toHaveLength(ADMIN_PAGE_SIZE);
    expect(ids(first)[0]).toBe(`g${ADMIN_PAGE_SIZE + 1}`);
    expect(ids(await page({ page: "2" }))).toEqual(["g1"]);
    // 範囲の外・数でない値でも開ける
    expect(await page({ page: "99" })).toMatchObject({ page: 2 });
    expect(await page({ page: "abc" })).toMatchObject({ page: 1 });
  });

  it("割り勘対象が多くても保存・編集でき、重複した指定は 1 人にまとめる", async () => {
    await insertGroup("big");
    await t.db.run(sql`
      with recursive n(i) as (select 1 union all select i + 1 from n where i < ${MAX_GROUP_MEMBERS})
      insert into members (id, group_id, name, created_at) select 'b' || i, 'big', 'x', i from n`);
    const everyone = Array.from(
      { length: MAX_GROUP_MEMBERS },
      (_, i) => `b${i + 1}`,
    );
    const expense = { payerId: "b1", amount: "100", currency: "JPY" };

    const added = await call(groupPage.actions.addExpense, "big", {
      ...expense,
      participantIds: everyone,
    });
    expect(succeeded(added)).toBe(true);
    const [saved] = (await view("big")).expenses;
    expect(saved.participants).toHaveLength(MAX_GROUP_MEMBERS);

    const updated = await call(groupPage.actions.updateExpense, "big", {
      ...expense,
      expenseId: saved.id,
      participantIds: ["b1", "b1", "b2"],
    });
    expect(succeeded(updated)).toBe(true);
    expect((await view("big")).expenses[0].participants).toHaveLength(2);
  });

  it("継承された名前を傾斜つきの割り勘対象に送っても 422", async () => {
    await insertGroup("w");
    const response = await call(groupPage.actions.addExpense, "w", {
      payerId: "x",
      amount: "1",
      currency: "JPY",
      weighted: true,
      participantIds: ["constructor"],
    });
    expect(response?.status).toBe(422);
  });

  it("作成の回数が上限に達していたら 429 で、グループは作らない", async () => {
    rateLimit.success = false;
    try {
      const c = fakeContext({
        body: { name: "x", currency: "JPY", currencies: [] },
      });
      c.req.raw.headers.set("cf-connecting-ip", "192.0.2.1");
      const response = await run(home.actions.create, c);
      expect(response?.status).toBe(429);
      expect(rateLimit.keys.at(-1)).toBe("192.0.2.1");
      expect(await t.db.query.groups.findMany()).toHaveLength(0);
    } finally {
      rateLimit.success = true;
    }
  });

  it("大きすぎる本文は 422", async () => {
    const response = await run(
      home.actions.create,
      fakeContext({ body: { name: "a".repeat(MAX_BODY_BYTES) } }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe("送信された内容が大きすぎます");
  });
});
