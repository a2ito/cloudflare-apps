/**
 * 名前の票を返す。無ければ undefined。
 * 名前は利用者が決めるので、`votes[name]` と書くと constructor など
 * オブジェクトが継承している値を拾い、画面が描けなくなる。
 */
export function voteOf<T>(
  votes: Record<string, T>,
  name: string,
): T | undefined {
  return Object.hasOwn(votes, name) ? votes[name] : undefined;
}
