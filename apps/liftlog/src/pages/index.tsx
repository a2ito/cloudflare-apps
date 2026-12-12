import { Link } from "@void/react";
import { WorkoutCard } from "@/components/workout-card";
import { WorkoutForm } from "@/components/workout-form";
import { formatDay } from "@/lib/date";
import type { Props } from "./index.server";

export default function Home({
  day,
  menus,
  suggestedId,
  chosenId,
  done,
}: Props) {
  const chosen = menus.find((m) => m.id === chosenId);

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-6">
      <h1 className="text-lg font-bold">{formatDay(day)}</h1>

      {!chosen ? (
        <p className="py-8 text-center text-sm text-zinc-500">
          まずは
          <Link href="/plan" className="mx-1 text-sky-600 hover:underline">
            目標
          </Link>
          で種目とメニューを作ってください
        </p>
      ) : (
        <section className="space-y-4">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">
              {done.length > 0 ? "次は" : "今日は"}「{chosen.name}
              」をやりましょう
            </h2>
            {menus.length > 1 && (
              <nav className="flex flex-wrap gap-2 text-sm">
                {menus.map((m) => (
                  <Link
                    key={m.id}
                    href={m.id === suggestedId ? "/" : `/?menu=${m.id}`}
                    className={`rounded-full border px-3 py-1 ${m.id === chosen.id ? "border-sky-600 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300" : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"}`}
                  >
                    {m.name}
                    {m.id === suggestedId && (
                      <span className="ml-1 text-xs">（おすすめ）</span>
                    )}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          {chosen.exercises.length === 0 ? (
            <p className="text-sm text-zinc-500">
              このメニューには種目がありません。
              <Link href="/plan" className="text-sky-600 hover:underline">
                目標
              </Link>
              で種目を入れてください
            </p>
          ) : (
            // 記録するとローテーションが進むので、メニューと記録の数で作り直して入力を持ち越さない
            <WorkoutForm
              key={`${chosen.id}-${done.length}`}
              menu={chosen}
              day={day}
            />
          )}
        </section>
      )}

      {done.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold">今日の記録</h2>
          {done.map((w) => (
            <WorkoutCard key={w.id} workout={w} />
          ))}
        </section>
      )}
    </main>
  );
}
