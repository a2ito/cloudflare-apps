import type { Href } from "void/routes";

/**
 * 実行時に組み立てた URL（検索条件を付けたものなど）を、型付きルートの Href として扱う。
 * リンクの先は自分で組み立てたパスなので、型では確かめられない部分だけをここで引き受ける。
 */
export function asHref(url: string): Href {
  return url as Href;
}
