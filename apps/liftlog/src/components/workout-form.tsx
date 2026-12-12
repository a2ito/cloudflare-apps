import { useForm } from "@void/react";
import type { MenuWithExercises } from "@/db/queries";
import { MAX_REPS, MAX_WEIGHT, WEIGHT_STEP } from "@/lib/limits";
import { formatWeight } from "@/lib/training";
import { useHydrated } from "@/lib/use-hydrated";
import { repsField, weightField } from "@/lib/workout-form";
import { FormFooter } from "./form-footer";
import { inputClass } from "./ui";

/** 予定の重量と回数を入れた初期値。欄名（weight:<種目 ID>:<セット番号>）をキーにした平らな文字列 */
function plannedValues(
  menu: MenuWithExercises,
  day: string,
): Record<string, string> {
  const values: Record<string, string> = {
    menuId: String(menu.id),
    performedOn: day,
  };
  for (const exercise of menu.exercises) {
    for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber++) {
      values[weightField(exercise.id, setNumber)] = String(exercise.weight);
      values[repsField(exercise.id, setNumber)] = String(exercise.targetReps);
    }
  }
  return values;
}

/**
 * 今日のメニューの実績入力。記録できたらサーバが「/」へ戻す（次のメニューに進む）。
 * 呼び出し側でメニューと記録の数を key にして作り直し、入力を持ち越さない。
 */
export function WorkoutForm({
  menu,
  day,
}: {
  menu: MenuWithExercises;
  day: string;
}) {
  const hydrated = useHydrated();
  const form = useForm("/?record", plannedValues(menu, day), {
    throwOnError: false,
  });

  return (
    <form action={form.post} className="space-y-5">
      <p className="text-xs text-zinc-500">
        予定の値が入っています。できた回数に直して記録してください（回数を空にしたセットは記録しません）
      </p>
      {menu.exercises.map((exercise) => (
        <fieldset key={exercise.id} className="space-y-2">
          <legend className="mb-1 font-semibold">
            {exercise.name}
            <span className="ml-2 text-sm font-normal text-zinc-500">
              {formatWeight(exercise.weight)} × {exercise.targetReps}回 ×{" "}
              {exercise.targetSets}セット
            </span>
          </legend>
          {Array.from({ length: exercise.targetSets }, (_, i) => i + 1).map(
            (setNumber) => {
              const weightKey = weightField(exercise.id, setNumber);
              const repsKey = repsField(exercise.id, setNumber);
              return (
                <div
                  key={setNumber}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="w-12 text-zinc-500">{setNumber}セット</span>
                  <input
                    name={weightKey}
                    value={form.data[weightKey] ?? ""}
                    onChange={(e) => form.setData(weightKey, e.target.value)}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={MAX_WEIGHT}
                    step={WEIGHT_STEP}
                    aria-label={`${exercise.name} ${setNumber}セット目の重量`}
                    className={`${inputClass} w-24 text-right`}
                  />
                  kg ×
                  <input
                    name={repsKey}
                    value={form.data[repsKey] ?? ""}
                    onChange={(e) => form.setData(repsKey, e.target.value)}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_REPS}
                    step={1}
                    aria-label={`${exercise.name} ${setNumber}セット目の回数`}
                    className={`${inputClass} w-20 text-right`}
                  />
                  回
                </div>
              );
            },
          )}
        </fieldset>
      ))}
      <FormFooter
        label="記録する"
        disabled={!hydrated || form.pending}
        error={form.error}
      />
    </form>
  );
}
