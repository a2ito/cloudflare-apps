/**
 * 操作（投票など）を送っている間かどうか。
 * Void は画面を読み直すと、送信中の操作を中断する。中断されると届いたかどうかが分からず、
 * 画面の選択とサーバーの票がずれるので、送信中は読み直さない。
 */
let sending = 0;

export async function whileSending<T>(send: () => Promise<T>): Promise<T> {
  sending += 1;
  try {
    return await send();
  } finally {
    sending -= 1;
  }
}

/** 送信中でなければ読み直す。送信が成功すれば Void が読み直すので、飛ばした分は取り返さなくてよい */
export function refreshUnlessSending(refresh: () => unknown): void {
  if (sending === 0) void refresh();
}
