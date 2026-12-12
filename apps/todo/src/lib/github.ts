/**
 * todo に付ける GitHub の組織・リポジトリ。
 *
 * 入力欄は 1 つにして、"org"・"org/repo"・GitHub の URL のどれでも受ける。
 * モバイルで欄を 2 つ行き来させないためと、ブラウザで開いている URL をそのまま貼れるようにするため。
 */

export type GithubRef = { owner: string; repo: string | null };

/** GitHub のユーザ名・組織名の規則（英数字とハイフン、先頭はハイフン以外、39 文字まで） */
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
/** リポジトリ名の規則（英数字と . _ -、100 文字まで）。"." と ".." は作れない */
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

export type GithubParseResult =
  { ok: true; value: GithubRef | null } | { ok: false; error: string };

/**
 * 入力を組織とリポジトリに分ける。空欄は紐付けなし（value: null）。
 * URL は github.com のものだけ受け、/issues/1 のような続きは捨てる。
 */
export function parseGithubRef(raw: string): GithubParseResult {
  let text = raw.trim();
  if (text === "") return { ok: true, value: null };

  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/(.*)$/i.exec(text);
  if (url) text = url[1];
  else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text))
    return {
      ok: false,
      error: "GitHub の URL か「組織/リポジトリ」で入力してください",
    };

  const [owner = "", repoRaw, ...rest] = text
    .replace(/[?#].*$/, "")
    .split("/")
    .filter((part) => part !== "");
  // URL の /issues/1 などは捨てるが、手入力の "a/b/c" は打ち間違いとして弾く
  if (!url && rest.length > 0)
    return {
      ok: false,
      error: "GitHub は「組織/リポジトリ」の形で入力してください",
    };

  if (!OWNER.test(owner))
    return { ok: false, error: "GitHub の組織名が正しくありません" };
  const repo = repoRaw?.replace(/\.git$/i, "");
  if (repo === undefined || repo === "")
    return { ok: true, value: { owner, repo: null } };
  if (!REPO.test(repo) || repo === "." || repo === "..")
    return { ok: false, error: "GitHub のリポジトリ名が正しくありません" };
  return { ok: true, value: { owner, repo } };
}

/** 画面に出す・入力欄に戻す形（"org" か "org/repo"） */
export function formatGithubRef(ref: GithubRef): string {
  return ref.repo ? `${ref.owner}/${ref.repo}` : ref.owner;
}

/** GitHub の組織・リポジトリのページ */
export function githubUrl(ref: GithubRef): string {
  return `https://github.com/${encodeURIComponent(ref.owner)}${
    ref.repo ? `/${encodeURIComponent(ref.repo)}` : ""
  }`;
}
