import { type FormEvent, useCallback, useState } from "react";

/** フォームの値。入力欄は文字列、写真は File（空の File も含む） */
export type FormValues = Record<string, string | File>;

/** @void/react の action() の応答のうち、ここで使う部分 */
export type ActionReply =
  { ok: true } | { ok: false; error: { message: string } };

/** action() を 1 回呼ぶ関数。URL と params を型の付いたまま呼び出し側に閉じ込める */
export type SendAction = (values: FormValues) => Promise<ActionReply>;

/** FormData を action() に渡せる形にする（同じ名前が複数あれば後のものが残る。このアプリには無い） */
export function formValues(formData: FormData): FormValues {
  const values: FormValues = {};
  for (const [key, value] of formData.entries()) values[key] = value;
  return values;
}

type Options = {
  /** 送る前に確かめる。取り消されたら送らない（削除など） */
  confirm?: string;
  /** 成功したあと。画面は Void が loader を読み直して更新する */
  onSuccess?: (form: HTMLFormElement) => void;
};

/**
 * フォームを action() で送る。結果は pending / error / succeeded で返す。
 *
 * - action() が ok でないとき（入力の誤り・ログイン切れ）は、サーバの文言を error に入れる
 * - 通信の失敗で action() が throw したときも error に入れる（未処理の rejection にしない）
 * - 送信ボタンは、ハイドレーションが済むまで無効にすること（JS で受ける作りのため、
 *   ハイドレーション前に送ると標準の GET 送信になり、入力と写真が消える）。SubmitButton が行う
 */
export function useActionForm(send: SendAction, options: Options = {}) {
  const { confirm, onSuccess } = options;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (confirm !== undefined && !window.confirm(confirm)) return;

      setPending(true);
      setError(null);
      setSucceeded(false);
      try {
        const reply = await send(formValues(new FormData(form)));
        if (!reply.ok) {
          setError(reply.error.message);
          return;
        }
        setSucceeded(true);
        onSuccess?.(form);
      } catch (cause) {
        // 通信の失敗など。原因はコンソールに残し、画面には再試行を促す文言を出す
        console.error("送信に失敗しました", cause);
        setError("通信に失敗しました。もう一度お試しください");
      } finally {
        setPending(false);
      }
    },
    [send, confirm, onSuccess],
  );

  return { onSubmit, pending, error, succeeded };
}
