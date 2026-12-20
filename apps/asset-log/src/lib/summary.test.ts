import { describe, expect, it } from "vitest";
import type { LedgerAccount, LedgerSnapshot } from "./ledger";
import { summarize } from "./summary";

const account = (
  id: number,
  kind: LedgerAccount["kind"],
  archived = false,
): LedgerAccount => ({
  id,
  kind,
  archived,
  monthlyContribution: null,
  debitAccountId: null,
});

const snap = (
  accountId: number,
  month: string,
  amount: number,
  principal: number | null = null,
): LedgerSnapshot => ({ accountId, month, amount, principal });

describe("summarize", () => {
  it("記録が無ければ空", () => {
    expect(summarize([account(1, "cash")], [])).toEqual({
      history: [],
      latest: null,
    });
  });

  it("資産から負債を引いて純資産にし、記録の無い月は前の記録を引き継ぐ", () => {
    const { history, latest } = summarize(
      [account(1, "cash"), account(2, "fund"), account(3, "liability")],
      [
        snap(1, "2026-10", 1_000_000),
        snap(2, "2026-10", 500_000, 450_000),
        snap(3, "2026-10", 300_000),
        // 11 月は銀行だけ入れ、12 月は投信だけ入れた
        snap(1, "2026-11", 1_100_000),
        snap(2, "2026-12", 600_000, 500_000),
      ],
    );
    expect(history.map((p) => [p.month, p.netWorth])).toEqual([
      ["2026-10", 1_200_000],
      ["2026-11", 1_300_000],
      ["2026-12", 1_400_000],
    ]);
    expect(latest).toMatchObject({
      month: "2026-12",
      assets: 1_700_000,
      liabilities: 300_000,
      netWorth: 1_400_000,
      change: 100_000,
      gain: 100_000,
      gainRate: 0.2,
    });
  });

  it("使わなくなった口座は最後の記録の月までしか数えない", () => {
    const { history } = summarize(
      [account(1, "cash"), account(2, "cash", true)],
      [
        snap(1, "2026-10", 100),
        snap(2, "2026-10", 50),
        snap(1, "2026-11", 100),
      ],
    );
    expect(history.map((p) => p.netWorth)).toEqual([150, 100]);
  });

  it("元本を記録した口座が無ければ含み益は null。最初の月は増減も null", () => {
    const { latest } = summarize(
      [account(1, "fund")],
      [snap(1, "2026-12", 100)],
    );
    expect(latest).toMatchObject({ change: null, gain: null, gainRate: null });
  });

  it("配分は負債とマイナスを除いた資産の割合で、多い順", () => {
    const { latest } = summarize(
      [
        account(1, "cash"),
        account(2, "fund"),
        account(3, "fund"),
        account(4, "liability"),
        account(5, "other"),
      ],
      [
        snap(1, "2026-12", 250),
        snap(2, "2026-12", 500),
        snap(3, "2026-12", 250),
        snap(4, "2026-12", 9999),
        snap(5, "2026-12", -10),
      ],
    );
    expect(latest?.allocation).toEqual([
      { kind: "fund", amount: 750, ratio: 0.75 },
      { kind: "cash", amount: 250, ratio: 0.25 },
    ]);
  });
});
