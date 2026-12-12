import { EDITOR, OWNER, STRANGER, userOf } from "@/test/context";

export { EDITOR, OWNER, STRANGER };

/** 別の人として操作するときに差し替える。家系図の権限はメールで決まるので、id は固定でよい */
let email = OWNER;

export function actAs(next: string): void {
  email = next;
}

/** いま操作している人（アクションの第 1 引数に渡す） */
export function currentUser() {
  return userOf(email);
}
