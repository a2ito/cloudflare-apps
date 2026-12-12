import { action } from "@void/react";
import { useHydrated } from "@/lib/use-hydrated";
import { useRunner } from "@/lib/use-runner";

export function DeleteGroupButton({
  groupId,
  groupName,
}: {
  groupId: string;
  groupName: string;
}) {
  const hydrated = useHydrated();
  const { pending, error, run } = useRunner();

  async function handleDelete() {
    if (
      !window.confirm(
        `「${groupName}」を削除します。元に戻せません。よろしいですか？`,
      )
    ) {
      return;
    }
    // 成功するとアクションのリダイレクトで一覧へ移る
    await run(
      () => action("/admin/g/[id]?delete", { params: { id: groupId } }),
      "削除に失敗しました",
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void handleDelete()}
        disabled={!hydrated || pending}
        className="rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold px-4 py-2 transition-colors disabled:opacity-50"
      >
        {pending ? "削除しています…" : "このグループを削除"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-500">
          {error}
        </p>
      )}
    </div>
  );
}
