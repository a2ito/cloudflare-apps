import type { Account } from "@/db/schema";
import type { AccountInput } from "@/lib/account-input";
import { debitCandidates } from "@/server/views";

/**
 * 引き落とし口座が、持ち主の使っている預金口座か確かめる（他人の口座や、自分自身を指させない）。
 * 誤りのメッセージを返す。問題なければ null。
 */
export function checkDebitAccount(
  input: AccountInput,
  owned: readonly Account[],
  selfId: number | null,
): string | null {
  if (input.debitAccountId === null) return null;
  const allowed = debitCandidates(owned, selfId).some(
    (a) => a.id === input.debitAccountId,
  );
  return allowed
    ? null
    : "引き落とし口座は、使っている預金口座から選んでください";
}
