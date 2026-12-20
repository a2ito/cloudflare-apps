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
  createAccount,
  getAccount,
  listAccountSnapshots,
  listAccounts,
  saveMonth,
  upsertUser,
} from "@/db/queries";
import type { AccountInput } from "@/lib/account-input";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", () => ({ getEnv: async () => t.env }));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));
// 「今月」を固定する（未来の月を断る確認のため）
vi.mock("@/lib/month", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/month")>()),
  currentMonth: () => "2026-12",
}));

const home = await import("@/pages/index.server");
const month = await import("@/pages/months/[month].server");
const accountList = await import("@/pages/accounts/index.server");
const newAccount = await import("@/pages/accounts/new.server");
const detail = await import("@/pages/accounts/[id].server");
const edit = await import("@/pages/accounts/[id]/edit.server");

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

const input = (overrides: Partial<AccountInput> = {}): AccountInput => ({
  name: "銀行",
  kind: "cash",
  monthlyContribution: null,
  debitAccountId: null,
  ...overrides,
});

/** 入れ子の中も含めて、キー名を全部集める */
const keysOf = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap(keysOf)
    : v !== null && typeof v === "object"
      ? Object.entries(v).flatMap(([k, x]) => [k, ...keysOf(x)])
      : [];

/** 銀行と、そこから毎月 3 万円積み立てる投信 */
async function bankAndFund() {
  const bank = await createAccount(t.db, 1, input());
  const fund = await createAccount(
    t.db,
    1,
    input({
      name: "投信",
      kind: "fund",
      monthlyContribution: 30_000,
      debitAccountId: bank.id,
    }),
  );
  return { bank, fund };
}

