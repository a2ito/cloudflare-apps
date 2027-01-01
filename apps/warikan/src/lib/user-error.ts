/**
 * 利用者に見せてよいメッセージを持つエラー。画面の操作（ページアクション）が返す。
 * 旧版は Server Action が Error を投げ、画面が message を出していた。
 * status は、入力の誤りなら 422、対象が無ければ 404、回数の上限なら 429。
 */
export class UserError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 422 | 429 = 422,
  ) {
    super(message);
    this.name = "UserError";
  }
}
