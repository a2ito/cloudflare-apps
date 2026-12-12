/** @void/react の action() の戻り値のうち、ここで見る部分 */
type Reply = { ok: true } | { ok: false; error: { message: string } };

/**
 * ページアクションを呼び、利用者に見せるメッセージを返す。成功なら null。
 *
 * action() は、入力の誤りや対象が無いとき（4xx の一部）は ok: false で返すが、
 * 認証の失敗・サーバの失敗・通信の失敗は投げる。どちらも画面に出せるメッセージにして、
 * 未処理の rejection にしない。
 */
export async function runAction(
  call: () => Promise<Reply>,
  fallback: string,
): Promise<string | null> {
  try {
    const reply = await call();
    return reply.ok ? null : reply.error.message || fallback;
  } catch (error) {
    // 認証・サーバ・通信の失敗。画面には代わりの文言を出し、原因はコンソールに残す
    console.error(fallback, error);
    return fallback;
  }
}
