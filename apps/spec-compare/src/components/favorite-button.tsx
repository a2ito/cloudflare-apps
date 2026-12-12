import { ActionButton, ActionForm, type ActionTarget } from "./ui";

/**
 * 比較表の行と商品ページで使う ☆ ボタン。押すとお気に入りを付け外しする。
 * アクションは置いてあるページの .server.ts にあるので、送り先は呼び出し側が決める
 */
export function FavoriteButton({
  id,
  favorite,
  target,
}: {
  id: number;
  favorite: boolean;
  target: ActionTarget;
}) {
  return (
    <ActionForm {...target} className="flex-none">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="favorite" value={favorite ? "0" : "1"} />
      <FavoriteToggle favorite={favorite} />
    </ActionForm>
  );
}

function FavoriteToggle({ favorite }: { favorite: boolean }) {
  const label = favorite ? "お気に入りから外す" : "お気に入りに追加";
  return (
    <ActionButton
      aria-label={label}
      aria-pressed={favorite}
      title={label}
      className={`rounded px-1 text-lg leading-none hover:bg-zinc-100 dark:hover:bg-zinc-800 ${favorite ? "text-amber-500" : "text-zinc-300 dark:text-zinc-600"}`}
    >
      {favorite ? "★" : "☆"}
    </ActionButton>
  );
}
