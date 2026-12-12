import { useState } from "react";
import { runAction } from "./run-action";

/**
 * ボタンやフォームからページアクションを呼ぶときの、実行中とエラー表示の状態。
 * run() は成功したら true を返す（フォームの入力を消すなどに使う）。
 */
export function useRunner() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(
    call: Parameters<typeof runAction>[0],
    fallback: string,
  ): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      const message = await runAction(call, fallback);
      setError(message);
      return message === null;
    } finally {
      setPending(false);
    }
  }

  return { pending, error, setError, run };
}
