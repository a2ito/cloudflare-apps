/**
 * フォームの結果。誤り（form.error）を優先し、無ければ直前に成功したときの文言を出す。
 * 成功の文言は呼び出し側が持つ（作ったセット名や登録した件数を入れるため）。
 */
export function FormMessage({
  error,
  success,
}: {
  error: string | null | undefined;
  success: string | null;
}) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p
        role="status"
        className="text-sm text-emerald-600 dark:text-emerald-400"
      >
        {success}
      </p>
    );
  }
  return null;
}
