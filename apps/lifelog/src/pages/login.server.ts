import { defineHandler } from "void";
import type { InferProps } from "void";
import { requireUser } from "@/server/session";

/** better-auth が errorCallbackURL に付けて返すエラーコード */
const ERROR_MESSAGES: Record<string, string> = {
  // 許可リストに無い（databaseHooks.user.create.before が弾いた）
  unable_to_create_user: "このアカウントにはログインが許可されていません",
  // Google の同意画面でキャンセルした
  access_denied: "ログインがキャンセルされました",
  // Google のアカウントがメール確認済みでない
  email_not_verified:
    "メールアドレスが確認されていない Google アカウントではログインできません",
  // state Cookie が無い・一致しない（期限切れ、別タブでやり直したなど）
  state_mismatch: "ログインの有効期限が切れました。もう一度お試しください",
  state_not_found: "ログインの有効期限が切れました。もう一度お試しください",
  // Google からの戻りの形が不正（URL を手で開いたなど）
  invalid_callback_request:
    "ログインの手順が正しくありません。もう一度お試しください",
  Default: "ログインに失敗しました。もう一度お試しください",
};

export type Props = InferProps<typeof loader>;

/** ログイン済みなら記録の画面へ。better-auth が付けて戻すエラーコードを文言にする */
export const loader = defineHandler(async (c) => {
  if (await requireUser(c)) return c.redirect("/");
  // 以前は写真を 1 年間ブラウザに持たせていた。ログアウトのほか、期限切れや許可リストから外れた人も
  // ここに来るので、残っている写真を捨てさせる
  c.header("clear-site-data", '"cache"');
  const error = c.req.query("error");
  return {
    message: error ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.Default) : null,
  };
});
