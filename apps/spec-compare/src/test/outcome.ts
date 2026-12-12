import type { ActionOutcome } from "@/lib/form";

/** 画面を移すアクション（redirect を返すもの）を実行し、移り先を返す。移らなければ失敗させる */
export async function expectRedirect(
  run: () => Promise<ActionOutcome>,
): Promise<string> {
  const outcome = await run();
  if ("redirect" in outcome) return outcome.redirect;
  throw new Error(`redirect が返りませんでした: ${JSON.stringify(outcome)}`);
}

/** 入力の誤りなどで断られたアクションのメッセージを返す。断られなければ失敗させる */
export function errorOf(outcome: ActionOutcome): string {
  if ("error" in outcome) return outcome.error;
  throw new Error(`error が返りませんでした: ${JSON.stringify(outcome)}`);
}
