import { describe, expect, it } from "vitest";
import type { LedgerAccount, LedgerSnapshot } from "./ledger";
import { prefillMonth } from "./prefill";

const bank: LedgerAccount = {
  id: 1,
  kind: "cash",
  archived: false,
  monthlyContribution: null,
  debitAccountId: null,
};
const fund: LedgerAccount = {
  id: 2,
  kind: "fund",
  archived: false,
  monthlyContribution: 30000,
  debitAccountId: 1,
};

const snap = (
  accountId: number,
  month: string,
  amount: number,
  principal: number | null = null,
): LedgerSnapshot => ({ accountId, month, amount, principal });

describe("prefillMonth", () => {
  it("前月の評価額と元本に積立額を足し、引き落とし口座から引く", () => {
    const rows = prefillMonth(
      "2026-12",
      [bank, fund],
      [snap(1, "2026-11", 1_000_000), snap(2, "2026-11", 530_000, 500_000)],
    );
    expect(rows).toEqual([
      {
        accountId: 1,
        amount: 970_000,
        principal: null,
        saved: false,
        adjustment: -30_000,
        principalAdjustment: 0,
      },
      {
        accountId: 2,
        amount: 560_000,
        principal: 530_000,
        saved: false,
        adjustment: 30_000,
        principalAdjustment: 30_000,
      },
    ]);
  });

  it("記録の無い月が挟まったら、経った月数ぶん積み立てる", () => {
    const [, fundRow] = prefillMonth(
      "2027-02",
      [bank, fund],
      [snap(2, "2026-11", 530_000, 500_000)],
    );
    expect(fundRow).toMatchObject({
      amount: 620_000,
      principal: 590_000,
      adjustment: 90_000,
    });
  });

  it("この月の記録があれば、その値をそのまま出す（積立は足さない）", () => {
    const [, fundRow] = prefillMonth(
      "2026-12",
      [bank, fund],
      [
        snap(2, "2026-11", 530_000, 500_000),
        snap(2, "2026-12", 555_000, 530_000),
      ],
    );
    expect(fundRow).toEqual({
      accountId: 2,
      amount: 555_000,
      principal: 530_000,
      saved: true,
      adjustment: 0,
      principalAdjustment: 0,
    });
  });

  it("前の記録が無い口座は空欄（積立も足さない）", () => {
    const [bankRow, fundRow] = prefillMonth("2026-12", [bank, fund], []);
    expect(bankRow).toMatchObject({ amount: null, adjustment: 0 });
    expect(fundRow).toMatchObject({ amount: null, principal: null });
  });

  it("元本を記録していない口座は、評価額だけ積み立てる", () => {
    const [, fundRow] = prefillMonth(
      "2026-12",
      [bank, fund],
      [snap(2, "2026-11", 530_000)],
    );
    expect(fundRow).toMatchObject({
      amount: 560_000,
      principal: null,
      principalAdjustment: 0,
    });
  });

  it("後の月の記録は引き継がない（過去の月を開き直したとき）", () => {
    const [bankRow] = prefillMonth(
      "2026-10",
      [bank],
      [snap(1, "2026-09", 100), snap(1, "2026-11", 999)],
    );
    expect(bankRow).toMatchObject({ amount: 100, saved: false });
  });

  it("使わなくなった口座は、この月の記録があるときだけ出す。積立も引き落としもしない", () => {
    const archivedFund = { ...fund, archived: true };
    const rows = prefillMonth(
      "2026-12",
      [bank, archivedFund],
      [snap(1, "2026-11", 1_000_000), snap(2, "2026-11", 530_000, 500_000)],
    );
    expect(rows).toEqual([
      expect.objectContaining({ accountId: 1, amount: 1_000_000 }),
    ]);
    expect(
      prefillMonth("2026-11", [bank, archivedFund], [snap(2, "2026-11", 1)]),
    ).toEqual([
      expect.objectContaining({ accountId: 1, amount: null }),
      expect.objectContaining({ accountId: 2, amount: 1, saved: true }),
    ]);
  });

  it("投資でない口座に積立額が残っていても足さない", () => {
    const [row] = prefillMonth(
      "2026-12",
      [{ ...bank, monthlyContribution: 10_000 }],
      [snap(1, "2026-11", 100)],
    );
    expect(row).toMatchObject({ amount: 100, adjustment: 0 });
  });
});
