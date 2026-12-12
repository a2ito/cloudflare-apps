import { Spinner } from "./spinner";

/**
 * <Link> の子に置くと、遷移待ちの間だけぐるぐるが見える。
 * pending は Link の子の関数が受け取る状態（`{({ pending }) => ...}`）。
 *
 * 場所は常に確保して、出たり消えたりで文字がずれないようにする
 * （インライン表示はレイアウトのズレを起こしやすい）。
 * 先読みが済んでいる遷移では pending にならないので、何も出ない。
 */
export function LinkPending({
  pending,
  className = "",
}: {
  pending: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center transition-opacity ${
        pending ? "opacity-100" : "opacity-0"
      } ${className}`}
    >
      <Spinner />
    </span>
  );
}