describe("月の残高の入力（/months/[month]）", () => {
  type MonthResult = {
    rows: {
      account: { id: number; name: string };
      amount: string;
      principal: string;
      saved: boolean;
      adjustment: number;
    }[];
    next: string | null;
    saved: boolean;
  };
  const load = async (m: string) =>
    (await run(
      month.loader,
      fakeContext({ user: testUser, params: { month: m } }),
    )) as unknown as MonthResult;

  it("前月の値に積立を足し、引き落とし口座から引いた初期値を出す", async () => {
    const { bank, fund } = await bankAndFund();
    await saveMonth(t.db, 1, "2026-11", [
      { accountId: bank.id, amount: 1_000_000, principal: null },
      { accountId: fund.id, amount: 530_000, principal: 500_000 },
    ]);
    const result = await load("2026-12");
    expect(result.saved).toBe(false);
    expect(result.next).toBeNull();
    expect(
      result.rows.map((r) => [
        r.account.name,
        r.amount,
        r.principal,
        r.adjustment,
      ]),
    ).toEqual([
      ["銀行", "970,000", "", -30_000],
      ["投信", "560,000", "530,000", 30_000],
    ]);
  });

  it("保存すると、その月の記録になる。空欄にした口座は記録を消す", async () => {
    const { bank, fund } = await bankAndFund();
    const save = (entries: unknown) =>
      run(
        month.action,
        fakeContext({
          user: testUser,
          params: { month: "2026-12" },
          body: { entries },
        }),
      );

    const response = await save([
      { accountId: bank.id, amount: "¥1,000,000", principal: "" },
      { accountId: fund.id, amount: "560,000", principal: "530,000" },
    ]);
    expect(response?.headers.get("location")).toBe("/");
    expect((await load("2026-12")).rows).toEqual([
      expect.objectContaining({ amount: "1,000,000", saved: true }),
      expect.objectContaining({
        amount: "560,000",
        principal: "530,000",
        saved: true,
        adjustment: 0,
      }),
    ]);

    await save([
      { accountId: bank.id, amount: "1,100,000", principal: "" },
      { accountId: fund.id, amount: "", principal: "" },
    ]);
    expect(await listAccountSnapshots(t.db, 1, fund.id)).toEqual([]);
    expect(
      (await listAccountSnapshots(t.db, 1, bank.id)).map((s) => s.amount),
    ).toEqual([1_100_000]);
  });

  it("入力の誤りは 422 で、口座の名前を添えて返す。何も書かない", async () => {
    const { bank, fund } = await bankAndFund();
    const response = await run(
      month.action,
      fakeContext({
        user: testUser,
        params: { month: "2026-12" },
        body: {
          entries: [
            { accountId: bank.id, amount: "100", principal: "" },
            { accountId: fund.id, amount: "abc", principal: "" },
          ],
        },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await response?.text()).toBe(
      "投信: 金額は円の整数で入力してください",
    );
    expect(await listAccountSnapshots(t.db, 1, bank.id)).toEqual([]);
  });

  it("他人の口座には書けない", async () => {
    const theirs = await createAccount(t.db, other.id, input());
    const response = await run(
      month.action,
      fakeContext({
        user: testUser,
        params: { month: "2026-12" },
        body: {
          entries: [{ accountId: theirs.id, amount: "1", principal: "" }],
        },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await listAccountSnapshots(t.db, other.id, theirs.id)).toEqual([]);
  });

  it.each(["2027-01", "2026-13", "abc"])(
    "%s（未来・形の違う月）は 404",
    async (m) => {
      const response = await run(
        month.loader,
        fakeContext({ user: testUser, params: { month: m } }),
      );
      expect(response?.status).toBe(404);
    },
  );
});

describe("ホーム（/）", () => {
  it("純資産・前月からの増減・含み益を出し、user_id を渡さない", async () => {
    const { bank, fund } = await bankAndFund();
    const loan = await createAccount(
      t.db,
      1,
      input({ name: "ローン", kind: "liability" }),
    );
    await saveMonth(t.db, 1, "2026-11", [
      { accountId: bank.id, amount: 1_000_000, principal: null },
      { accountId: fund.id, amount: 530_000, principal: 500_000 },
      { accountId: loan.id, amount: 200_000, principal: null },
    ]);
    await saveMonth(t.db, 1, "2026-12", [
      { accountId: bank.id, amount: 970_000, principal: null },
      { accountId: fund.id, amount: 600_000, principal: 530_000 },
    ]);
    // 他人の記録は混ざらない
    const theirs = await createAccount(t.db, other.id, input());
    await saveMonth(t.db, other.id, "2026-12", [
      { accountId: theirs.id, amount: 9_999_999, principal: null },
    ]);

    const result = (await run(
      home.loader,
      fakeContext({ user: testUser }),
    )) as unknown as {
      latest: Record<string, unknown>;
      history: unknown[];
    };
    expect(result.latest).toMatchObject({
      month: "2026-12",
      netWorth: 1_370_000,
      change: 40_000,
      gain: 70_000,
    });
    expect(result.history).toHaveLength(2);
    expect(keysOf(result)).not.toContain("userId");
  });
});

describe("口座", () => {
  const form = {
    name: "つみたて",
    kind: "fund",
    monthlyContribution: "30,000",
    debitAccountId: "",
  };

  it("追加すると、いちばん下に並ぶ", async () => {
    await createAccount(t.db, 1, input());
    const response = await run(
      newAccount.action,
      fakeContext({ user: testUser, body: form }),
    );
    expect(response?.headers.get("location")).toBe("/accounts");
    expect((await listAccounts(t.db, 1)).map((a) => a.name)).toEqual([
      "銀行",
      "つみたて",
    ]);
  });

  it("引き落とし口座は自分の使っている預金口座だけ", async () => {
    const mine = await createAccount(t.db, 1, input());
    const fund = await createAccount(t.db, 1, input({ kind: "fund" }));
    const theirs = await createAccount(t.db, other.id, input());
    for (const debit of [theirs.id, fund.id]) {
      const response = await run(
        newAccount.action,
        fakeContext({
          user: testUser,
          body: { ...form, debitAccountId: String(debit) },
        }),
      );
      expect(response?.status).toBe(422);
    }
    const ok = await run(
      newAccount.action,
      fakeContext({
        user: testUser,
        body: { ...form, debitAccountId: String(mine.id) },
      }),
    );
    expect(ok?.status).toBe(302);
  });

  it("預金でなくした口座は、ほかの口座の引き落とし口座から外れる", async () => {
    const { bank, fund } = await bankAndFund();
    await run(
      edit.action,
      fakeContext({
        user: testUser,
        params: { id: String(bank.id) },
        body: {
          name: "銀行",
          kind: "other",
          monthlyContribution: "",
          debitAccountId: "",
        },
      }),
    );
    expect((await getAccount(t.db, 1, fund.id))?.debitAccountId).toBeNull();
  });

  it("並び順を入れ替える", async () => {
    const a = await createAccount(t.db, 1, input({ name: "A" }));
    await createAccount(t.db, 1, input({ name: "B" }));
    const response = await run(
      accountList.actions.move,
      fakeContext({ user: testUser, body: { id: a.id, direction: "down" } }),
    );
    expect(succeeded(response)).toBe(true);
    expect((await listAccounts(t.db, 1)).map((x) => x.name)).toEqual([
      "B",
      "A",
    ]);
  });

  it("使わなくなった口座は入力画面に出ない（その月の記録があれば出す）", async () => {
    const { bank } = await bankAndFund();
    await run(
      detail.actions.archive,
      fakeContext({
        user: testUser,
        params: { id: String(bank.id) },
        body: { archived: true },
      }),
    );
    const rows = async (m: string) =>
      (
        (await run(
          month.loader,
          fakeContext({ user: testUser, params: { month: m } }),
        )) as unknown as { rows: { account: { name: string } }[] }
      ).rows.map((r) => r.account.name);
    expect(await rows("2026-12")).toEqual(["投信"]);
    await saveMonth(t.db, 1, "2026-11", [
      { accountId: bank.id, amount: 1, principal: null },
    ]);
    // 使わなくなった口座は後ろに並ぶ
    expect(await rows("2026-11")).toEqual(["投信", "銀行"]);
  });

  it("引き落とし口座を使わなくすると、積立元の引き落とし口座の設定が外れる", async () => {
    const { bank, fund } = await bankAndFund();
    await run(
      detail.actions.archive,
      fakeContext({
        user: testUser,
        params: { id: String(bank.id) },
        body: { archived: true },
      }),
    );
    expect((await getAccount(t.db, 1, fund.id))?.debitAccountId).toBeNull();
  });

  it("使わなくなった口座には、記録の無い月を書けない", async () => {
    const { bank } = await bankAndFund();
    await run(
      detail.actions.archive,
      fakeContext({
        user: testUser,
        params: { id: String(bank.id) },
        body: { archived: true },
      }),
    );
    const response = await run(
      month.action,
      fakeContext({
        user: testUser,
        params: { month: "2026-12" },
        body: { entries: [{ accountId: bank.id, amount: "1", principal: "" }] },
      }),
    );
    expect(response?.status).toBe(422);
    expect(await listAccountSnapshots(t.db, 1, bank.id)).toEqual([]);
  });

  it("消すと記録も消え、引き落とし口座の設定が外れる。他人の口座は消せない", async () => {
    const { bank, fund } = await bankAndFund();
    await saveMonth(t.db, 1, "2026-12", [
      { accountId: bank.id, amount: 1, principal: null },
    ]);
    const theirs = await createAccount(t.db, other.id, input());
    const denied = await run(
      detail.actions.delete,
      fakeContext({
        user: testUser,
        params: { id: String(theirs.id) },
        body: {},
      }),
    );
    expect(denied?.status).toBe(404);
    expect(await getAccount(t.db, other.id, theirs.id)).toBeDefined();

    const response = await run(
      detail.actions.delete,
      fakeContext({
        user: testUser,
        params: { id: String(bank.id) },
        body: {},
      }),
    );
    expect(response?.headers.get("location")).toBe("/accounts");
    expect(await getAccount(t.db, 1, bank.id)).toBeUndefined();
    expect(await listAccountSnapshots(t.db, 1, bank.id)).toEqual([]);
    expect((await getAccount(t.db, 1, fund.id))?.debitAccountId).toBeNull();
  });

  it("他人の口座の詳細・編集は 404", async () => {
    const theirs = await createAccount(t.db, other.id, input());
    for (const handler of [detail.loader, edit.loader]) {
      const response = await run(
        handler,
        fakeContext({ user: testUser, params: { id: String(theirs.id) } }),
      );
      expect(response?.status).toBe(404);
    }
  });

  it("詳細は user_id を渡さない", async () => {
    const { fund } = await bankAndFund();
    await saveMonth(t.db, 1, "2026-12", [
      { accountId: fund.id, amount: 600_000, principal: 530_000 },
    ]);
    const result = await run(
      detail.loader,
      fakeContext({ user: testUser, params: { id: String(fund.id) } }),
    );
    expect(keysOf(result)).not.toContain("userId");
    expect(keysOf(result)).toContain("gain");
  });
});
