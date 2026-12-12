/**
 * 書き込みの結果。ページアクション（src/server/action.ts）がこれを HTTP の応答にする。
 * - ok: 成功。redirect があればその画面へ移る。なければ Void が loader を読み直して画面を更新する
 * - error: 入力の誤りなど、利用者に見せる文言。422 のテキストで返り、画面がそのまま出す
 */
export type ActionResult =
  { ok: true; redirect?: string } | { ok: false; error: string };

export const succeed = (redirect?: string): ActionResult =>
  redirect === undefined ? { ok: true } : { ok: true, redirect };

export const fail = (error: string): ActionResult => ({ ok: false, error });
