import {
  MAX_INCREMENT,
  MAX_REPS,
  MAX_SETS,
  MAX_WEIGHT,
  WEIGHT_STEP,
} from "@/lib/limits";
import { inputClass } from "./ui";

/** 種目のフォームの値。欄はすべて文字列で持つ（送るときもそのまま） */
export type ExerciseDraft = {
  name: string;
  weight: string;
  targetReps: string;
  targetSets: string;
  increment: string;
};

export type ExerciseField = keyof ExerciseDraft;

/** 追加フォームの初期値。上げ幅だけ、よく使う 2.5kg を入れておく */
export const emptyExercise: ExerciseDraft = {
  name: "",
  weight: "",
  targetReps: "",
  targetSets: "",
  increment: "2.5",
};

function NumberField({
  label,
  unit,
  ...rest
}: {
  label: string;
  unit: string;
} & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 text-xs text-zinc-500">
      {label}
      <span className="flex items-center gap-1">
        <input
          type="number"
          required
          className={`${inputClass} w-20 text-right text-base text-zinc-900 dark:text-zinc-100`}
          {...rest}
        />
        {unit}
      </span>
    </label>
  );
}

/** 種目の追加と編集で共通の欄。値は useForm が持つので、呼び出し側から受ける */
export function ExerciseFields({
  data,
  setData,
}: {
  data: ExerciseDraft;
  setData: (field: ExerciseField, value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <input
        name="name"
        value={data.name}
        onChange={(e) => setData("name", e.target.value)}
        required
        maxLength={50}
        placeholder="種目名（例: ベンチプレス）"
        aria-label="種目名"
        className={`${inputClass} w-full`}
      />
      <div className="flex flex-wrap gap-3">
        <NumberField
          label="重量"
          name="weight"
          unit="kg"
          min={0}
          max={MAX_WEIGHT}
          step={WEIGHT_STEP}
          inputMode="decimal"
          value={data.weight}
          onChange={(e) => setData("weight", e.target.value)}
        />
        <NumberField
          label="回数"
          name="targetReps"
          unit="回"
          min={1}
          max={MAX_REPS}
          step={1}
          inputMode="numeric"
          value={data.targetReps}
          onChange={(e) => setData("targetReps", e.target.value)}
        />
        <NumberField
          label="セット"
          name="targetSets"
          unit="セット"
          min={1}
          max={MAX_SETS}
          step={1}
          inputMode="numeric"
          value={data.targetSets}
          onChange={(e) => setData("targetSets", e.target.value)}
        />
        <NumberField
          label="上げ幅"
          name="increment"
          unit="kg"
          min={0}
          max={MAX_INCREMENT}
          step={WEIGHT_STEP}
          inputMode="decimal"
          value={data.increment}
          onChange={(e) => setData("increment", e.target.value)}
        />
      </div>
    </div>
  );
}
