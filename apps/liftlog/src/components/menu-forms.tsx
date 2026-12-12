import { useForm } from "@void/react";
import { useState } from "react";
import type { Exercise } from "@/db/schema";
import { useHydrated } from "@/lib/use-hydrated";
import { FormFooter } from "./form-footer";
import { inputClass } from "./ui";

/** メニューを追加する。続けて何個も作るので、保存できたら欄を空にする */
export function AddMenuForm({ placeholder }: { placeholder: string }) {
  const hydrated = useHydrated();
  const [added, setAdded] = useState("");
  const form = useForm(
    "/plan?addMenu",
    { name: "" },
    { resetOnSuccess: true, throwOnError: false },
  );

  return (
    <form
      action={(formData) => {
        setAdded(form.data.name.trim());
        form.post(formData);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input
        name="name"
        value={form.data.name}
        onChange={(e) => form.setData("name", e.target.value)}
        required
        maxLength={30}
        placeholder={placeholder}
        aria-label="メニュー名"
        className={`${inputClass} min-w-0 flex-1`}
      />
      <FormFooter
        label="メニューを追加"
        disabled={!hydrated || form.pending}
        error={form.error}
        message={form.wasSuccessful ? `${added} を追加しました` : null}
      />
    </form>
  );
}

/**
 * メニューに種目を入れる。入れられる種目は入れるたびに変わるので、呼び出し側で
 * 選べる種目の組を key にして作り直す（選択中の値が選択肢から消えたままにならないように）。
 */
export function AddMenuItemForm({
  menuId,
  menuName,
  addable,
}: {
  menuId: number;
  menuName: string;
  addable: readonly Pick<Exercise, "id" | "name">[];
}) {
  const hydrated = useHydrated();
  const form = useForm(
    "/plan?addMenuItem",
    {
      menuId: String(menuId),
      exerciseId: String(addable[0]?.id ?? ""),
    },
    { throwOnError: false },
  );

  return (
    <form action={form.post} className="flex flex-wrap items-center gap-2">
      <select
        name="exerciseId"
        value={form.data.exerciseId}
        onChange={(e) => form.setData("exerciseId", e.target.value)}
        aria-label={`${menuName} に入れる種目`}
        className={`${inputClass} min-w-0 flex-1`}
      >
        {addable.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
      <FormFooter
        label="入れる"
        disabled={!hydrated || form.pending}
        error={form.error}
        message={form.wasSuccessful ? "種目を入れました" : null}
      />
    </form>
  );
}
