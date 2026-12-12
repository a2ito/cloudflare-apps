import { ActionButton } from "@/components/action-button";
import { AddExerciseForm, EditExerciseForm } from "@/components/exercise-forms";
import { AddMenuForm, AddMenuItemForm } from "@/components/menu-forms";
import { cardClass, deleteButtonClass } from "@/components/ui";
import { formatWeight } from "@/lib/training";
import type { Props } from "./plan.server";

export default function PlanPage({ exercises, menus }: Props) {
  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-6">
      <section className="space-y-3">
        <h1 className="text-lg font-bold">種目と目標</h1>
        <p className="text-xs text-zinc-500">
          重量は次回に提案する値です。全セットで目標回数に届くと、記録したときに上げ幅だけ増えます（上げ幅
          0 なら増えません）
        </p>
        <ul className="space-y-2">
          {exercises.map((e) => (
            <li key={e.id} className={cardClass}>
              <details>
                <summary className="flex cursor-pointer items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{e.name}</span>
                    <span className="ml-2 text-sm text-zinc-500">
                      {formatWeight(e.weight)} × {e.targetReps}回 ×{" "}
                      {e.targetSets}セット（+{formatWeight(e.increment)}）
                    </span>
                  </span>
                  <span className="text-xs text-sky-600">編集</span>
                </summary>
                <div className="mt-3 flex items-start gap-2">
                  <EditExerciseForm exercise={e} />
                  <ActionButton
                    url="/plan?deleteExercise"
                    data={{ id: e.id }}
                    className="text-sm text-zinc-400 hover:text-red-600"
                  >
                    削除
                  </ActionButton>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <div className={cardClass}>
          <h2 className="mb-3 text-sm font-semibold">種目を追加</h2>
          <AddExerciseForm />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">メニュー</h2>
        <p className="text-xs text-zinc-500">
          上から順に回します。最後まで行ったら最初に戻ります
        </p>
        <ol className="space-y-2">
          {menus.map((menu) => {
            const addable = exercises.filter(
              (e) => !menu.exercises.some((m) => m.id === e.id),
            );
            return (
              <li key={menu.id} className={`${cardClass} space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{menu.name}</h3>
                  <ActionButton
                    url="/plan?deleteMenu"
                    data={{ id: menu.id }}
                    className="text-sm text-zinc-400 hover:text-red-600"
                  >
                    削除
                  </ActionButton>
                </div>
                {menu.exercises.length === 0 ? (
                  <p className="text-sm text-zinc-500">種目がありません</p>
                ) : (
                  <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                    {menu.exercises.map((e) => (
                      <li
                        key={e.itemId}
                        className="flex items-center gap-2 py-1"
                      >
                        <span className="flex-1">{e.name}</span>
                        <ActionButton
                          url="/plan?removeMenuItem"
                          data={{ id: e.itemId }}
                          label={`${menu.name} から ${e.name} を外す`}
                          className={deleteButtonClass}
                        >
                          ×
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                )}
                {addable.length > 0 && (
                  <AddMenuItemForm
                    key={addable.map((e) => e.id).join(",")}
                    menuId={menu.id}
                    menuName={menu.name}
                    addable={addable}
                  />
                )}
              </li>
            );
          })}
        </ol>
        <div className={cardClass}>
          <AddMenuForm
            placeholder={`メニュー名（例: ${String.fromCharCode(65 + Math.min(menus.length, 25))}）`}
          />
        </div>
      </section>
    </main>
  );
}
