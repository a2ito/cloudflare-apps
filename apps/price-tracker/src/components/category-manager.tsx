import { action } from "@void/react";
import type { Category } from "@/db/schema";
import type { SendAction } from "@/lib/use-action";
import {
  ActionForm,
  ConfirmForm,
  DangerButton,
  inputClass,
  SubmitButton,
} from "./ui";

/** 画面に要る列だけ（loader が詰め替えて渡す） */
type CategoryOption = Pick<Category, "id" | "name">;

function RenameRow({ category }: { category: CategoryOption }) {
  const rename: SendAction = (data) => action("/categories?rename", { data });
  const remove: SendAction = (data) => action("/categories?delete", { data });

  return (
    <li className="space-y-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <ActionForm
          send={rename}
          successMessage="変更しました"
          className="flex-1 space-y-2"
        >
          <div className="flex items-center gap-2">
            <input type="hidden" name="id" value={category.id} />
            <input
              name="name"
              defaultValue={category.name}
              required
              maxLength={50}
              className={inputClass}
            />
            <SubmitButton pendingText="…">変更</SubmitButton>
          </div>
        </ActionForm>
        <ConfirmForm
          send={remove}
          message={`「${category.name}」を削除しますか？\n所属する商品は「未分類」になります。`}
        >
          <input type="hidden" name="id" value={category.id} />
          <DangerButton>削除</DangerButton>
        </ConfirmForm>
      </div>
    </li>
  );
}

export function CategoryManager({
  categories,
}: {
  categories: CategoryOption[];
}) {
  const create: SendAction = (data) => action("/categories?create", { data });

  return (
    <div className="space-y-6">
      <ActionForm
        send={create}
        successMessage="追加しました"
        // 追加できたら欄を空にして、続けて追加できるようにする
        onSuccess={(form) => form.reset()}
        className="space-y-2"
      >
        <div className="flex gap-2">
          <input
            name="name"
            required
            maxLength={50}
            placeholder="新しいカテゴリ名"
            className={inputClass}
          />
          <SubmitButton pendingText="…">追加</SubmitButton>
        </div>
      </ActionForm>

      {categories.length === 0 ? (
        <p className="text-sm text-zinc-500">カテゴリはまだありません</p>
      ) : (
        <ul className="space-y-2">
          {categories.map((c) => (
            <RenameRow key={c.id} category={c} />
          ))}
        </ul>
      )}
    </div>
  );
}
