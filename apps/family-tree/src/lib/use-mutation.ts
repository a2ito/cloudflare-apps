import { type ActionResult, isVoidActionError, useRouter } from "@void/react";
import { useState } from "react";
import {
  type ActionDone,
  type ActionState,
  initialActionState,
} from "@/lib/form";

/** フォームの入力（名前と文字列の組） */
export type ActionData = Record<string, string>;

/** form 要素の入力を、アクションに送る形にする（ファイルなど文字列でないものは送らない） */
export function formValues(form: HTMLFormElement): ActionData {
  const values: ActionData = {};
  for (const [key, value] of new FormData(form).entries())
    if (typeof value === "string") values[key] = value;
  return values;
}

const NETWORK_ERROR = "通信に失敗しました。もう一度お試しください";
const SIGNED_OUT =
  "ログインが切れました。ページを読み込み直して、ログインし直してください";

/** 投げられた失敗を、画面に出す文言にする。401 だけはログインし直しを促す */
export function errorMessage(error: unknown): string {
  return isVoidActionError(error) && error.status === 401
    ? SIGNED_OUT
    : NETWORK_ERROR;
}

/**
 * ページのアクション（`action()`）を呼ぶフォーム・ボタン用の状態。
 *
 * - 断られたとき（入力の誤り・権限なし）は、サーバが返したメッセージを state.error に入れる
 * - 通信の失敗や 5xx で投げられたときも、未処理の rejection にせず state.error に入れる
 * - 結果（ActionDone）を返すアクションは、Void が loader を読み直さないので、ここで読み直してから
 *   onDone を呼ぶ。リダイレクトするアクションは結果が無く、Void が移動させる
 */
export function useMutation<T extends ActionDone | undefined>(
  call: (data: ActionData) => Promise<ActionResult<unknown, T>>,
  onDone?: (done: T | undefined) => void,
) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>(initialActionState);
  const [pending, setPending] = useState(false);

  const run = async (data: ActionData): Promise<void> => {
    setPending(true);
    setState(initialActionState);
    try {
      const reply = await call(data);
      if (!reply.ok) {
        setState({ error: reply.error.message });
        return;
      }
      const done = reply.result;
      if (done) await router.refresh({ resolveOn: "data" });
      setState(done?.message ? { success: done.message } : initialActionState);
      onDone?.(done);
    } catch (error) {
      console.error(error);
      setState({ error: errorMessage(error) });
    } finally {
      setPending(false);
    }
  };

  return { state, pending, run };
}
