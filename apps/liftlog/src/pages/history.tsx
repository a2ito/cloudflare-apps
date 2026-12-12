import { ActionButton } from "@/components/action-button";
import { deleteButtonClass } from "@/components/ui";
import { WorkoutCard } from "@/components/workout-card";
import type { Props } from "./history.server";

export default function HistoryPage({ workouts }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-lg font-bold">履歴</h1>
      <p className="text-xs text-zinc-500">
        赤い数字は目標回数に届かなかったセット。記録を消しても、上がった重量は戻りません（目標の画面で直してください）
      </p>
      {workouts.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          まだ記録がありません
        </p>
      ) : (
        workouts.map((w) => (
          <WorkoutCard
            key={w.id}
            workout={w}
            action={
              <ActionButton
                url="/history?delete"
                data={{ id: w.id }}
                label={`${w.performedOn} の ${w.menuName} を削除`}
                className={deleteButtonClass}
              >
                ×
              </ActionButton>
            }
          />
        ))
      )}
    </main>
  );
}
