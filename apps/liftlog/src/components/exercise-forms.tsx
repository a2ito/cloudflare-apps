import { useForm } from "@void/react";
import { useState } from "react";
import type { ExerciseView } from "@/lib/view";
import { useHydrated } from "@/lib/use-hydrated";
import { emptyExercise, ExerciseFields } from "./exercise-fields";
import { FormFooter } from "./form-footer";

/** 種目を追加する。続けて何種目も入れるので、保存できたら欄を空にする */
export function AddExerciseForm() {
  const hydrated = useHydrated();
  const [added, setAdded] = useState("");
  const form = useForm("/plan?addExercise", emptyExercise, {
    resetOnSuccess: true,
    // 入力の誤り（422）は form.error に入る。ログイン切れなど他の失敗も画面に出す
    throwOnError: false,
  });

  return (
    <form
      action={(formData) => {
        // 保存後は欄が空になるので、メッセージに出す名前を送る時点で覚えておく
        setAdded(form.data.name.trim());
        form.post(formData);
      }}
      className="space-y-3"
    >
      <ExerciseFields data={form.data} setData={form.setData} />
      <FormFooter
        label="追加"
        disabled={!hydrated || form.pending}
        error={form.error}
        message={form.wasSuccessful ? `${added} を追加しました` : null}
      />
    </form>
  );
}

/** 種目の目標を書き換える */
export function EditExerciseForm({ exercise }: { exercise: ExerciseView }) {
  const hydrated = useHydrated();
  const [saved, setSaved] = useState("");
  const form = useForm(
    "/plan?updateExercise",
    {
      id: String(exercise.id),
      name: exercise.name,
      weight: String(exercise.weight),
      targetReps: String(exercise.targetReps),
      targetSets: String(exercise.targetSets),
      increment: String(exercise.increment),
    },
    { throwOnError: false },
  );

  return (
    <form
      action={(formData) => {
        setSaved(form.data.name.trim());
        form.post(formData);
      }}
      className="flex-1 space-y-3"
    >
      <ExerciseFields data={form.data} setData={form.setData} />
      <FormFooter
        label="保存"
        disabled={!hydrated || form.pending}
        error={form.error}
        message={form.wasSuccessful ? `${saved} を更新しました` : null}
      />
    </form>
  );
}
